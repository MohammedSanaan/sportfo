-- Platform foundation shared by every ecosystem module: contextual
-- authorisation helpers, organisations and scoped staff roles, guardian
-- links and purpose-specific consent, verification requests, the
-- publication review queue, content reports, notifications, audit, and
-- the member document vault's storage rules.
--
-- Conventions every later module follows:
--   * Permission helpers live in the `private` schema, which PostgREST does
--     not expose, so none of them is callable as an API endpoint.
--   * State transitions happen in SECURITY DEFINER RPCs that check the
--     caller first; tables expose SELECT policies and only the direct
--     writes that are safe for an owner to make.
--   * Anything that needs a human decision goes through
--     verification_requests (claims) or review_queue (publishing). Modules
--     react to the decision with an AFTER UPDATE trigger on those tables.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.platform_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('moderator', 'reviewer', 'support', 'assessor', 'scout')),
  granted_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  org_id uuid,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_events_created_idx on public.audit_events (created_at desc);
create index audit_events_entity_idx on public.audit_events (entity_type, entity_id);
create index audit_events_org_idx on public.audit_events (org_id, created_at desc) where org_id is not null;
create index audit_events_actor_idx on public.audit_events (actor_id, created_at desc);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  description text,
  is_public boolean not null default false,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.organisations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,79}$'),
  name text not null check (char_length(trim(name)) between 2 and 160),
  kind text not null check (kind in ('school', 'college', 'university', 'academy', 'club', 'federation', 'company', 'ngo', 'sponsor', 'government', 'other')),
  tagline text check (char_length(tagline) <= 200),
  description text check (char_length(description) <= 5000),
  sports text[] not null default '{}',
  city text,
  state text,
  country text not null default 'India',
  website text check (website is null or website ~* '^https?://'),
  logo_path text,
  status text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'submitted', 'under_review', 'clarification', 'verified', 'rejected', 'revoked', 'expired')),
  verified_until date,
  is_public boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index organisations_kind_idx on public.organisations (kind);
create index organisations_sports_idx on public.organisations using gin (sports);

-- Representative and registration details are never public, so they sit in
-- their own table rather than relying on callers to pick safe columns.
create table public.organisation_private (
  org_id uuid primary key references public.organisations (id) on delete cascade,
  representative_name text,
  representative_role text,
  contact_email text,
  contact_phone text,
  registration_number text,
  address text,
  updated_at timestamptz not null default now()
);

create table public.organisation_members (
  org_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'recruiter', 'organiser', 'coach', 'staff')),
  status text not null default 'active' check (status in ('invited', 'active', 'revoked')),
  title text check (char_length(title) <= 120),
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index organisation_members_user_idx on public.organisation_members (user_id) where status = 'active';

create table public.guardian_links (
  id uuid primary key default gen_random_uuid(),
  guardian_user_id uuid not null references auth.users (id) on delete cascade,
  child_user_id uuid not null references auth.users (id) on delete cascade,
  relationship text not null check (relationship in ('mother', 'father', 'legal_guardian', 'other')),
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected', 'revoked')),
  evidence_path text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (guardian_user_id, child_user_id),
  check (guardian_user_id <> child_user_id)
);
create index guardian_links_child_idx on public.guardian_links (child_user_id);

create table public.guardian_consents (
  id uuid primary key default gen_random_uuid(),
  guardian_link_id uuid not null references public.guardian_links (id) on delete cascade,
  child_user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in (
    'platform_participation', 'profile_visibility', 'scout_discovery', 'messaging',
    'media', 'events', 'applications', 'services', 'institution_sharing'
  )),
  status text not null default 'granted' check (status in ('granted', 'withdrawn')),
  scope text,
  notice_version text not null,
  language text not null default 'en',
  method text not null default 'in_app',
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index guardian_consents_active_idx
  on public.guardian_consents (guardian_link_id, purpose) where status = 'granted';
create index guardian_consents_child_idx on public.guardian_consents (child_user_id, purpose);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid references public.organisations (id) on delete cascade,
  subject_type text not null check (subject_type in (
    'achievement', 'sporting_record', 'identity', 'qualification', 'organisation',
    'guardian', 'service_credential', 'assessor', 'scout', 'event_result'
  )),
  subject_id text not null,
  title text not null check (char_length(title) between 2 and 200),
  statement text check (char_length(statement) <= 4000),
  evidence_paths text[] not null default '{}',
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'clarification', 'verified', 'rejected', 'revoked', 'expired', 'withdrawn')),
  assigned_to uuid references auth.users (id) on delete set null,
  decision_reason text,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  expires_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index verification_requests_open_idx
  on public.verification_requests (subject_type, subject_id)
  where status in ('submitted', 'under_review', 'clarification');
