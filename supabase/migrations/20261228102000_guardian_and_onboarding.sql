-- Guardian links, purpose-specific consent, minor protections, and
-- institution onboarding (cohorts, roster imports, provisional records and
-- claim codes).
--
-- Rules this file enforces in the database, not just in the app:
--   * A code only introduces two accounts. A guardian link gives no control
--     until a reviewer verifies relationship evidence.
--   * Ending consent for a purpose switches off what depended on it in the
--     same transaction (see private.apply_consent_loss).
--   * A minor's profile can't be public without profile_visibility consent.
--   * A provisional record is readable only through the RPCs below, by the
--     institution's owner/admins and the staff assigned to its cohort.

-- ---------------------------------------------------------------------------
-- Shared small helpers
-- ---------------------------------------------------------------------------
create function private.dob_is_minor(p_dob date) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_dob > (current_date - interval '18 years')::date, false);
$$;

create function private.normalise_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select translate(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'OIL', '011');
$$;

create function private.hash_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(private.normalise_code(p_code), 'UTF8')), 'hex');
$$;

-- 32 symbols with no look-alikes (no I, L, O, U), so one random byte masks
-- to one unbiased symbol.
create function private.new_code(p_length int) returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTVWXYZ0123456789', (get_byte(b.bytes, i) & 31) + 1, 1), '' order by i)
  from (select extensions.gen_random_bytes(p_length) as bytes) b, generate_series(0, p_length - 1) i;
$$;

-- Wrong guesses are recorded, so the RPCs that check codes return
-- {ok:false,message} instead of raising (raising would undo the record).
create table private.code_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index code_attempts_user_idx on private.code_attempts (user_id, created_at);
alter table private.code_attempts enable row level security;

create function private.too_many_attempts(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 10 from private.code_attempts where user_id = p_user and created_at > now() - interval '1 hour';
$$;

create function private.person_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select nullif(trim(full_name), '') from public.athlete_profiles where user_id = p_user),
    (select nullif(trim(display_name), '') from public.registrations where user_id = p_user order by registered_at desc nulls last limit 1),
    'SportFo member');
$$;

-- ---------------------------------------------------------------------------
-- Consent notices: the exact words a guardian agreed to, by version
-- ---------------------------------------------------------------------------
create table public.consent_notices (
  version text not null,
  purpose text not null check (purpose in (
    'platform_participation', 'profile_visibility', 'scout_discovery', 'messaging',
    'media', 'events', 'applications', 'services', 'institution_sharing')),
  language text not null default 'en',
  title text not null,
  body text not null,
  primary key (version, purpose, language)
);
alter table public.consent_notices enable row level security;
revoke all on public.consent_notices from anon, authenticated;
grant select on public.consent_notices to authenticated;
create policy "readable by members" on public.consent_notices for select to authenticated using (true);

insert into public.consent_notices (version, purpose, title, body) values
  ('2026-12', 'platform_participation', 'Use SportFo', 'Your child can keep a SportFo account and build a private sporting record. Nothing is shown to other members under this permission. Every other permission depends on it, so withdrawing it withdraws them all.'),
  ('2026-12', 'profile_visibility', 'Public profile', 'Your child''s name, sport, city, school or club and achievements can appear on a public page that anyone can open, including people without a SportFo account. Their date of birth, phone number and address are never shown.'),
  ('2026-12', 'scout_discovery', 'Be found by scouts', 'Scouts and talent teams approved by SportFo can find your child in talent search, view their sporting record and add them to a shortlist. They can''t contact your child unless you also allow messages.'),
  ('2026-12', 'messaging', 'Messages', 'Your child can exchange messages with coaches, organisers and other members they have a reason to talk to, such as an event they joined. Messages can be reported and reviewed by our safety team.'),
  ('2026-12', 'media', 'Photos and videos', 'Photos and videos that show your child can be added to their profile and seen by the people who can see that profile.'),
  ('2026-12', 'events', 'Join events', 'Your child can register for camps, trials and competitions. The organiser receives your child''s name, age and the answers given on the registration form.'),
  ('2026-12', 'applications', 'Apply for opportunities', 'Your child can apply for scholarships, trials and other opportunities, and share chosen documents with the organisation running each one.'),
  ('2026-12', 'services', 'Book services', 'Your child can request sessions with professionals such as physiotherapists, nutritionists and coaches, who receive the details given in the request.'),
  ('2026-12', 'institution_sharing', 'Share with school or academy', 'A school or academy that onboarded your child can see their SportFo ID, contact details it holds and which permissions you have given.');