create index verification_requests_queue_idx on public.verification_requests (status, created_at);
create index verification_requests_requester_idx on public.verification_requests (requester_id, created_at desc);

create table public.verification_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.verification_requests (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  from_status text,
  to_status text not null,
  note text,
  created_at timestamptz not null default now()
);
create index verification_events_request_idx on public.verification_events (request_id, created_at);

create table public.review_queue (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('opportunity', 'job', 'event', 'service', 'support_programme', 'post', 'feedback')),
  entity_id uuid not null,
  title text not null,
  href text,
  org_id uuid references public.organisations (id) on delete cascade,
  submitted_by uuid references auth.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'removed')),
  reason text,
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (entity_type, entity_id)
);
create index review_queue_status_idx on public.review_queue (status, created_at);

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  entity_type text not null check (entity_type in (
    'opportunity', 'job', 'event', 'service', 'support_programme', 'post', 'feedback',
    'message', 'conversation', 'member', 'organisation'
  )),
  entity_id text not null,
  category text not null check (category in ('safeguarding', 'abuse', 'impersonation', 'misinformation', 'spam', 'fraud', 'other')),
  details text check (char_length(details) <= 4000),
  priority text not null default 'normal' check (priority in ('normal', 'urgent')),
  status text not null default 'open' check (status in ('open', 'investigating', 'actioned', 'dismissed')),
  assigned_to uuid references auth.users (id) on delete set null,
  resolution text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index content_reports_queue_idx on public.content_reports (status, priority, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in (
    'account', 'verification', 'opportunities', 'applications', 'events',
    'services', 'messages', 'organisations', 'guardian', 'talent', 'support', 'network'
  )),
  title text not null,
  body text,
  href text check (href is null or href ~ '^/[^/]' or href = '/'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_preferences (
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  in_app boolean not null default true,
  push boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);

create table public.member_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  category text not null default 'other' check (category in ('identity', 'certificate', 'medical', 'education', 'sporting', 'media', 'resume', 'other')),
  path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (path like user_id::text || '/%')
);
create index member_documents_user_idx on public.member_documents (user_id, created_at desc);

-- One row grants one person or one organisation read access to one vault
-- document, for a stated reason, until it is revoked or expires.
create table public.document_shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.member_documents (id) on delete cascade,
  grantee_user_id uuid references auth.users (id) on delete cascade,
  grantee_org_id uuid references public.organisations (id) on delete cascade,
  context text not null,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(grantee_user_id, grantee_org_id) = 1)
);
create index document_shares_document_idx on public.document_shares (document_id);
create index document_shares_user_idx on public.document_shares (grantee_user_id) where grantee_user_id is not null;
create index document_shares_org_idx on public.document_shares (grantee_org_id) where grantee_org_id is not null;

do $$
declare t text;
begin
  foreach t in array array['organisations', 'organisation_private', 'organisation_members', 'guardian_links',
    'verification_requests', 'review_queue', 'content_reports', 'member_documents', 'app_settings', 'notification_preferences']
  loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Private helpers. The is_/has_/can_ predicates are used inside RLS
-- policies, so authenticated needs EXECUTE; they reveal nothing beyond a
-- boolean and are unreachable over the API. The writers (log_audit, notify,
-- ...) get no grant: only other SECURITY DEFINER functions may call them.
-- ---------------------------------------------------------------------------
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sportfo_users where user_id = (select auth.uid()) and is_admin);
$$;

create function private.has_platform_role(p_role text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or exists (
    select 1 from public.platform_roles
    where user_id = (select auth.uid()) and role = p_role and (expires_at is null or expires_at > now()));
$$;

-- p_roles null means "any active member of the organisation".
create function private.has_org_role(p_org uuid, p_roles text[] default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organisation_members m join public.organisations o on o.id = m.org_id
    where m.org_id = p_org and m.user_id = (select auth.uid()) and m.status = 'active'
      and o.status <> 'archived' and (p_roles is null or m.role = any (p_roles)));
$$;

create function private.is_org_verified(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organisations where id = p_org and status = 'active'
    and verification_status = 'verified' and (verified_until is null or verified_until >= current_date));
$$;

-- Unknown date of birth is not treated as minor: only athletes record one,
-- and athlete registration requires it before submission.
create function private.is_minor(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.athlete_profiles
    where user_id = p_user and date_of_birth is not null
      and date_of_birth > (current_date - interval '18 years')::date);
$$;

create function private.is_guardian_of(p_child uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guardian_links
    where child_user_id = p_child and guardian_user_id = (select auth.uid()) and status = 'verified');
$$;

-- True for adults; for a minor, only while a verified guardian's consent
-- for this exact purpose is in force.
create function private.has_consent(p_user uuid, p_purpose text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not private.is_minor(p_user) or exists (
    select 1 from public.guardian_consents c join public.guardian_links l on l.id = c.guardian_link_id
    where c.child_user_id = p_user and c.purpose = p_purpose and c.status = 'granted' and l.status = 'verified');
$$;

create function private.can_read_document(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_path, '/', 1) = (select auth.uid())::text
    or exists (
      select 1 from public.document_shares s join public.member_documents d on d.id = s.document_id
      where d.path = p_path and s.revoked_at is null and (s.expires_at is null or s.expires_at > now())
        and (s.grantee_user_id = (select auth.uid())
          or private.has_org_role(s.grantee_org_id, array['owner', 'admin', 'recruiter', 'organiser'])))
    or (private.has_platform_role('reviewer') and (
      exists (select 1 from public.verification_requests v where p_path = any (v.evidence_paths))
      or exists (select 1 from public.guardian_links g where g.evidence_path = p_path)));
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to anon, authenticated;

create function private.log_audit(p_action text, p_entity_type text, p_entity_id text,
  p_org uuid default null, p_reason text default null, p_metadata jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_events (actor_id, action, entity_type, entity_id, org_id, reason, metadata)
  values ((select auth.uid()), p_action, p_entity_type, p_entity_id, p_org, p_reason, coalesce(p_metadata, '{}'::jsonb));
$$;

create function private.notify(p_user uuid, p_category text, p_title text, p_body text default null, p_href text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, category, title, body, href)
  select p_user, p_category, p_title, p_body, p_href
  where p_user is not null and not exists (
    select 1 from public.notification_preferences where user_id = p_user and category = p_category and not in_app);
$$;

create function private.notify_org(p_org uuid, p_roles text[], p_category text, p_title text, p_body text default null, p_href text default null) returns void
language sql security definer set search_path = '' as $$
  select private.notify(m.user_id, p_category, p_title, p_body, p_href)
  from public.organisation_members m where m.org_id = p_org and m.status = 'active' and m.role = any (p_roles);
$$;

create function private.unique_slug(p_table regclass, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_base text; v_candidate text; v_taken boolean; n int := 1;
begin
  v_base := trim(both '-' from left(regexp_replace(lower(coalesce(p_name, '')), '[^a-z0-9]+', '-', 'g'), 60));
  if char_length(v_base) < 3 then v_base := 'item-' || substr(md5(gen_random_uuid()::text), 1, 6); end if;
  v_candidate := v_base;
  loop
    execute format('select exists (select 1 from %s where slug = $1)', p_table) into v_taken using v_candidate;
    exit when not v_taken;
    n := n + 1;
    v_candidate := case when n > 20 then v_base || '-' || substr(md5(gen_random_uuid()::text), 1, 8) else v_base || '-' || n end;
  end loop;
  return v_candidate;
end $$;

-- Called by module RPCs after they have authorised the caller.
create function private.submit_verification(p_subject_type text, p_subject_id text, p_title text,
  p_statement text default null, p_evidence text[] default '{}', p_org uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_user uuid := auth.uid(); v_path text;
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  -- Attaching someone else's path would hand reviewers a file its owner
  -- never submitted.
  foreach v_path in array coalesce(p_evidence, '{}') loop
    if split_part(v_path, '/', 1) <> v_user::text then
      raise exception 'Evidence must be one of your own documents' using errcode = '42501';
    end if;
  end loop;
  insert into public.verification_requests (requester_id, org_id, subject_type, subject_id, title, statement, evidence_paths)
  values (v_user, p_org, p_subject_type, p_subject_id, p_title, p_statement, coalesce(p_evidence, '{}'))
  returning id into v_id;
  insert into public.verification_events (request_id, actor_id, to_status) values (v_id, v_user, 'submitted');
  perform private.log_audit('verification.submitted', p_subject_type, p_subject_id, p_org);
  return v_id;
exception when unique_violation then
  raise exception 'A review is already in progress for this item' using errcode = 'P0001';
end $$;

create function private.enqueue_review(p_entity_type text, p_entity_id uuid, p_title text, p_href text, p_org uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.review_queue (entity_type, entity_id, title, href, org_id, submitted_by)
  values (p_entity_type, p_entity_id, p_title, p_href, p_org, auth.uid())
  on conflict (entity_type, entity_id) do update
    set status = 'pending', title = excluded.title, href = excluded.href, submitted_by = excluded.submitted_by,
        reason = null, decided_by = null, decided_at = null, created_at = now();
  perform private.log_audit('review.submitted', p_entity_type, p_entity_id::text, p_org);
end $$;

revoke all on function private.log_audit(text, text, text, uuid, text, jsonb), private.notify(uuid, text, text, text, text),
  private.notify_org(uuid, text[], text, text, text, text), private.unique_slug(regclass, text),
  private.submit_verification(text, text, text, text, text[], uuid), private.enqueue_review(text, uuid, text, text, uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Decision RPCs
-- ---------------------------------------------------------------------------
create function public.decide_verification(p_request_id uuid, p_status text, p_reason text default null, p_expires_at date default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.verification_requests;
begin
  if not private.has_platform_role('reviewer') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into v from public.verification_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if v.requester_id = auth.uid() then raise exception 'You cannot review your own request' using errcode = '42501'; end if;
  if not (
    (v.status in ('submitted', 'under_review', 'clarification') and p_status in ('under_review', 'clarification', 'verified', 'rejected'))
    or (v.status = 'verified' and p_status in ('revoked', 'expired'))
  ) then raise exception 'That change is not allowed from the current status' using errcode = 'P0001'; end if;
  if p_status in ('clarification', 'rejected', 'revoked') and coalesce(trim(p_reason), '') = '' then
    raise exception 'A reason is required' using errcode = 'P0001';
  end if;
  update public.verification_requests set
    status = p_status, decision_reason = nullif(trim(p_reason), ''),
    assigned_to = coalesce(assigned_to, auth.uid()),
    decided_by = case when p_status = 'under_review' then decided_by else auth.uid() end,
    decided_at = case when p_status = 'under_review' then decided_at else now() end,
    expires_at = case when p_status = 'verified' then p_expires_at else expires_at end
  where id = p_request_id;
  insert into public.verification_events (request_id, actor_id, from_status, to_status, note)
  values (p_request_id, auth.uid(), v.status, p_status, nullif(trim(p_reason), ''));
  perform private.log_audit('verification.' || p_status, v.subject_type, v.subject_id, v.org_id, p_reason);
  if p_status <> 'under_review' then
    perform private.notify(v.requester_id, 'verification',
      case p_status when 'verified' then 'Verified: ' when 'clarification' then 'More information needed: ' else 'Review update: ' end || v.title,
      p_reason, '/workspace/verification');
  end if;
end $$;

create function public.decide_review(p_review_id uuid, p_status text, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.review_queue;
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  if p_status not in ('approved', 'rejected', 'removed') then raise exception 'Unknown decision' using errcode = 'P0001'; end if;
  if p_status <> 'approved' and coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required' using errcode = 'P0001'; end if;
  select * into r from public.review_queue where id = p_review_id for update;
  if not found then raise exception 'Item not found' using errcode = 'P0002'; end if;
  if r.submitted_by = auth.uid() and p_status = 'approved' and not private.is_admin() then
    raise exception 'You cannot approve your own submission' using errcode = '42501';
  end if;
  update public.review_queue set status = p_status, reason = nullif(trim(p_reason), ''), decided_by = auth.uid(), decided_at = now()
  where id = p_review_id;
  perform private.log_audit('review.' || p_status, r.entity_type, r.entity_id::text, r.org_id, p_reason);
  perform private.notify(r.submitted_by, case when r.entity_type in ('opportunity', 'job') then 'opportunities'
      when r.entity_type = 'event' then 'events' when r.entity_type in ('service', 'feedback') then 'services'
      when r.entity_type = 'support_programme' then 'support' else 'network' end,
    case p_status when 'approved' then 'Published: ' when 'rejected' then 'Changes needed: ' else 'Removed: ' end || r.title, p_reason, r.href);
end $$;

create function public.report_content(p_entity_type text, p_entity_id text, p_category text, p_details text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if (select count(*) from public.content_reports where reporter_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many reports. Please try again later.' using errcode = 'P0001';
  end if;
  insert into public.content_reports (reporter_id, entity_type, entity_id, category, details, priority)
  values (auth.uid(), p_entity_type, p_entity_id, p_category, nullif(trim(p_details), ''),
    case when p_category in ('safeguarding', 'abuse') then 'urgent' else 'normal' end)
  returning id into v_id;
  perform private.log_audit('report.created', p_entity_type, p_entity_id, null, null, jsonb_build_object('category', p_category, 'report_id', v_id));
  return v_id;
end $$;

-- The only way one member's name is resolved for another. A minor is
-- masked unless the caller has a real relationship with them or a guardian
-- has consented to profile visibility.
create function public.get_member_cards(p_user_ids uuid[]) returns table (
  user_id uuid, display_name text, sportfo_id text, role text, photo_path text, is_junior boolean, is_masked boolean, public_slug text)
language sql stable security definer set search_path = '' as $$
  with people as (
    select u.user_id, u.sportfo_id, private.is_minor(u.user_id) as junior
    from public.sportfo_users u
    where u.user_id = any (p_user_ids[1:200]) and (select auth.uid()) is not null
  ), seen as (
    select p.*, p.junior and not (
      p.user_id = (select auth.uid()) or private.is_admin() or private.is_guardian_of(p.user_id)
      or private.has_consent(p.user_id, 'profile_visibility')) as masked
    from people p
  )
  select s.user_id,
    case when s.masked then 'Junior member' else coalesce(a.full_name, r.display_name, 'SportFo member') end,
    case when s.masked then null else s.sportfo_id end,
    r.registration_type,
    case when s.masked then null else coalesce(a.profile_photo_path, c.profile_photo_path, e.profile_photo_path) end,
    s.junior, s.masked,
    case when not s.masked and a.is_public then a.public_slug end
  from seen s
  left join public.athlete_profiles a on a.user_id = s.user_id
  left join public.academy_coach_profiles c on c.user_id = s.user_id
  left join public.performance_expert_profiles e on e.user_id = s.user_id
  left join lateral (select display_name, registration_type from public.registrations g
    where g.user_id = s.user_id and g.status in ('submitted', 'verified') order by registered_at desc limit 1) r on true;
$$;

create function public.get_my_access() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'is_admin', private.is_admin(),
    'is_minor', private.is_minor((select auth.uid())),
    'platform_roles', coalesce((select jsonb_agg(role order by role) from public.platform_roles
      where user_id = (select auth.uid()) and (expires_at is null or expires_at > now())), '[]'::jsonb),
    'registrations', coalesce((select jsonb_agg(registration_type order by registered_at desc) from public.registrations
      where user_id = (select auth.uid()) and status in ('submitted', 'verified')), '[]'::jsonb),
    'organisations', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'slug', o.slug, 'name', o.name, 'kind', o.kind,
        'role', m.role, 'verification_status', o.verification_status) order by o.name)
      from public.organisation_members m join public.organisations o on o.id = m.org_id
      where m.user_id = (select auth.uid()) and m.status = 'active' and o.status = 'active'), '[]'::jsonb),
    'children', (select count(*) from public.guardian_links where guardian_user_id = (select auth.uid()) and status in ('pending', 'verified')),
    'unread_notifications', (select count(*) from public.notifications where user_id = (select auth.uid()) and read_at is null)
  ) where (select auth.uid()) is not null;
$$;

revoke all on function public.decide_verification(uuid, text, text, date), public.decide_review(uuid, text, text),
  public.report_content(text, text, text, text), public.get_member_cards(uuid[]), public.get_my_access() from public, anon;
grant execute on function public.decide_verification(uuid, text, text, date), public.decide_review(uuid, text, text),
  public.report_content(text, text, text, text), public.get_member_cards(uuid[]), public.get_my_access() to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['platform_roles', 'audit_events', 'app_settings', 'organisations', 'organisation_private',
    'organisation_members', 'guardian_links', 'guardian_consents', 'verification_requests', 'verification_events',
    'review_queue', 'content_reports', 'notifications', 'notification_preferences', 'member_documents', 'document_shares']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant select on public.organisations, public.app_settings to anon;
grant update (read_at) on public.notifications to authenticated;
grant delete on public.notifications to authenticated;
grant insert, update on public.notification_preferences to authenticated;
grant insert, delete on public.member_documents to authenticated;
grant update (title, category) on public.member_documents to authenticated;
grant insert, delete on public.document_shares to authenticated;
grant update (revoked_at, expires_at) on public.document_shares to authenticated;

create policy "own or admin" on public.platform_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "admins and org managers" on public.audit_events for select to authenticated
  using ((select private.is_admin()) or (org_id is not null and private.has_org_role(org_id, array['owner', 'admin'])));
create policy "public settings" on public.app_settings for select to anon, authenticated
  using (is_public or (select private.is_admin()));
create policy "public organisations" on public.organisations for select to anon, authenticated
  using ((is_public and status = 'active') or private.has_org_role(id) or (select private.has_platform_role('reviewer')) or (select private.has_platform_role('moderator')));
create policy "org managers and reviewers" on public.organisation_private for select to authenticated
  using (private.has_org_role(org_id, array['owner', 'admin']) or (select private.has_platform_role('reviewer')));
create policy "own membership or same org" on public.organisation_members for select to authenticated
  using (user_id = (select auth.uid()) or private.has_org_role(org_id) or (select private.is_admin()));
create policy "either party or reviewer" on public.guardian_links for select to authenticated
  using ((select auth.uid()) in (guardian_user_id, child_user_id) or (select private.has_platform_role('reviewer')));
create policy "child or guardian" on public.guardian_consents for select to authenticated
  using (child_user_id = (select auth.uid()) or private.is_guardian_of(child_user_id)
    or exists (select 1 from public.guardian_links l where l.id = guardian_link_id and l.guardian_user_id = (select auth.uid()))
    or (select private.is_admin()));
create policy "requester, org or reviewer" on public.verification_requests for select to authenticated
  using (requester_id = (select auth.uid()) or (org_id is not null and private.has_org_role(org_id, array['owner', 'admin']))
    or (select private.has_platform_role('reviewer')));
create policy "follows the request" on public.verification_events for select to authenticated
  using (exists (select 1 from public.verification_requests r where r.id = request_id));
create policy "submitter, org or moderator" on public.review_queue for select to authenticated
  using (submitted_by = (select auth.uid()) or (org_id is not null and private.has_org_role(org_id, array['owner', 'admin']))
    or (select private.has_platform_role('moderator')));
create policy "reporter or moderator" on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.has_platform_role('moderator')));
create policy "own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "mark own read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "clear own" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
create policy "own preferences" on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own or shared documents" on public.member_documents for select to authenticated
  using (user_id = (select auth.uid()) or private.can_read_document(path));
create policy "add own documents" on public.member_documents for insert to authenticated with check (user_id = (select auth.uid()));
create policy "edit own documents" on public.member_documents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own documents" on public.member_documents for delete to authenticated using (user_id = (select auth.uid()));

create function private.owns_document(p_document uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.member_documents where id = p_document and user_id = (select auth.uid()));
$$;
revoke all on function private.owns_document(uuid) from public;
grant execute on function private.owns_document(uuid) to authenticated;

create policy "owner or grantee" on public.document_shares for select to authenticated
  using (private.owns_document(document_id) or grantee_user_id = (select auth.uid())
    or (grantee_org_id is not null and private.has_org_role(grantee_org_id, array['owner', 'admin', 'recruiter', 'organiser'])));
create policy "owner shares" on public.document_shares for insert to authenticated
  with check (private.owns_document(document_id) and private.has_consent((select auth.uid()), 'applications'));
create policy "owner updates shares" on public.document_shares for update to authenticated
  using (private.owns_document(document_id)) with check (private.owns_document(document_id));
create policy "owner removes shares" on public.document_shares for delete to authenticated using (private.owns_document(document_id));

-- ---------------------------------------------------------------------------
-- Storage: private vault bucket. Path: {user_id}/{uuid}-{filename}
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-documents', 'member-documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "vault upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'member-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "vault read permitted" on storage.objects for select to authenticated
  using (bucket_id = 'member-documents' and private.can_read_document(name));
create policy "vault delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'member-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

insert into public.app_settings (key, value, description, is_public) values
  ('consent_notice_version', '"2026-12"', 'Version of the guardian consent notice shown in the app.', true),
  ('features', '{"jobs": true, "events": true, "services": true, "network": true, "talent": true, "support": true}', 'Feature switches for each module.', true)
on conflict (key) do nothing;