-- ---------------------------------------------------------------------------
-- Guardian invites
-- ---------------------------------------------------------------------------
create table public.guardian_invites (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users (id) on delete cascade,
  direction text not null check (direction in ('invite_guardian', 'invite_child')),
  relationship text check (relationship in ('mother', 'father', 'legal_guardian', 'other')),
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
create index guardian_invites_creator_idx on public.guardian_invites (created_by, created_at desc);
alter table public.guardian_invites enable row level security;
revoke all on public.guardian_invites from anon, authenticated;
grant select (id, created_by, direction, relationship, expires_at, used_at, cancelled_at, created_at) on public.guardian_invites to authenticated;
create policy "own invites" on public.guardian_invites for select to authenticated using (created_by = (select auth.uid()));

create function public.create_guardian_invite(p_relationship text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_minor boolean; v_code text; v_expires timestamptz := now() + interval '48 hours';
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  v_minor := private.is_minor(v_user);
  if not v_minor and coalesce(p_relationship, '') not in ('mother', 'father', 'legal_guardian', 'other') then
    raise exception 'Choose how you are related to the child' using errcode = 'P0001';
  end if;
  if (select count(*) from public.guardian_invites where created_by = v_user and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'You have created a lot of codes today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  -- One live code per person for a minor: a new code replaces the old one.
  if v_minor then
    update public.guardian_invites set cancelled_at = now() where created_by = v_user and used_at is null and cancelled_at is null;
  end if;
  v_code := private.new_code(10);
  insert into public.guardian_invites (created_by, direction, relationship, code_hash, expires_at)
  values (v_user, case when v_minor then 'invite_guardian' else 'invite_child' end, case when v_minor then null else p_relationship end,
    private.hash_code(v_code), v_expires);
  perform private.log_audit('guardian.invite_created', 'guardian_invite', v_user::text);
  return jsonb_build_object('code', substr(v_code, 1, 5) || '-' || substr(v_code, 6), 'expires_at', v_expires);
end $$;

create function public.cancel_guardian_invite(p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.guardian_invites set cancelled_at = now()
  where id = p_invite and created_by = auth.uid() and used_at is null and cancelled_at is null;
  if not found then raise exception 'That code is no longer active' using errcode = 'P0002'; end if;
end $$;

-- Creates (or reopens) a pending link. Callers have already established
-- that both people agreed to be introduced.
create function private.open_guardian_link(p_guardian uuid, p_child uuid, p_relationship text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_link public.guardian_links;
begin
  if p_guardian = p_child then raise exception 'You can''t be your own guardian' using errcode = 'P0001'; end if;
  if private.is_minor(p_guardian) then raise exception 'A guardian must be 18 or over' using errcode = 'P0001'; end if;
  if not private.is_minor(p_child) then
    raise exception 'Only members under 18 can be linked to a guardian. Their athlete profile needs a date of birth first.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_child::text, 0));
  if (select count(*) from public.guardian_links where child_user_id = p_child and status in ('pending', 'verified') and guardian_user_id <> p_guardian) >= 4 then
    raise exception 'This member already has four guardians linked or waiting. Remove one first.' using errcode = 'P0001';
  end if;
  select * into v_link from public.guardian_links where guardian_user_id = p_guardian and child_user_id = p_child for update;
  if found and v_link.status in ('pending', 'verified') then return v_link.id; end if;
  insert into public.guardian_links (guardian_user_id, child_user_id, relationship) values (p_guardian, p_child, p_relationship)
  on conflict (guardian_user_id, child_user_id) do update
    set status = 'pending', relationship = excluded.relationship, verified_at = null, evidence_path = null
  returning * into v_link;
  perform private.log_audit('guardian.link_requested', 'guardian_link', v_link.id::text, null, null,
    jsonb_build_object('guardian', p_guardian, 'child', p_child, 'relationship', p_relationship));
  perform private.notify(p_guardian, 'guardian', 'Prove your relationship', 'Send a document that shows you are the parent or guardian. You can manage permissions once we have checked it.', '/workspace/guardian/' || v_link.id);
  perform private.notify(p_child, 'guardian', private.person_name(p_guardian) || ' asked to be your guardian on SportFo', 'We will check their documents before they can manage your account.', '/workspace/guardian');
  return v_link.id;
end $$;

create function public.redeem_guardian_code(p_code text, p_relationship text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_invite public.guardian_invites; v_minor boolean; v_rel text; v_link uuid;
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if private.too_many_attempts(v_user) then
    return jsonb_build_object('ok', false, 'message', 'Too many attempts. Please wait an hour and try again.');
  end if;
  v_minor := private.is_minor(v_user);
  select * into v_invite from public.guardian_invites where code_hash = private.hash_code(p_code) for update;
  if not found or v_invite.used_at is not null or v_invite.cancelled_at is not null or v_invite.expires_at < now() or v_invite.created_by = v_user then
    insert into private.code_attempts (user_id) values (v_user);
    return jsonb_build_object('ok', false, 'message', 'That code isn''t valid. It may have expired or been used already. Ask for a new one.');
  end if;
  if v_invite.direction = 'invite_guardian' then
    if v_minor then return jsonb_build_object('ok', false, 'message', 'This code is for a parent or guardian who is 18 or over.'); end if;
    v_rel := p_relationship;
    if coalesce(v_rel, '') not in ('mother', 'father', 'legal_guardian', 'other') then
      return jsonb_build_object('ok', false, 'field', 'relationship', 'message', 'Choose how you are related to the child.');
    end if;
    v_link := private.open_guardian_link(v_user, v_invite.created_by, v_rel);
  else
    if not v_minor then
      return jsonb_build_object('ok', false, 'message', 'This code is for a member under 18. If that''s you, add your date of birth to your athlete profile first.');
    end if;
    v_link := private.open_guardian_link(v_invite.created_by, v_user, v_invite.relationship);
  end if;
  update public.guardian_invites set used_at = now(), used_by = v_user where id = v_invite.id;
  return jsonb_build_object('ok', true, 'link_id', v_link, 'is_guardian', not v_minor);
end $$;

-- ---------------------------------------------------------------------------
-- Relationship evidence and review
-- ---------------------------------------------------------------------------
create function public.submit_guardian_evidence(p_link uuid, p_evidence text[], p_statement text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_link public.guardian_links; v_req public.verification_requests; v_path text;
begin
  select * into v_link from public.guardian_links where id = p_link and guardian_user_id = auth.uid() for update;
  if not found then raise exception 'Link not found' using errcode = 'P0002'; end if;
  if v_link.status not in ('pending', 'rejected') then raise exception 'This link doesn''t need more evidence' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_evidence), 0) not between 1 and 5 then raise exception 'Add between one and five documents' using errcode = 'P0001'; end if;
  foreach v_path in array p_evidence loop
    if not exists (select 1 from public.member_documents where path = v_path and user_id = auth.uid()) then
      raise exception 'Evidence must be one of your own documents' using errcode = '42501';
    end if;
  end loop;
  update public.guardian_links set status = 'pending', evidence_path = p_evidence[1] where id = p_link;

  select * into v_req from public.verification_requests
  where subject_type = 'guardian' and subject_id = p_link::text and status in ('submitted', 'under_review', 'clarification') for update;
  if found then
    if v_req.status <> 'clarification' then raise exception 'We already have your documents and are checking them' using errcode = 'P0001'; end if;
    update public.verification_requests set status = 'submitted', evidence_paths = evidence_paths || p_evidence,
      statement = coalesce(nullif(trim(p_statement), ''), statement) where id = v_req.id;
    insert into public.verification_events (request_id, actor_id, from_status, to_status, note)
    values (v_req.id, auth.uid(), 'clarification', 'submitted', nullif(trim(p_statement), ''));
    perform private.log_audit('verification.resubmitted', 'guardian', p_link::text);
    return;
  end if;
  -- The reviewer needs both names and the date of birth to compare with the document.
  perform private.submit_verification('guardian', p_link::text,
    'Guardian link: ' || left(private.person_name(v_link.guardian_user_id), 60) || ' (' || replace(v_link.relationship, '_', ' ') || ') for '
      || left(private.person_name(v_link.child_user_id), 60),
    concat_ws(E'\n\n', 'Child''s date of birth on SportFo: ' || (select to_char(date_of_birth, 'DD Mon YYYY') from public.athlete_profiles where user_id = v_link.child_user_id),
      nullif(trim(left(p_statement, 3000)), '')),
    p_evidence);
end $$;

create function private.on_guardian_verification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_link public.guardian_links; v_other uuid;
begin
  if new.subject_type <> 'guardian' or new.status = old.status then return new; end if;
  select * into v_link from public.guardian_links where id::text = new.subject_id for update;
  if not found then return new; end if;
  if new.status = 'verified' and v_link.status = 'pending' then
    update public.guardian_links set status = 'verified', verified_at = now() where id = v_link.id;
    perform private.notify(v_link.guardian_user_id, 'guardian', 'You can now manage your child''s permissions', null, '/workspace/guardian/' || v_link.id);
    perform private.notify(v_link.child_user_id, 'guardian', private.person_name(v_link.guardian_user_id) || ' is now your verified guardian', null, '/workspace/guardian');
    for v_other in select guardian_user_id from public.guardian_links
      where child_user_id = v_link.child_user_id and status = 'verified' and id <> v_link.id loop
      perform private.notify(v_other, 'guardian', 'Another guardian was verified for ' || private.person_name(v_link.child_user_id), null, '/workspace/guardian');
    end loop;
  elsif new.status = 'rejected' and v_link.status = 'pending' then
    update public.guardian_links set status = 'rejected' where id = v_link.id;
  elsif new.status in ('revoked', 'expired') and v_link.status = 'verified' then
    update public.guardian_links set status = 'revoked' where id = v_link.id;
    perform private.notify(v_link.child_user_id, 'guardian', 'A guardian link has ended', 'Permissions that person gave no longer apply.', '/workspace/guardian');
  end if;
  return new;
end $$;
create trigger verification_requests_guardian after update of status on public.verification_requests
  for each row execute function private.on_guardian_verification();

-- ---------------------------------------------------------------------------
-- Consent and what depends on it
-- ---------------------------------------------------------------------------
create function private.consent_in_force(p_child uuid, p_purpose text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.guardian_consents c join public.guardian_links l on l.id = c.guardian_link_id
    where c.child_user_id = p_child and c.purpose = p_purpose and c.status = 'granted' and l.status = 'verified');
$$;

-- Guardian access ends on the child's 18th birthday; before this, a
-- verified link gave a parent access to an adult's calendar forever.
create or replace function private.is_guardian_of(p_child uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_minor(p_child) and exists (select 1 from public.guardian_links
    where child_user_id = p_child and guardian_user_id = (select auth.uid()) and status = 'verified');
$$;

create function private.apply_consent_loss(p_child uuid, p_purpose text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_minor(p_child) or private.consent_in_force(p_child, p_purpose) then return; end if;
  if p_purpose in ('profile_visibility', 'platform_participation') then
    update public.athlete_profiles set is_public = false where user_id = p_child and is_public;
  end if;
  update public.document_shares s set revoked_at = now()
  from public.member_documents d
  where d.id = s.document_id and d.user_id = p_child and s.revoked_at is null and (
    p_purpose in ('applications', 'platform_participation')
    or (p_purpose = 'institution_sharing' and s.grantee_org_id is not null)
    or (p_purpose = 'services' and s.context ilike 'service%')
    or (p_purpose = 'events' and s.context ilike 'event%')
    or (p_purpose = 'scout_discovery' and s.context ilike 'talent%'));
  update public.contact_grants set revoked_at = now()
  where p_child in (user_low, user_high) and revoked_at is null and (
    p_purpose in ('messaging', 'platform_participation')
    or (p_purpose = 'events' and context_type = 'event')
    or (p_purpose = 'services' and context_type = 'service')
    or (p_purpose = 'scout_discovery' and context_type = 'talent')
    or (p_purpose = 'institution_sharing' and context_type = 'organisation')
    or (p_purpose = 'applications' and context_type in ('job', 'opportunity', 'support')));
  delete from public.calendar_entries
  where user_id = p_child and starts_at > now() and source_type = any (case p_purpose
    when 'events' then array['event'] when 'services' then array['service'] when 'scout_discovery' then array['talent']
    when 'applications' then array['opportunity', 'job']
    when 'platform_participation' then array['event', 'service', 'talent', 'opportunity', 'job'] else '{}'::text[] end);
end $$;

-- Every way a consent can stop (withdrawn, link ended, guardian's account
-- deleted) passes through this one trigger.
create function private.on_consent_ended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'granted' and (tg_op = 'DELETE' or new.status = 'withdrawn') then
    perform private.apply_consent_loss(old.child_user_id, old.purpose);
    if old.purpose = 'platform_participation' and not private.consent_in_force(old.child_user_id, 'platform_participation') then
      update public.guardian_consents set status = 'withdrawn', withdrawn_at = now()
      where child_user_id = old.child_user_id and status = 'granted';
    end if;
  end if;
  return null;
end $$;
create trigger guardian_consents_ended after update of status or delete on public.guardian_consents
  for each row execute function private.on_consent_ended();

create function private.on_guardian_link_ended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.guardian_consents set status = 'withdrawn', withdrawn_at = now() where guardian_link_id = new.id and status = 'granted';
  return null;
end $$;
create trigger guardian_links_ended after update of status on public.guardian_links
  for each row when (old.status = 'verified' and new.status <> 'verified') execute function private.on_guardian_link_ended();

create function public.grant_guardian_consent(p_link uuid, p_purposes text[], p_notice_version text, p_language text default 'en') returns void
language plpgsql security definer set search_path = '' as $$
declare v_link public.guardian_links; v_version text; v_purpose text; v_language text;
begin
  select * into v_link from public.guardian_links where id = p_link and guardian_user_id = auth.uid() for update;
  if not found then raise exception 'Link not found' using errcode = 'P0002'; end if;
  if v_link.status <> 'verified' then raise exception 'We need to verify your relationship before you can give permission' using errcode = 'P0001'; end if;
  if not private.is_minor(v_link.child_user_id) then raise exception 'This member is now 18 and manages their own permissions' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_purposes), 0) = 0 then raise exception 'Choose at least one permission' using errcode = 'P0001'; end if;
  select value #>> '{}' into v_version from public.app_settings where key = 'consent_notice_version';
  if p_notice_version is distinct from v_version then
    raise exception 'The wording has changed since you opened this page. Please reload and read it again.' using errcode = 'P0001';
  end if;
  if not ('platform_participation' = any (p_purposes) or private.consent_in_force(v_link.child_user_id, 'platform_participation')) then
    raise exception 'Allow your child to use SportFo first. The other permissions depend on it.' using errcode = 'P0001';
  end if;
  foreach v_purpose in array p_purposes loop
    -- Record the language of the notice actually available, not the one asked for.
    select language into v_language from public.consent_notices
    where version = v_version and purpose = v_purpose and language in (p_language, 'en') order by (language = p_language) desc limit 1;
    if not found then raise exception 'Unknown permission' using errcode = 'P0001'; end if;
    insert into public.guardian_consents (guardian_link_id, child_user_id, purpose, notice_version, language, method, scope)
    values (p_link, v_link.child_user_id, v_purpose, v_version, v_language, 'in_app', 'child_account')
    on conflict (guardian_link_id, purpose) where status = 'granted' do nothing;
  end loop;
  perform private.log_audit('consent.granted', 'member', v_link.child_user_id::text, null, null,
    jsonb_build_object('purposes', p_purposes, 'notice_version', v_version, 'link_id', p_link));
  perform private.notify(v_link.child_user_id, 'guardian', 'Your guardian updated what you can do on SportFo', null, '/workspace/guardian');
end $$;

-- Any verified guardian can stop a purpose, whoever granted it: where two
-- guardians disagree, the more protective choice applies.
create function public.withdraw_guardian_consent(p_child uuid, p_purpose text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_guardian_of(p_child) then raise exception 'Not permitted' using errcode = '42501'; end if;
  update public.guardian_consents set status = 'withdrawn', withdrawn_at = now()
  where child_user_id = p_child and purpose = p_purpose and status = 'granted';
  if not found then raise exception 'That permission isn''t active' using errcode = 'P0001'; end if;
  perform private.log_audit('consent.withdrawn', 'member', p_child::text, null, null, jsonb_build_object('purpose', p_purpose));
  perform private.notify(p_child, 'guardian', 'Your guardian updated what you can do on SportFo', null, '/workspace/guardian');
end $$;

-- The child may end a link too: it only ever leaves the account more
-- restricted, and a child must be able to step away from someone unsafe.
create function public.end_guardian_link(p_link uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_link public.guardian_links; v_other uuid;
begin
  select * into v_link from public.guardian_links where id = p_link and auth.uid() in (guardian_user_id, child_user_id) for update;
  if not found then raise exception 'Link not found' using errcode = 'P0002'; end if;
  if v_link.status = 'revoked' then raise exception 'This link has already ended' using errcode = 'P0001'; end if;
  update public.guardian_links set status = 'revoked' where id = p_link;
  with changed as (
    update public.verification_requests set status = case when status = 'verified' then 'revoked' else 'withdrawn' end,
      decision_reason = 'The guardian link was ended by one of its members'
    where subject_type = 'guardian' and subject_id = p_link::text and status in ('submitted', 'under_review', 'clarification', 'verified')
    returning id, status)
  insert into public.verification_events (request_id, actor_id, to_status, note)
  select id, auth.uid(), status, 'Link ended by one of its members' from changed;
  perform private.log_audit('guardian.link_ended', 'guardian_link', p_link::text);
  v_other := case when auth.uid() = v_link.guardian_user_id then v_link.child_user_id else v_link.guardian_user_id end;
  perform private.notify(v_other, 'guardian', 'A guardian link has ended', 'Permissions given through it no longer apply.', '/workspace/guardian');
end $$;

-- ---------------------------------------------------------------------------
-- Minor protections on athlete_profiles
-- ---------------------------------------------------------------------------
-- Kept outside the profile row because members can update their own row.
create table private.date_of_birth_locks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  locked_at timestamptz not null default now()
);
alter table private.date_of_birth_locks enable row level security;

create table public.date_of_birth_corrections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete cascade,
  current_dob date not null,
  requested_dob date not null,
  reason text not null check (char_length(trim(reason)) between 5 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index date_of_birth_corrections_open_idx on public.date_of_birth_corrections (user_id) where status = 'pending';
create index date_of_birth_corrections_user_idx on public.date_of_birth_corrections (user_id, created_at desc);
create index date_of_birth_corrections_requester_idx on public.date_of_birth_corrections (requested_by);
alter table public.date_of_birth_corrections enable row level security;
revoke all on public.date_of_birth_corrections from anon, authenticated;
grant select on public.date_of_birth_corrections to authenticated;
create policy "member, guardian or reviewer" on public.date_of_birth_corrections for select to authenticated
  using ((select auth.uid()) in (user_id, requested_by) or private.is_guardian_of(user_id) or (select private.has_platform_role('reviewer')));

create function private.protect_minor_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.user_id = old.user_id
    and private.dob_is_minor(old.date_of_birth)
    and new.date_of_birth is distinct from old.date_of_birth
    and (new.date_of_birth is null or new.date_of_birth < old.date_of_birth)
    and exists (select 1 from private.date_of_birth_locks where user_id = old.user_id)
    and not exists (select 1 from public.date_of_birth_corrections
      where user_id = old.user_id and status = 'approved' and requested_dob = new.date_of_birth)
  then
    raise exception 'Your date of birth can''t be changed here because you''re under 18. Ask for a correction from Family and consent.' using errcode = 'P0001';
  end if;
  if new.is_public and private.dob_is_minor(new.date_of_birth) and not private.consent_in_force(new.user_id, 'profile_visibility') then
    if tg_op = 'INSERT' or not old.is_public then
      raise exception 'A guardian needs to allow a public profile before you can turn this on.' using errcode = 'P0001';
    end if;
    new.is_public := false;
  end if;
  return new;
end $$;
create trigger athlete_profiles_protect_minor before insert or update on public.athlete_profiles
  for each row execute function private.protect_minor_profile();

create function private.lock_date_of_birth() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.date_of_birth_locks (user_id) values (new.user_id) on conflict do nothing;
  return null;
end $$;
create trigger athlete_profiles_lock_dob after insert or update on public.athlete_profiles
  for each row when (new.profile_status = 'submitted' and new.date_of_birth is not null) execute function private.lock_date_of_birth();

insert into private.date_of_birth_locks (user_id)
select user_id from public.athlete_profiles where profile_status = 'submitted' and date_of_birth is not null
on conflict do nothing;

-- One-time backfill: minors whose profile was already public go private
-- until a verified guardian allows it.
do $$
declare n int;
begin
  update public.athlete_profiles set is_public = false
  where is_public and private.dob_is_minor(date_of_birth) and not private.consent_in_force(user_id, 'profile_visibility');
  get diagnostics n = row_count;
  raise notice 'Set % public junior profile(s) to private', n;
end $$;

create function public.request_dob_correction(p_user uuid, p_dob date, p_reason text, p_evidence text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_current date; v_id uuid; v_path text;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_user <> auth.uid() and not private.is_guardian_of(p_user) then raise exception 'Not permitted' using errcode = '42501'; end if;
  select date_of_birth into v_current from public.athlete_profiles where user_id = p_user;
  if v_current is null then raise exception 'There is no date of birth to correct yet' using errcode = 'P0001'; end if;
  if p_dob is null or p_dob > current_date - interval '3 years' or p_dob < current_date - interval '100 years' then
    raise exception 'Enter a valid date of birth' using errcode = 'P0001';
  end if;
  if p_dob = v_current then raise exception 'That is already the date of birth on this profile' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Tell us what went wrong' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_evidence), 0) not between 1 and 5 then raise exception 'Add a document that shows the correct date' using errcode = 'P0001'; end if;
  foreach v_path in array p_evidence loop
    if not exists (select 1 from public.member_documents where path = v_path and user_id = auth.uid()) then
      raise exception 'Evidence must be one of your own documents' using errcode = '42501';
    end if;
  end loop;
  begin
    insert into public.date_of_birth_corrections (user_id, requested_by, current_dob, requested_dob, reason)
    values (p_user, auth.uid(), v_current, p_dob, left(trim(p_reason), 2000)) returning id into v_id;
  exception when unique_violation then
    raise exception 'A correction is already being checked' using errcode = 'P0001';
  end;
  -- 'dob:' keeps these apart from identity checks, which use the member's id.
  perform private.submit_verification('identity', 'dob:' || v_id,
    'Date of birth correction: ' || left(private.person_name(p_user), 80) || ', ' || to_char(v_current, 'DD Mon YYYY') || ' to ' || to_char(p_dob, 'DD Mon YYYY'),
    trim(p_reason), p_evidence);
end $$;

create function private.on_dob_correction_decided() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.date_of_birth_corrections; v_status text;
begin
  if new.subject_type <> 'identity' or new.subject_id not like 'dob:%' or new.status = old.status then return new; end if;
  v_status := case new.status when 'verified' then 'approved' when 'rejected' then 'rejected' when 'withdrawn' then 'withdrawn' end;
  if v_status is null then return new; end if;
  update public.date_of_birth_corrections set status = v_status, decided_at = now()
  where 'dob:' || id = new.subject_id and status = 'pending' returning * into v;
  if not found then return new; end if;
  if v_status = 'approved' then
    update public.athlete_profiles set date_of_birth = v.requested_dob where user_id = v.user_id;
  end if;
  if v.user_id <> v.requested_by and v_status in ('approved', 'rejected') then
    perform private.notify(v.user_id, 'guardian', case v_status when 'approved' then 'Your date of birth was corrected' else 'Your date of birth was not changed' end, null, '/workspace/guardian');
  end if;
  return new;
end $$;
create trigger verification_requests_dob_correction after update of status on public.verification_requests
  for each row execute function private.on_dob_correction_decided();

-- Second line of defence for the public athlete RPCs: re-check consent when
-- reading, and withhold a junior's photo without media consent. Patched in
-- place so whichever version of each function is installed keeps its shape.
do $$
declare f record; v_def text; n int := 0;
begin
  for f in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('search_public_athletes', 'get_public_athlete_profile', 'get_public_athlete_achievements', 'get_public_athlete_countries')
  loop
    v_def := pg_get_functiondef(f.oid);
    if position('p.is_public = true' in v_def) = 0 then
      raise exception 'Cannot add the consent check to %: expected filter not found', f.proname;
    end if;
    v_def := replace(v_def, 'p.is_public = true', 'p.is_public = true and private.has_consent(p.user_id, ''profile_visibility'')');
    v_def := regexp_replace(v_def, '\mp\.profile_photo_path\M', 'case when private.has_consent(p.user_id, ''media'') then p.profile_photo_path end as profile_photo_path');
    execute v_def;
    n := n + 1;
  end loop;
  if n < 4 then raise exception 'Expected at least four public athlete functions, found %', n; end if;
end $$;

-- ---------------------------------------------------------------------------
-- What a guardian sees
-- ---------------------------------------------------------------------------
-- Counts rows in a table another module may or may not have installed.
create function private.count_member_rows(p_table text, p_column text, p_user uuid) returns int
language plpgsql stable security definer set search_path = '' as $$
declare n int;
begin
  if not exists (select 1 from pg_catalog.pg_attribute where attrelid = to_regclass('public.' || quote_ident(p_table)) and attname = p_column and not attisdropped) then
    return null;
  end if;
  execute format('select count(*) from public.%I where %I = $1', p_table, p_column) into n using p_user;
  return n;
end $$;

create function public.get_guardian_children() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row order by row ->> 'name'), '[]'::jsonb) from (
    select jsonb_build_object(
      'link_id', l.id, 'child_id', l.child_user_id, 'relationship', l.relationship, 'status', l.status,
      -- A stranger holding a stray code must not learn a child's name.
      'name', case when l.status = 'verified' then private.person_name(l.child_user_id) else left(private.person_name(l.child_user_id), 1) || '.' end,
      'is_minor', private.is_minor(l.child_user_id),
      'date_of_birth', case when l.status = 'verified' and private.is_minor(l.child_user_id) then a.date_of_birth end,
      'sportfo_id', case when l.status = 'verified' then u.sportfo_id end,
      'is_public', case when l.status = 'verified' then coalesce(a.is_public, false) end,
      'public_slug', case when l.status = 'verified' and a.is_public then a.public_slug end,
      'review_status', r.status, 'review_reason', r.decision_reason,
      'activity', case when private.is_guardian_of(l.child_user_id) then jsonb_build_object(
        'applications', coalesce(private.count_member_rows('applications', 'applicant_id', l.child_user_id), 0),
        'events', coalesce(private.count_member_rows('event_registrations', 'user_id', l.child_user_id),
          (select count(*)::int from public.calendar_entries c where c.user_id = l.child_user_id and c.source_type = 'event')),
        'contacts', (select count(*) from public.contact_grants g where l.child_user_id in (g.user_low, g.user_high) and g.revoked_at is null)
      ) end) as row
    from public.guardian_links l
    left join public.athlete_profiles a on a.user_id = l.child_user_id
    left join public.sportfo_users u on u.user_id = l.child_user_id
    left join lateral (select status, decision_reason from public.verification_requests v
      where v.subject_type = 'guardian' and v.subject_id = l.id::text order by v.created_at desc limit 1) r on true
    where l.guardian_user_id = (select auth.uid()) and l.status <> 'revoked') t;
$$;

-- ---------------------------------------------------------------------------
-- Institution onboarding
-- ---------------------------------------------------------------------------
create table public.org_cohorts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  season text check (char_length(season) <= 40),
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index org_cohorts_name_idx on public.org_cohorts (org_id, lower(name)) where archived_at is null;
create trigger org_cohorts_set_updated_at before update on public.org_cohorts for each row execute function public.set_updated_at();

create table public.org_cohort_staff (
  cohort_id uuid not null references public.org_cohorts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (cohort_id, user_id)
);
create index org_cohort_staff_user_idx on public.org_cohort_staff (user_id);

create table public.member_imports (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  cohort_id uuid references public.org_cohorts (id) on delete set null,
  cohort_name text not null,
  file_name text not null check (char_length(file_name) between 1 and 200),
  file_sha256 text not null check (file_sha256 ~ '^[0-9a-f]{64}$'),
  total_rows int not null check (total_rows >= 0),
  imported_rows int not null default 0,
  invalid_rows int not null default 0,
  duplicate_rows int not null default 0,
  -- [{row, codes}]: row numbers and problem codes only, never the values.
  issues jsonb not null default '[]'::jsonb,
  status text not null default 'imported' check (status in ('imported', 'rolled_back')),
  imported_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  rolled_back_by uuid references auth.users (id) on delete set null,
  rolled_back_at timestamptz
);
create index member_imports_org_idx on public.member_imports (org_id, created_at desc);

create table public.provisional_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  cohort_id uuid not null references public.org_cohorts (id) on delete restrict,
  import_id uuid references public.member_imports (id) on delete set null,
  source text not null check (source in ('import', 'assisted')),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  name_key text generated always as (lower(regexp_replace(trim(full_name), '\s+', ' ', 'g'))) stored,
  date_of_birth date not null,
  gender text check (gender in ('male', 'female', 'other')),
  sport text check (char_length(sport) <= 80),
  city text check (char_length(city) <= 80),
  state text check (char_length(state) <= 80),
  phone text check (phone ~ '^\+?[0-9]{10,15}$'),
  email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  roll_number text check (char_length(roll_number) between 1 and 40),
  guardian_name text check (char_length(guardian_name) between 2 and 120),
  guardian_phone text check (guardian_phone ~ '^\+?[0-9]{10,15}$'),
  guardian_relationship text check (guardian_relationship in ('mother', 'father', 'legal_guardian', 'other')),
  assisted_reason text check (char_length(assisted_reason) <= 500),
  agreement_method text check (agreement_method in ('in_person', 'written', 'phone')),
  member_user_id uuid references auth.users (id) on delete set null,
  member_claimed_at timestamptz,
  guardian_user_id uuid references auth.users (id) on delete set null,
  guardian_claimed_at timestamptz,
  left_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index provisional_members_person_idx on public.provisional_members (org_id, name_key, date_of_birth) where left_at is null;
create unique index provisional_members_roll_idx on public.provisional_members (org_id, lower(roll_number)) where roll_number is not null and left_at is null;
create unique index provisional_members_account_idx on public.provisional_members (org_id, member_user_id) where member_user_id is not null;
create index provisional_members_cohort_idx on public.provisional_members (cohort_id, name_key);
create index provisional_members_import_idx on public.provisional_members (import_id);
create index provisional_members_member_idx on public.provisional_members (member_user_id);
create index provisional_members_guardian_idx on public.provisional_members (guardian_user_id);
create trigger provisional_members_set_updated_at before update on public.provisional_members for each row execute function public.set_updated_at();

create table public.provisional_claims (
  id uuid primary key default gen_random_uuid(),
  provisional_id uuid not null references public.provisional_members (id) on delete cascade,
  code_hash text not null unique,
  expires_at timestamptz not null,
  failed_attempts int not null default 0,
  cancelled_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index provisional_claims_member_idx on public.provisional_claims (provisional_id);

alter table public.org_cohorts enable row level security;
alter table public.org_cohort_staff enable row level security;
alter table public.member_imports enable row level security;
alter table public.provisional_members enable row level security;
alter table public.provisional_claims enable row level security;
revoke all on public.org_cohorts, public.org_cohort_staff, public.member_imports, public.provisional_members, public.provisional_claims from anon, authenticated;
grant select on public.org_cohorts, public.org_cohort_staff, public.member_imports to authenticated;

create function private.is_onboarding_org(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_org_verified(p_org) and exists (
    select 1 from public.organisations where id = p_org and kind in ('school', 'college', 'university', 'academy'));
$$;
create function private.can_manage_onboarding(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_org_role(p_org, array['owner', 'admin']) and private.is_onboarding_org(p_org);
$$;
create function private.can_access_cohort(p_cohort uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_cohorts c where c.id = p_cohort and (
    private.can_manage_onboarding(c.org_id)
    or (private.has_org_role(c.org_id, array['staff', 'coach']) and private.is_onboarding_org(c.org_id)
      and exists (select 1 from public.org_cohort_staff s where s.cohort_id = c.id and s.user_id = (select auth.uid())))));
$$;

create policy "managers and assigned staff" on public.org_cohorts for select to authenticated using (private.can_access_cohort(id));
create policy "managers and self" on public.org_cohort_staff for select to authenticated
  using (user_id = (select auth.uid()) or private.can_access_cohort(cohort_id));
create policy "managers and importer" on public.member_imports for select to authenticated
  using (private.can_manage_onboarding(org_id) or (imported_by = (select auth.uid()) and cohort_id is not null and private.can_access_cohort(cohort_id)));

create function public.save_cohort(p_org uuid, p_id uuid, p_name text, p_season text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not private.can_manage_onboarding(p_org) then raise exception 'Only an owner or admin of a verified institution can manage cohorts' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 80 then raise exception 'Give the cohort a name of up to 80 characters' using errcode = 'P0001'; end if;
  if p_id is null then
    insert into public.org_cohorts (org_id, name, season, created_by) values (p_org, trim(p_name), nullif(left(trim(p_season), 40), ''), auth.uid()) returning id into v_id;
  else
    update public.org_cohorts set name = trim(p_name), season = nullif(left(trim(p_season), 40), '') where id = p_id and org_id = p_org returning id into v_id;
    if v_id is null then raise exception 'Cohort not found' using errcode = 'P0002'; end if;
  end if;
  perform private.log_audit(case when p_id is null then 'cohort.created' else 'cohort.updated' end, 'cohort', v_id::text, p_org);
  return v_id;
exception when unique_violation then raise exception 'You already have a cohort with that name' using errcode = 'P0001';
end $$;

create function public.set_cohort_archived(p_cohort uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.org_cohorts where id = p_cohort;
  if v_org is null or not private.can_manage_onboarding(v_org) then raise exception 'Not permitted' using errcode = '42501'; end if;
  update public.org_cohorts set archived_at = case when p_archived then now() end where id = p_cohort;
  perform private.log_audit(case when p_archived then 'cohort.archived' else 'cohort.restored' end, 'cohort', p_cohort::text, v_org);
exception when unique_violation then raise exception 'Another active cohort already uses that name' using errcode = 'P0001';
end $$;

create function public.set_cohort_staff(p_cohort uuid, p_user uuid, p_assigned boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.org_cohorts;
begin
  select * into v from public.org_cohorts where id = p_cohort;
  if not found or not private.can_manage_onboarding(v.org_id) then raise exception 'Not permitted' using errcode = '42501'; end if;
  if p_assigned then
    if not exists (select 1 from public.organisation_members where org_id = v.org_id and user_id = p_user and status = 'active' and role in ('staff', 'coach')) then
      raise exception 'Only active staff and coaches of this institution can be assigned' using errcode = 'P0001';
    end if;
    insert into public.org_cohort_staff (cohort_id, user_id, assigned_by) values (p_cohort, p_user, auth.uid()) on conflict do nothing;
    if not found then return; end if;
    perform private.notify(p_user, 'organisations', 'You were assigned to ' || v.name, null,
      '/workspace/institution/' || (select slug from public.organisations where id = v.org_id));
  else
    delete from public.org_cohort_staff where cohort_id = p_cohort and user_id = p_user;
  end if;
  perform private.log_audit(case when p_assigned then 'cohort.staff_assigned' else 'cohort.staff_removed' end, 'cohort', p_cohort::text, v.org_id, null, jsonb_build_object('user_id', p_user));
end $$;

-- Leaving the institution (or losing the role) ends cohort access for good,
-- so being invited back later doesn't silently restore it.
create function private.on_org_member_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' or new.status <> 'active' or new.role not in ('staff', 'coach') then
    delete from public.org_cohort_staff s using public.org_cohorts c
    where c.id = s.cohort_id and c.org_id = old.org_id and s.user_id = old.user_id;
  end if;
  return null;
end $$;
create trigger organisation_members_cohort_access after update of status, role or delete on public.organisation_members
  for each row execute function private.on_org_member_changed();

-- provisional -> consent_pending (junior claimed, no guardian permission) -> active
create function private.roster_status(m public.provisional_members) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when m.left_at is not null then 'left'
    when m.member_user_id is null then 'provisional'
    when not private.has_consent(m.member_user_id, 'platform_participation') then 'consent_pending'
    else 'active' end;
$$;

-- One row as the institution may see it. Once a junior claims the record,
-- contact details and account facts need institution_sharing consent.
create function private.roster_row(m public.provisional_members) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'cohort_id', m.cohort_id, 'full_name', m.full_name, 'date_of_birth', m.date_of_birth, 'is_minor', x.minor,
    'gender', m.gender, 'sport', m.sport, 'city', m.city, 'state', m.state, 'roll_number', m.roll_number, 'source', m.source,
    'assisted_reason', m.assisted_reason, 'agreement_method', m.agreement_method, 'created_at', m.created_at, 'created_by', m.created_by,
    'member_claimed_at', m.member_claimed_at, 'guardian_claimed_at', m.guardian_claimed_at,
    'status', private.roster_status(m), 'sharing', x.sharing,
    'phone', case when x.sharing then m.phone end, 'email', case when x.sharing then m.email end,
    'guardian_name', case when x.sharing then m.guardian_name end, 'guardian_phone', case when x.sharing then m.guardian_phone end,
    'guardian_relationship', case when x.sharing then m.guardian_relationship end,
    'sportfo_id', case when x.sharing then (select sportfo_id from public.sportfo_users where user_id = m.member_user_id) end,
    'consents', case when x.sharing and x.minor and m.member_user_id is not null then coalesce((select jsonb_agg(distinct c.purpose)
      from public.guardian_consents c join public.guardian_links l on l.id = c.guardian_link_id
      where c.child_user_id = m.member_user_id and c.status = 'granted' and l.status = 'verified'), '[]'::jsonb) end,
    'claim_expires_at', (select max(expires_at) from public.provisional_claims where provisional_id = m.id and cancelled_at is null and expires_at > now()))
  from (select case when m.member_user_id is null then private.dob_is_minor(m.date_of_birth) else private.is_minor(m.member_user_id) end as minor,
    m.left_at is null and (m.member_user_id is null or private.has_consent(m.member_user_id, 'institution_sharing')) as sharing) x;
$$;

create function public.get_institution_roster(p_org uuid, p_cohort uuid default null, p_status text default null, p_query text default null, p_page int default 1) returns jsonb
language sql stable security definer set search_path = '' as $$
  with allowed as (
    select c.id from public.org_cohorts c where c.org_id = p_org and (p_cohort is null or c.id = p_cohort) and private.can_access_cohort(c.id)
  ), matching as (
    select m.id, m.name_key from public.provisional_members m join allowed a on a.id = m.cohort_id
    where (p_status is null or private.roster_status(m) = p_status)
      and (nullif(trim(p_query), '') is null or position(lower(trim(p_query)) in m.name_key) > 0 or lower(m.roll_number) = lower(trim(p_query)))
  ), page as (
    select id, name_key from matching order by name_key, id limit 20 offset (greatest(coalesce(p_page, 1), 1) - 1) * 20
  )
  select jsonb_build_object('total', (select count(*) from matching),
    'rows', coalesce((select jsonb_agg(private.roster_row(m) order by p.name_key, p.id) from page p join public.provisional_members m on m.id = p.id), '[]'::jsonb));
$$;

create function public.get_institution_summary(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('cohort_id', c.id, 'name', c.name, 'season', c.season, 'archived', c.archived_at is not null,
    'total', n.total, 'provisional', n.provisional, 'consent_pending', n.consent_pending, 'active', n.active) order by c.archived_at is not null, lower(c.name)), '[]'::jsonb)
  from public.org_cohorts c
  cross join lateral (
    select count(*) as total, count(*) filter (where s = 'provisional') as provisional,
      count(*) filter (where s = 'consent_pending') as consent_pending, count(*) filter (where s = 'active') as active
    from (select private.roster_status(m) as s from public.provisional_members m where m.cohort_id = c.id) q) n
  where c.org_id = p_org and private.can_access_cohort(c.id);
$$;

create function public.get_provisional_member(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.roster_row(m) || jsonb_build_object('org_id', m.org_id) from public.provisional_members m where m.id = p_id and private.can_access_cohort(m.cohort_id);
$$;

-- Shared by import and the assisted form; the app validates the same rules
-- first (src/features/institution/roster.ts) to explain problems per row.
create function private.insert_provisional(p_org uuid, p_cohort uuid, p_import uuid, p_source text, r jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_dob date := nullif(r ->> 'date_of_birth', '')::date;
begin
  if v_dob is null or v_dob > current_date - interval '3 years' or v_dob < current_date - interval '100 years' then
    raise exception 'Enter a valid date of birth' using errcode = 'P0001';
  end if;
  if private.dob_is_minor(v_dob) and (nullif(trim(r ->> 'guardian_name'), '') is null or nullif(r ->> 'guardian_phone', '') is null) then
    raise exception 'Add a parent or guardian''s name and phone number for anyone under 18' using errcode = 'P0001';
  end if;
  insert into public.provisional_members (org_id, cohort_id, import_id, source, full_name, date_of_birth, gender, sport, city, state, phone, email,
    roll_number, guardian_name, guardian_phone, guardian_relationship, assisted_reason, agreement_method, created_by)
  values (p_org, p_cohort, p_import, p_source, trim(r ->> 'full_name'), v_dob, nullif(r ->> 'gender', ''), nullif(trim(r ->> 'sport'), ''),
    nullif(trim(r ->> 'city'), ''), nullif(trim(r ->> 'state'), ''), nullif(r ->> 'phone', ''), nullif(trim(r ->> 'email'), ''),
    nullif(trim(r ->> 'roll_number'), ''), nullif(trim(r ->> 'guardian_name'), ''), nullif(r ->> 'guardian_phone', ''),
    nullif(r ->> 'guardian_relationship', ''), nullif(trim(r ->> 'assisted_reason'), ''), nullif(r ->> 'agreement_method', ''), auth.uid())
  on conflict do nothing returning id into v_id;
  return v_id;
exception
  when check_violation or invalid_datetime_format or datetime_field_overflow then
    raise exception 'Some details aren''t valid. Check the name, phone numbers and email.' using errcode = 'P0001';
end $$;

-- Which of these people the institution already has. Only answers about the
-- caller's own institution, and never says whose record or which cohort.
create function public.find_roster_duplicates(p_org uuid, p_cohort uuid, p_rows jsonb) returns int[]
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_access_cohort(p_cohort) or not exists (select 1 from public.org_cohorts where id = p_cohort and org_id = p_org) then
    raise exception 'You are not assigned to this cohort' using errcode = '42501';
  end if;
  if jsonb_array_length(p_rows) > 1000 then raise exception 'A file can hold up to 1,000 people' using errcode = 'P0001'; end if;
  return array(select (r ->> 'row')::int from jsonb_array_elements(p_rows) r where exists (
    select 1 from public.provisional_members m where m.org_id = p_org and m.left_at is null and (
      (m.name_key = lower(regexp_replace(trim(r ->> 'full_name'), '\s+', ' ', 'g')) and m.date_of_birth::text = r ->> 'date_of_birth')
      or lower(m.roll_number) = lower(nullif(trim(r ->> 'roll_number'), '')))));
end $$;

create function public.import_roster(p_org uuid, p_cohort uuid, p_file_name text, p_file_sha256 text, p_rows jsonb, p_total int, p_issues jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_cohort public.org_cohorts; v_import uuid; r jsonb; v_done int := 0; v_dupes int[] := '{}'; v_invalid int; v_in_file int;
begin
  select * into v_cohort from public.org_cohorts where id = p_cohort and org_id = p_org for share;
  if not found or not private.can_access_cohort(p_cohort) then raise exception 'You are not assigned to this cohort' using errcode = '42501'; end if;
  if v_cohort.archived_at is not null then raise exception 'This cohort is archived' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'There is nobody to import in this file' using errcode = 'P0001'; end if;
  if jsonb_array_length(p_rows) > 1000 or p_total > 1000 then raise exception 'A file can hold up to 1,000 people' using errcode = 'P0001'; end if;
  -- Serialises imports for one institution so a double click can't log the same file twice.
  perform pg_advisory_xact_lock(hashtextextended(p_org::text, 1));
  select count(*) filter (where not (i -> 'codes' ? 'duplicate_in_file')), count(*) filter (where i -> 'codes' ? 'duplicate_in_file')
    into v_invalid, v_in_file from jsonb_array_elements(p_issues) i;
  insert into public.member_imports (org_id, cohort_id, cohort_name, file_name, file_sha256, total_rows, invalid_rows, issues, imported_by)
  values (p_org, p_cohort, v_cohort.name, left(p_file_name, 200), p_file_sha256, p_total, v_invalid, p_issues, auth.uid()) returning id into v_import;
  for r in select * from jsonb_array_elements(p_rows) loop
    if private.insert_provisional(p_org, p_cohort, v_import, 'import', r) is null then
      v_dupes := v_dupes || (r ->> 'row')::int;
    else v_done := v_done + 1; end if;
  end loop;
  if v_done = 0 then raise exception 'Everyone in this file is already on your roster' using errcode = 'P0001'; end if;
  update public.member_imports set imported_rows = v_done, duplicate_rows = v_in_file + cardinality(v_dupes),
    issues = issues || coalesce((select jsonb_agg(jsonb_build_object('row', d, 'codes', jsonb_build_array('duplicate_existing'))) from unnest(v_dupes) d), '[]'::jsonb)
  where id = v_import;
  perform private.log_audit('roster.imported', 'member_import', v_import::text, p_org, null, jsonb_build_object('file_name', left(p_file_name, 200),
    'sha256', p_file_sha256, 'cohort_id', p_cohort, 'total', p_total, 'imported', v_done, 'invalid', v_invalid, 'duplicates', v_in_file + cardinality(v_dupes)));
  return jsonb_build_object('import_id', v_import, 'imported', v_done, 'skipped', p_total - v_done);
end $$;

create function public.rollback_import(p_import uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare v public.member_imports; n int;
begin
  select * into v from public.member_imports where id = p_import for update;
  if not found or not private.can_manage_onboarding(v.org_id) then raise exception 'Only an owner or admin can undo an import' using errcode = '42501'; end if;
  if v.status <> 'imported' then raise exception 'This import has already been undone' using errcode = 'P0001'; end if;
  perform 1 from public.provisional_members where import_id = p_import for update;
  if exists (select 1 from public.provisional_members where import_id = p_import and (member_claimed_at is not null or guardian_claimed_at is not null)) then
    raise exception 'Someone has already claimed a record from this import, so it can''t be undone. Remove records one by one instead.' using errcode = 'P0001';
  end if;
  delete from public.provisional_members where import_id = p_import;
  get diagnostics n = row_count;
  update public.member_imports set status = 'rolled_back', rolled_back_by = auth.uid(), rolled_back_at = now() where id = p_import;
  perform private.log_audit('roster.import_rolled_back', 'member_import', p_import::text, v.org_id, null, jsonb_build_object('removed', n));
  return n;
end $$;

create function public.save_provisional_member(p_cohort uuid, p_id uuid, p_details jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_cohort public.org_cohorts; m public.provisional_members; v_id uuid; v_dob date;
begin
  select * into v_cohort from public.org_cohorts where id = p_cohort;
  if not found or not private.can_access_cohort(p_cohort) then raise exception 'You are not assigned to this cohort' using errcode = '42501'; end if;
  if v_cohort.archived_at is not null then raise exception 'This cohort is archived' using errcode = 'P0001'; end if;
  if p_id is null then
    if nullif(trim(p_details ->> 'assisted_reason'), '') is null then raise exception 'Say why you are registering this person for them' using errcode = 'P0001'; end if;
    if coalesce(p_details ->> 'agreement_method', '') not in ('in_person', 'written', 'phone') then raise exception 'Say how the person or their guardian agreed' using errcode = 'P0001'; end if;
    v_id := private.insert_provisional(v_cohort.org_id, p_cohort, null, 'assisted', p_details);
    if v_id is null then raise exception 'Someone with this name and date of birth, or this roll number, is already on your roster' using errcode = 'P0001'; end if;
    perform private.log_audit('roster.assisted_registration', 'provisional_member', v_id::text, v_cohort.org_id, p_details ->> 'assisted_reason',
      jsonb_build_object('agreement_method', p_details ->> 'agreement_method'));
    return v_id;
  end if;
  select * into m from public.provisional_members where id = p_id for update;
  if not found or m.org_id <> v_cohort.org_id or not private.can_access_cohort(m.cohort_id) then raise exception 'Record not found' using errcode = 'P0002'; end if;
  if m.member_claimed_at is not null or m.guardian_claimed_at is not null then
    raise exception 'This record has been claimed, so its details belong to the member now' using errcode = 'P0001';
  end if;
  v_dob := nullif(p_details ->> 'date_of_birth', '')::date;
  if v_dob is null or v_dob > current_date - interval '3 years' or v_dob < current_date - interval '100 years' then raise exception 'Enter a valid date of birth' using errcode = 'P0001'; end if;
  if private.dob_is_minor(v_dob) and (nullif(trim(p_details ->> 'guardian_name'), '') is null or nullif(p_details ->> 'guardian_phone', '') is null) then
    raise exception 'Add a parent or guardian''s name and phone number for anyone under 18' using errcode = 'P0001';
  end if;
  update public.provisional_members set cohort_id = p_cohort, full_name = trim(p_details ->> 'full_name'), date_of_birth = v_dob,
    gender = nullif(p_details ->> 'gender', ''), sport = nullif(trim(p_details ->> 'sport'), ''), city = nullif(trim(p_details ->> 'city'), ''),
    state = nullif(trim(p_details ->> 'state'), ''), phone = nullif(p_details ->> 'phone', ''), email = nullif(trim(p_details ->> 'email'), ''),
    roll_number = nullif(trim(p_details ->> 'roll_number'), ''), guardian_name = nullif(trim(p_details ->> 'guardian_name'), ''),
    guardian_phone = nullif(p_details ->> 'guardian_phone', ''), guardian_relationship = nullif(p_details ->> 'guardian_relationship', '')
  where id = p_id;
  perform private.log_audit('roster.record_updated', 'provisional_member', p_id::text, m.org_id);
  return p_id;
exception
  when unique_violation then raise exception 'Someone with this name and date of birth, or this roll number, is already on your roster' using errcode = 'P0001';
  when check_violation or invalid_datetime_format or datetime_field_overflow then raise exception 'Some details aren''t valid. Check the name, phone numbers and email.' using errcode = 'P0001';
end $$;

-- Deletes the institution's record. A claimed account belongs to its member and is untouched.
create function public.remove_provisional_member(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.provisional_members;
begin
  select * into m from public.provisional_members where id = p_id for update;
  if not found or not private.can_manage_onboarding(m.org_id) then raise exception 'Only an owner or admin can remove a record' using errcode = '42501'; end if;
  delete from public.provisional_members where id = p_id;
  perform private.log_audit('roster.record_removed', 'provisional_member', p_id::text, m.org_id);
end $$;

create function private.new_claim(p_member uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text := private.new_code(12);
begin
  update public.provisional_claims set cancelled_at = now() where provisional_id = p_member and cancelled_at is null;
  insert into public.provisional_claims (provisional_id, code_hash, expires_at, created_by)
  values (p_member, private.hash_code(v_code), now() + interval '14 days', auth.uid());
  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9);
end $$;

create function public.create_claim_code(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.provisional_members;
begin
  select * into m from public.provisional_members where id = p_id for update;
  if not found or not private.can_access_cohort(m.cohort_id) then raise exception 'Record not found' using errcode = 'P0002'; end if;
  if m.left_at is not null then raise exception 'This person removed themselves from your roster' using errcode = 'P0001'; end if;
  if m.member_claimed_at is not null and (m.guardian_claimed_at is not null or not private.dob_is_minor(m.date_of_birth)) then
    raise exception 'This record has already been claimed' using errcode = 'P0001';
  end if;
  perform private.log_audit('roster.claim_code_created', 'provisional_member', p_id::text, m.org_id);
  return private.new_claim(p_id);
end $$;

-- A printable sheet of codes is an export of names, so owner/admin only.
create function public.create_cohort_claim_codes(p_cohort uuid) returns table (full_name text, roll_number text, is_minor boolean, code text)
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; m public.provisional_members; n int := 0;
begin
  select org_id into v_org from public.org_cohorts where id = p_cohort;
  if v_org is null or not private.can_manage_onboarding(v_org) then raise exception 'Only an owner or admin can create codes for a whole cohort' using errcode = '42501'; end if;
  for m in select * from public.provisional_members p where p.cohort_id = p_cohort and p.member_claimed_at is null and p.left_at is null order by p.name_key for update loop
    full_name := m.full_name; roll_number := m.roll_number; is_minor := private.dob_is_minor(m.date_of_birth); code := private.new_claim(m.id);
    n := n + 1;
    return next;
  end loop;
  perform private.log_audit('roster.claim_codes_exported', 'cohort', p_cohort::text, v_org, null, jsonb_build_object('codes', n));
end $$;

create function public.export_roster(p_org uuid, p_cohort uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_rows jsonb;
begin
  if not private.can_manage_onboarding(p_org) then raise exception 'Only an owner or admin can export the roster' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(private.roster_row(m) || jsonb_build_object('cohort', c.name) order by lower(c.name), m.name_key), '[]'::jsonb) into v_rows
  from public.provisional_members m join public.org_cohorts c on c.id = m.cohort_id
  where m.org_id = p_org and (p_cohort is null or m.cohort_id = p_cohort);
  perform private.log_audit('roster.exported', 'organisation', p_org::text, p_org, null, jsonb_build_object('rows', jsonb_array_length(v_rows), 'cohort_id', p_cohort));
  return v_rows;
end $$;

-- ---------------------------------------------------------------------------
-- Claiming a record
-- ---------------------------------------------------------------------------
-- Works signed out, so it says as little as possible: 60 random bits guard
-- it and it still returns only the institution's name and an initial.
create function public.get_claim_preview(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('organisation', o.name, 'org_id', o.id, 'initial', upper(left(trim(m.full_name), 1)),
    'is_minor', private.dob_is_minor(m.date_of_birth), 'expires_at', c.expires_at,
    'member_claimed', m.member_claimed_at is not null, 'guardian_claimed', m.guardian_claimed_at is not null)
  from public.provisional_claims c join public.provisional_members m on m.id = c.provisional_id join public.organisations o on o.id = m.org_id
  where c.code_hash = private.hash_code(p_code) and c.cancelled_at is null and c.expires_at > now() and m.left_at is null
    and private.is_onboarding_org(o.id);
$$;

create function public.claim_provisional_record(p_code text, p_as text, p_date_of_birth date, p_relationship text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); c public.provisional_claims; m public.provisional_members; a public.athlete_profiles; v_minor boolean; v_link uuid;
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_as not in ('member', 'guardian') then return jsonb_build_object('ok', false, 'field', 'as', 'message', 'Say who you are.'); end if;
  if private.too_many_attempts(v_user) then return jsonb_build_object('ok', false, 'message', 'Too many attempts. Please wait an hour and try again.'); end if;
  select * into c from public.provisional_claims where code_hash = private.hash_code(p_code) for update;
  if not found or c.cancelled_at is not null or c.expires_at < now() then
    insert into private.code_attempts (user_id) values (v_user);
    return jsonb_build_object('ok', false, 'message', 'This link has expired or been replaced. Ask your school or academy for a new one.');
  end if;
  select * into m from public.provisional_members where id = c.provisional_id for update;
  if m.left_at is not null or not private.is_onboarding_org(m.org_id) then
    return jsonb_build_object('ok', false, 'message', 'This record is no longer available. Contact your school or academy.');
  end if;
  -- Second factor against forwarded or mixed-up links.
  if m.date_of_birth is distinct from p_date_of_birth then
    insert into private.code_attempts (user_id) values (v_user);
    update public.provisional_claims set failed_attempts = failed_attempts + 1,
      cancelled_at = case when failed_attempts + 1 >= 5 then now() end where id = c.id;
    return jsonb_build_object('ok', false, 'field', 'dateOfBirth', 'message', 'That doesn''t match the date of birth on this record. Check it with your school or academy.');
  end if;
  if v_user in (m.created_by, c.created_by) then
    return jsonb_build_object('ok', false, 'message', 'You prepared this record or its link. Ask a colleague to create a new link for you to claim.');
  end if;
  v_minor := private.dob_is_minor(m.date_of_birth);

  if p_as = 'guardian' then
    if not v_minor then return jsonb_build_object('ok', false, 'message', 'This record is for an adult, so they need to claim it themselves.'); end if;
    if private.is_minor(v_user) then return jsonb_build_object('ok', false, 'message', 'A guardian must be 18 or over.'); end if;
    if m.guardian_claimed_at is not null then return jsonb_build_object('ok', false, 'message', 'A guardian has already claimed this record.'); end if;
    if v_user = m.member_user_id then return jsonb_build_object('ok', false, 'message', 'This account already belongs to the young person on this record.'); end if;
    if coalesce(p_relationship, '') not in ('mother', 'father', 'legal_guardian', 'other') then
      return jsonb_build_object('ok', false, 'field', 'relationship', 'message', 'Choose how you are related to the child.');
    end if;
    update public.provisional_members set guardian_user_id = v_user, guardian_claimed_at = now(), guardian_relationship = p_relationship where id = m.id;
    if m.member_user_id is not null then v_link := private.open_guardian_link(v_user, m.member_user_id, p_relationship); end if;
    perform private.log_audit('roster.claimed_by_guardian', 'provisional_member', m.id::text, m.org_id);
    return jsonb_build_object('ok', true, 'as', 'guardian', 'link_id', v_link, 'is_minor', true);
  end if;

  if m.member_claimed_at is not null then return jsonb_build_object('ok', false, 'message', 'This record has already been claimed.'); end if;
  if v_user = m.guardian_user_id then
    return jsonb_build_object('ok', false, 'message', 'You claimed this record as the guardian. Your child needs to sign in with their own account.');
  end if;
  if exists (select 1 from public.provisional_members where org_id = m.org_id and member_user_id = v_user) then
    return jsonb_build_object('ok', false, 'message', 'This account is already linked to another record at this institution.');
  end if;
  select * into a from public.athlete_profiles where user_id = v_user for update;
  if found and a.date_of_birth is not null and a.date_of_birth <> m.date_of_birth then
    return jsonb_build_object('ok', false, 'message', 'Your SportFo profile has a different date of birth from this record. Ask your school or academy to check it.');
  end if;
  -- A new account starts with a private draft made from the record; an
  -- existing profile is never overwritten.
  insert into public.athlete_profiles (user_id, full_name, date_of_birth, gender, city, state, country)
  values (v_user, m.full_name, m.date_of_birth, m.gender, m.city, m.state, 'India')
  on conflict (user_id) do update set date_of_birth = coalesce(public.athlete_profiles.date_of_birth, excluded.date_of_birth);
  if a.id is null and m.sport is not null then
    insert into public.athlete_sports (athlete_profile_id, primary_sport) select id, m.sport from public.athlete_profiles where user_id = v_user;
  end if;
  insert into private.date_of_birth_locks (user_id) values (v_user) on conflict do nothing;
  perform public.ensure_sportfo_id();
  update public.provisional_members set member_user_id = v_user, member_claimed_at = now() where id = m.id;
  if v_minor and m.guardian_user_id is not null then
    v_link := private.open_guardian_link(m.guardian_user_id, v_user, coalesce(m.guardian_relationship, 'other'));
  end if;
  if not v_minor or m.guardian_claimed_at is not null then
    update public.provisional_claims set cancelled_at = now() where id = c.id;
  end if;
  perform private.log_audit('roster.claimed_by_member', 'provisional_member', m.id::text, m.org_id);
  return jsonb_build_object('ok', true, 'as', 'member', 'link_id', v_link, 'is_minor', v_minor);
end $$;

-- What institutions hold about me and my children, and a way out.
create function public.get_my_institution_records() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'organisation', o.name, 'org_slug', o.slug, 'cohort', c.name,
    'name', m.full_name, 'is_mine', m.member_user_id is not distinct from (select auth.uid()),
    'status', private.roster_status(m), 'waiting_for_child', m.member_user_id is null) order by o.name, m.name_key), '[]'::jsonb)
  from public.provisional_members m join public.organisations o on o.id = m.org_id join public.org_cohorts c on c.id = m.cohort_id
  where m.left_at is null and (m.member_user_id = (select auth.uid()) or (m.member_user_id is null and m.guardian_user_id = (select auth.uid()))
    or (m.member_user_id is not null and private.is_guardian_of(m.member_user_id)));
$$;

create function public.leave_institution_record(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.provisional_members;
begin
  select * into m from public.provisional_members where id = p_id for update;
  if not found or m.left_at is not null or not (coalesce(m.member_user_id = auth.uid(), false)
    or (m.member_user_id is null and coalesce(m.guardian_user_id = auth.uid(), false)) or (m.member_user_id is not null and private.is_guardian_of(m.member_user_id))) then
    raise exception 'Record not found' using errcode = 'P0002';
  end if;
  -- Contact details go; the name stays so the roster still adds up.
  update public.provisional_members set left_at = now(), member_user_id = null, guardian_user_id = null, phone = null, email = null,
    guardian_name = null, guardian_phone = null where id = p_id;
  update public.provisional_claims set cancelled_at = now() where provisional_id = p_id and cancelled_at is null;
  perform private.log_audit('roster.member_left', 'provisional_member', p_id::text, m.org_id);
  perform private.notify_org(m.org_id, array['owner', 'admin'], 'organisations', m.full_name || ' left your roster', null,
    '/workspace/institution/' || (select slug from public.organisations where id = m.org_id));
end $$;

-- ---------------------------------------------------------------------------
-- Grants: nothing by default, then exactly what policies and the app need
-- ---------------------------------------------------------------------------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' and p.proname in ('dob_is_minor', 'normalise_code', 'hash_code', 'new_code', 'too_many_attempts', 'person_name',
        'open_guardian_link', 'on_guardian_verification', 'consent_in_force', 'apply_consent_loss', 'on_consent_ended', 'on_guardian_link_ended',
        'protect_minor_profile', 'lock_date_of_birth', 'on_dob_correction_decided', 'count_member_rows', 'is_onboarding_org', 'can_manage_onboarding',
        'can_access_cohort', 'on_org_member_changed', 'roster_row', 'roster_status', 'insert_provisional', 'new_claim'))
      or (n.nspname = 'public' and p.proname in ('create_guardian_invite', 'cancel_guardian_invite', 'redeem_guardian_code', 'submit_guardian_evidence',
        'grant_guardian_consent', 'withdraw_guardian_consent', 'end_guardian_link', 'request_dob_correction', 'get_guardian_children', 'save_cohort',
        'set_cohort_archived', 'set_cohort_staff', 'get_institution_roster', 'get_institution_summary', 'get_provisional_member', 'find_roster_duplicates',
        'import_roster', 'rollback_import', 'save_provisional_member', 'remove_provisional_member', 'create_claim_code', 'create_cohort_claim_codes',
        'export_roster', 'get_claim_preview', 'claim_provisional_record', 'get_my_institution_records', 'leave_institution_record'))
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
grant execute on function public.get_claim_preview(text) to anon;
grant execute on function private.can_manage_onboarding(uuid), private.can_access_cohort(uuid) to authenticated;
