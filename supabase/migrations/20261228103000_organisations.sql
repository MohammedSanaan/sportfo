-- Organisations module: registration and verification, scoped staff roles,
-- teams and rosters, and the opt-in public people directory.
--
-- Every write goes through an RPC here. Roster rows for minors are visible
-- to the organisation only while a guardian's institution_sharing consent
-- is in force, so withdrawing consent takes effect immediately.

-- /athletes calls search_public_athletes by name. Two overloads that both
-- satisfy the call make PostgREST refuse it, so only the version with
-- p_parallel_track stays.
drop function if exists public.search_public_athletes(text, text, text, text, text, text, integer, integer);

alter table public.organisations add column verified_at timestamptz;
create index organisations_directory_idx on public.organisations (name) where is_public and status = 'active';
create index organisations_state_idx on public.organisations (state) where is_public and status = 'active';
create index sportfo_users_sportfo_id_upper_idx on public.sportfo_users (upper(sportfo_id));

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.organisation_teams (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  sport text not null check (char_length(sport) between 1 and 80),
  age_group text check (char_length(age_group) <= 60),
  description text check (char_length(description) <= 1000),
  is_public boolean not null default false,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index organisation_teams_org_idx on public.organisation_teams (org_id, status);

create table public.organisation_team_coaches (
  team_id uuid not null references public.organisation_teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  assigned_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index organisation_team_coaches_user_idx on public.organisation_team_coaches (user_id);

create table public.organisation_team_athletes (
  team_id uuid not null references public.organisation_teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'active', 'inactive', 'left')),
  position text check (char_length(position) <= 80),
  invited_by uuid references auth.users (id) on delete set null,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index organisation_team_athletes_user_idx on public.organisation_team_athletes (user_id, status);

-- Coaches and professionals choose to appear in the people directory;
-- nobody is listed by default.
create table public.member_listings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  slug text not null unique,
  registration_type text not null check (registration_type in ('academy_coach_parent', 'performance_expert', 'media_creator',
    'management_legal', 'event_operations', 'sponsor_csr', 'talent_analytics')),
  headline text not null check (char_length(trim(headline)) between 3 and 140),
  about text check (char_length(about) <= 2000),
  sports text[] not null default '{}' check (cardinality(sports) <= 10),
  city text check (char_length(city) <= 80),
  state text check (char_length(state) <= 80),
  is_listed boolean not null default false,
  hidden_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index member_listings_directory_idx on public.member_listings (registration_type, state) where is_listed and hidden_reason is null;
create index member_listings_sports_idx on public.member_listings using gin (sports);

do $$
declare t text;
begin
  foreach t in array array['organisation_teams', 'organisation_team_coaches', 'organisation_team_athletes', 'member_listings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    if t <> 'organisation_team_coaches' then
      execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
    end if;
  end loop;
end $$;
grant select on public.organisation_teams to anon;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create function private.team_org(p_team uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select org_id from public.organisation_teams where id = p_team;
$$;

-- Owners and admins manage every team; a coach manages only teams they are
-- assigned to, and only while they still work for the organisation.
create function private.can_manage_team(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organisation_teams t
    where t.id = p_team and (
      private.has_org_role(t.org_id, array['owner', 'admin'])
      or (private.has_org_role(t.org_id, array['coach']) and exists (
        select 1 from public.organisation_team_coaches c where c.team_id = t.id and c.user_id = (select auth.uid())))));
$$;

revoke all on function private.team_org(uuid), private.can_manage_team(uuid) from public;
grant execute on function private.team_org(uuid) to authenticated;

create policy "public or own organisation" on public.organisation_teams for select to anon, authenticated
  using ((is_public and status = 'active' and exists (
      select 1 from public.organisations o where o.id = org_id and o.is_public and o.status = 'active'))
    or private.has_org_role(org_id));
create policy "same organisation" on public.organisation_team_coaches for select to authenticated
  using (user_id = (select auth.uid()) or private.has_org_role(private.team_org(team_id)));
-- Staff read rosters through get_team_roster, which applies consent and
-- masking; the raw rows are only for the athlete and their guardian.
create policy "own or child roster entries" on public.organisation_team_athletes for select to authenticated
  using (user_id = (select auth.uid()) or private.is_guardian_of(user_id));
create policy "own listing" on public.member_listings for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_platform_role('moderator')));

create function private.require_adult() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first' using errcode = '28000'; end if;
  if private.is_minor(auth.uid()) then
    raise exception 'You need to be 18 or older to do this. A parent or guardian can do it from their own account.' using errcode = '42501';
  end if;
  return auth.uid();
end $$;

-- Locks the organisation, so two managers can't change membership at once,
-- and returns the caller's role.
create function private.org_manager_role(p_org uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_role text; v_status text;
begin
  select status into v_status from public.organisations where id = p_org for update;
  select role into v_role from public.organisation_members where org_id = p_org and user_id = auth.uid() and status = 'active';
  if v_role is null or v_role not in ('owner', 'admin') then
    raise exception 'Only an owner or admin can do this' using errcode = '42501';
  end if;
  if v_status <> 'active' then
    raise exception 'This organisation is suspended, so changes are paused' using errcode = 'P0001';
  end if;
  return v_role;
end $$;

create function private.clean_sports(p_sports text[]) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(s order by s), '{}') from (select distinct trim(x) as s from unnest(p_sports) x where char_length(trim(x)) between 1 and 80 limit 20) q;
$$;

revoke all on function private.can_manage_team(uuid), private.require_adult(), private.org_manager_role(uuid), private.clean_sports(text[])
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Registration and profile
-- ---------------------------------------------------------------------------
create function public.create_organisation(
  p_name text, p_kind text, p_representative_name text, p_representative_role text, p_contact_email text,
  p_contact_phone text default null, p_registration_number text default null, p_address text default null,
  p_tagline text default null, p_description text default null, p_sports text[] default '{}',
  p_city text default null, p_state text default null, p_website text default null) returns table (id uuid, slug text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_user uuid := private.require_adult(); v_id uuid; v_slug text;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 160 then raise exception 'Enter the organisation''s name' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(p_representative_name, ''))) < 2 or coalesce(p_contact_email, '') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter the representative''s name and a valid email address' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('create_organisation:' || v_user::text, 0));
  if (select count(*) from public.organisations o where o.created_by = v_user and o.created_at > now() - interval '1 day') >= 5 then
    raise exception 'You''ve registered several organisations today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  v_slug := private.unique_slug('public.organisations', p_name);
  insert into public.organisations (slug, name, kind, tagline, description, sports, city, state, website, is_public, created_by)
  values (v_slug, trim(p_name), p_kind, nullif(trim(p_tagline), ''), nullif(trim(p_description), ''), private.clean_sports(p_sports),
    nullif(trim(p_city), ''), nullif(trim(p_state), ''), nullif(trim(p_website), ''), false, v_user)
  returning organisations.id into v_id;
  insert into public.organisation_private (org_id, representative_name, representative_role, contact_email, contact_phone, registration_number, address)
  values (v_id, trim(p_representative_name), nullif(trim(p_representative_role), ''), lower(trim(p_contact_email)), nullif(trim(p_contact_phone), ''),
    nullif(trim(p_registration_number), ''), nullif(trim(p_address), ''));
  insert into public.organisation_members (org_id, user_id, role) values (v_id, v_user, 'owner');
  perform private.log_audit('organisation.created', 'organisation', v_id::text, v_id);
  return query select v_id, v_slug;
end $$;

-- A verified badge vouches for the details a reviewer saw. When one of
-- those changes, the badge comes off and a new review opens.
create function private.flag_org_rereview(p_org uuid, p_changes text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  select name into v_name from public.organisations where id = p_org;
  with closed as (
    update public.verification_requests set status = 'expired', decision_reason = 'Replaced by a new review after details changed'
    where subject_type = 'organisation' and subject_id = p_org::text and status = 'verified' returning id)
  insert into public.verification_events (request_id, actor_id, from_status, to_status, note)
  select id, auth.uid(), 'verified', 'expired', 'Verified details changed' from closed;
  if not exists (select 1 from public.verification_requests where subject_type = 'organisation' and subject_id = p_org::text
    and status in ('submitted', 'under_review', 'clarification')) then
    perform private.submit_verification('organisation', p_org::text, v_name, 'Verified details changed. ' || p_changes, '{}', p_org);
  end if;
  update public.organisations set verification_status = 'submitted', verified_at = null, verified_until = null where id = p_org;
end $$;
revoke all on function private.flag_org_rereview(uuid, text) from public, anon, authenticated;

create function public.update_organisation(p_org uuid, p_name text, p_kind text, p_tagline text, p_description text,
  p_sports text[], p_city text, p_state text, p_website text, p_is_public boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare o public.organisations; v_changes text;
begin
  perform private.org_manager_role(p_org);
  select * into o from public.organisations where id = p_org;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 160 then raise exception 'Enter the organisation''s name' using errcode = 'P0001'; end if;
  v_changes := concat_ws(' ',
    case when o.name <> trim(p_name) then format('Name: "%s" to "%s".', o.name, trim(p_name)) end,
    case when o.kind <> p_kind then format('Type: %s to %s.', o.kind, p_kind) end);
  update public.organisations set name = trim(p_name), kind = p_kind, tagline = nullif(trim(p_tagline), ''), description = nullif(trim(p_description), ''),
    sports = private.clean_sports(p_sports), city = nullif(trim(p_city), ''), state = nullif(trim(p_state), ''),
    website = nullif(trim(p_website), ''), is_public = coalesce(p_is_public, false)
  where id = p_org;
  perform private.log_audit('organisation.updated', 'organisation', p_org::text, p_org, null, jsonb_build_object('is_public', coalesce(p_is_public, false)));
  if o.verification_status = 'verified' and v_changes <> '' then
    perform private.flag_org_rereview(p_org, v_changes);
    return true;
  end if;
  return false;
end $$;

create function public.update_organisation_private(p_org uuid, p_representative_name text, p_representative_role text, p_contact_email text,
  p_contact_phone text, p_registration_number text, p_address text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_verified boolean; p public.organisation_private; v_changes text;
begin
  perform private.org_manager_role(p_org);
  if char_length(trim(coalesce(p_representative_name, ''))) < 2 or coalesce(p_contact_email, '') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter the representative''s name and a valid email address' using errcode = 'P0001';
  end if;
  select verification_status = 'verified' into v_verified from public.organisations where id = p_org;
  select * into p from public.organisation_private where org_id = p_org;
  v_changes := concat_ws(' ',
    case when p.representative_name is distinct from trim(p_representative_name) then 'Representative changed.' end,
    case when p.registration_number is distinct from nullif(trim(p_registration_number), '') then 'Registration number changed.' end);
  insert into public.organisation_private (org_id, representative_name, representative_role, contact_email, contact_phone, registration_number, address)
  values (p_org, trim(p_representative_name), nullif(trim(p_representative_role), ''), lower(trim(p_contact_email)), nullif(trim(p_contact_phone), ''),
    nullif(trim(p_registration_number), ''), nullif(trim(p_address), ''))
  on conflict (org_id) do update set representative_name = excluded.representative_name, representative_role = excluded.representative_role,
    contact_email = excluded.contact_email, contact_phone = excluded.contact_phone, registration_number = excluded.registration_number, address = excluded.address;
  perform private.log_audit('organisation.details_updated', 'organisation', p_org::text, p_org);
  if v_verified and v_changes <> '' then
    perform private.flag_org_rereview(p_org, v_changes);
    return true;
  end if;
  return false;
end $$;

create function public.set_organisation_logo(p_org uuid, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.org_manager_role(p_org);
  if p_path is not null and split_part(p_path, '/', 1) <> auth.uid()::text then
    raise exception 'Upload the logo from your own account' using errcode = '42501';
  end if;
  update public.organisations set logo_path = p_path where id = p_org;
  perform private.log_audit(case when p_path is null then 'organisation.logo_removed' else 'organisation.logo_updated' end, 'organisation', p_org::text, p_org);
end $$;

-- ---------------------------------------------------------------------------
-- Verification
-- ---------------------------------------------------------------------------
-- Starts a review, or answers a reviewer's question on the open one.
create function public.submit_organisation_verification(p_org uuid, p_statement text default null, p_evidence text[] default '{}') returns uuid
language plpgsql security definer set search_path = '' as $$
declare o public.organisations; r public.verification_requests; v_id uuid; v_path text;
begin
  perform private.org_manager_role(p_org);
  select * into o from public.organisations where id = p_org;
  foreach v_path in array coalesce(p_evidence, '{}') loop
    if not exists (select 1 from public.member_documents d where d.path = v_path and d.user_id = auth.uid()) then
      raise exception 'Evidence must be one of your own documents' using errcode = '42501';
    end if;
  end loop;
  if cardinality(coalesce(p_evidence, '{}')) > 10 then raise exception 'Attach up to 10 documents' using errcode = 'P0001'; end if;
  select * into r from public.verification_requests where subject_type = 'organisation' and subject_id = p_org::text
    and status in ('submitted', 'under_review', 'clarification') for update;
  if found then
    if r.status <> 'clarification' then raise exception 'A review is already in progress. We''ll let you know when it''s finished.' using errcode = 'P0001'; end if;
    if coalesce(trim(p_statement), '') = '' and cardinality(coalesce(p_evidence, '{}')) = 0 then
      raise exception 'Answer the reviewer''s question or attach a document' using errcode = 'P0001';
    end if;
    update public.verification_requests set status = 'submitted', statement = coalesce(nullif(trim(p_statement), ''), statement),
      evidence_paths = (select array_agg(distinct x) from unnest(evidence_paths || coalesce(p_evidence, '{}')) x)
    where id = r.id;
    insert into public.verification_events (request_id, actor_id, from_status, to_status, note)
    values (r.id, auth.uid(), 'clarification', 'submitted', nullif(trim(p_statement), ''));
    perform private.log_audit('verification.answered', 'organisation', p_org::text, p_org);
    return r.id;
  end if;
  if o.verification_status = 'verified' and (o.verified_until is null or o.verified_until > current_date + 60) then
    raise exception 'This organisation is already verified' using errcode = 'P0001';
  end if;
  if cardinality(coalesce(p_evidence, '{}')) = 0 then
    raise exception 'Attach at least one document that proves the organisation exists' using errcode = 'P0001';
  end if;
  v_id := private.submit_verification('organisation', p_org::text, o.name, nullif(trim(p_statement), ''), p_evidence, p_org);
  -- An early renewal keeps the current badge until its end date.
  update public.organisations set verification_status = 'submitted' where id = p_org
    and not (verification_status = 'verified' and verified_until >= current_date);
  return v_id;
end $$;

create function private.on_org_verification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_org uuid := new.subject_id::uuid; o public.organisations;
begin
  if new.status = 'verified' and exists (select 1 from public.organisation_members where org_id = v_org and user_id = auth.uid() and status = 'active') then
    raise exception 'You belong to this organisation, so someone else needs to review it' using errcode = '42501';
  end if;
  select * into o from public.organisations where id = v_org for update;
  if not found then return new; end if;
  if new.status = 'verified' then
    update public.verification_requests set status = 'expired', decision_reason = 'Replaced by a newer verification'
    where subject_type = 'organisation' and subject_id = new.subject_id and status = 'verified' and id <> new.id;
    update public.organisations set verification_status = 'verified', verified_at = coalesce(new.decided_at, now()), verified_until = new.expires_at where id = v_org;
  elsif new.status in ('revoked', 'expired') then
    -- Closing an old request must not touch a badge that a newer one holds.
    if not exists (select 1 from public.verification_requests where subject_type = 'organisation' and subject_id = new.subject_id
      and id <> new.id and status = 'verified') then
      update public.organisations set verification_status = new.status, verified_at = null, verified_until = case when new.status = 'expired' then verified_until end where id = v_org;
    end if;
  elsif o.verification_status <> 'verified' then
    update public.organisations set verification_status = case new.status when 'withdrawn' then 'unverified' else new.status end where id = v_org;
  end if;
  if new.status in ('verified', 'clarification', 'rejected', 'revoked') then
    -- decide_verification already tells the requester.
    perform private.notify(m.user_id, 'organisations',
      o.name || case new.status when 'verified' then ' is now verified' when 'clarification' then ': the reviewer needs more information'
        when 'rejected' then ': verification wasn''t approved' else ': verification was revoked' end,
      new.decision_reason, '/workspace/organisations/' || o.slug || '/settings/verification')
    from public.organisation_members m
    where m.org_id = v_org and m.status = 'active' and m.role in ('owner', 'admin') and m.user_id <> new.requester_id;
  end if;
  return new;
end $$;
revoke all on function private.on_org_verification() from public, anon, authenticated;
create trigger organisation_verification_decided after update of status on public.verification_requests
  for each row when (new.subject_type = 'organisation' and new.status is distinct from old.status)
  execute function private.on_org_verification();

-- ---------------------------------------------------------------------------
-- Staff
-- ---------------------------------------------------------------------------
create function private.check_assignable(p_actor_role text, p_role text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_role is null or p_role not in ('admin', 'recruiter', 'organiser', 'coach', 'staff') then
    raise exception 'Choose a role from the list' using errcode = 'P0001';
  end if;
  if p_role = 'admin' and p_actor_role <> 'owner' then
    raise exception 'Only the owner can make someone an admin' using errcode = '42501';
  end if;
end $$;
revoke all on function private.check_assignable(text, text) from public, anon, authenticated;

create function public.invite_organisation_member(p_org uuid, p_sportfo_id text, p_role text, p_title text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_actor text := private.org_manager_role(p_org); v_target uuid; v_status text; o public.organisations;
begin
  perform private.check_assignable(v_actor, p_role);
  select * into o from public.organisations where id = p_org;
  select user_id into v_target from public.sportfo_users where upper(sportfo_id) = upper(trim(p_sportfo_id));
  if v_target is null then raise exception 'No member has that SportFo ID. Check it with them and try again.' using errcode = 'P0001'; end if;
  if private.is_minor(v_target) then raise exception 'Staff roles are for adults. Add younger athletes to a team instead.' using errcode = 'P0001'; end if;
  if (select count(*) from public.organisation_members where org_id = p_org and status = 'invited') >= 50 then
    raise exception 'There are already 50 open invitations. Cancel some before inviting more people.' using errcode = 'P0001';
  end if;
  select status into v_status from public.organisation_members where org_id = p_org and user_id = v_target;
  if v_status = 'active' then raise exception 'This person is already a member' using errcode = 'P0001'; end if;
  if v_status = 'invited' then raise exception 'This person already has an invitation' using errcode = 'P0001'; end if;
  insert into public.organisation_members (org_id, user_id, role, status, title, invited_by)
  values (p_org, v_target, p_role, 'invited', nullif(trim(p_title), ''), auth.uid())
  on conflict (org_id, user_id) do update set role = excluded.role, status = 'invited', title = excluded.title, invited_by = excluded.invited_by;
  perform private.log_audit('member.invited', 'organisation_member', v_target::text, p_org, null, jsonb_build_object('role', p_role));
  perform private.notify(v_target, 'organisations', o.name || ' invited you to join', 'Open the invitation to accept or decline.', '/workspace/organisations');
end $$;

create function public.respond_organisation_invitation(p_org uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.organisation_members; o public.organisations;
begin
  select * into m from public.organisation_members where org_id = p_org and user_id = auth.uid() and status = 'invited' for update;
  if not found then raise exception 'This invitation is no longer open' using errcode = 'P0002'; end if;
  select * into o from public.organisations where id = p_org;
  if p_accept then
    if o.status <> 'active' then raise exception 'This organisation isn''t active right now' using errcode = 'P0001'; end if;
    update public.organisation_members set status = 'active' where org_id = p_org and user_id = auth.uid();
    perform private.grant_contact(auth.uid(), m.invited_by, 'organisation', p_org, o.name);
  else
    delete from public.organisation_members where org_id = p_org and user_id = auth.uid();
  end if;
  perform private.log_audit(case when p_accept then 'member.joined' else 'member.declined' end, 'organisation_member', auth.uid()::text, p_org, null, jsonb_build_object('role', m.role));
  perform private.notify(m.invited_by, 'organisations', case when p_accept then 'Invitation accepted: ' else 'Invitation declined: ' end || o.name,
    null, '/workspace/organisations/' || o.slug || '/members');
end $$;

create function public.change_organisation_member(p_org uuid, p_user uuid, p_role text, p_title text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_actor text := private.org_manager_role(p_org); m public.organisation_members; v_name text; v_slug text;
begin
  select * into m from public.organisation_members where org_id = p_org and user_id = p_user and status in ('active', 'invited') for update;
  if not found then raise exception 'This person isn''t a member' using errcode = 'P0002'; end if;
  if m.role = 'owner' then raise exception 'The owner''s role changes only when they transfer ownership' using errcode = '42501'; end if;
  if m.role = 'admin' and v_actor <> 'owner' then raise exception 'Only the owner can change an admin' using errcode = '42501'; end if;
  perform private.check_assignable(v_actor, p_role);
  update public.organisation_members set role = p_role, title = nullif(trim(p_title), '') where org_id = p_org and user_id = p_user;
  if p_role = m.role then return; end if;
  if p_role not in ('coach', 'admin') then
    delete from public.organisation_team_coaches c using public.organisation_teams t where t.id = c.team_id and t.org_id = p_org and c.user_id = p_user;
  end if;
  perform private.log_audit('member.role_changed', 'organisation_member', p_user::text, p_org, null, jsonb_build_object('from', m.role, 'to', p_role));
  select name, slug into v_name, v_slug from public.organisations where id = p_org;
  perform private.notify(p_user, 'organisations', 'Your role at ' || v_name || ' changed', null,
    case when m.status = 'active' then '/workspace/organisations/' || v_slug else '/workspace/organisations' end);
end $$;

-- Removes a member, cancels an invitation, or lets someone leave.
create function public.remove_organisation_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_actor text; m public.organisation_members; v_name text; v_self boolean := p_user = auth.uid();
begin
  if v_self then
    perform 1 from public.organisations where id = p_org for update;
  else
    v_actor := private.org_manager_role(p_org);
  end if;
  select * into m from public.organisation_members where org_id = p_org and user_id = p_user and status in ('active', 'invited') for update;
  if not found then raise exception 'This person isn''t a member' using errcode = 'P0002'; end if;
  if m.role = 'owner' then
    raise exception '%', case when v_self then 'Transfer ownership to someone else before you leave' else 'The owner can''t be removed' end using errcode = 'P0001';
  end if;
  if not v_self and m.role = 'admin' and v_actor <> 'owner' then raise exception 'Only the owner can remove an admin' using errcode = '42501'; end if;
  if m.status = 'invited' then
    delete from public.organisation_members where org_id = p_org and user_id = p_user;
  else
    update public.organisation_members set status = 'revoked' where org_id = p_org and user_id = p_user;
  end if;
  update public.contact_grants g set revoked_at = now() where g.context_type = 'organisation' and p_user in (g.user_low, g.user_high) and g.revoked_at is null
    and (g.context_id = p_org or exists (select 1 from public.organisation_team_coaches c join public.organisation_teams t on t.id = c.team_id
      where t.id = g.context_id and t.org_id = p_org and c.user_id = p_user));
  delete from public.organisation_team_coaches c using public.organisation_teams t where t.id = c.team_id and t.org_id = p_org and c.user_id = p_user;
  perform private.log_audit(case when m.status = 'invited' then 'member.invitation_cancelled' when v_self then 'member.left' else 'member.removed' end,
    'organisation_member', p_user::text, p_org, null, jsonb_build_object('role', m.role));
  select name into v_name from public.organisations where id = p_org;
  if v_self then
    perform private.notify_org(p_org, array['owner', 'admin'], 'organisations', 'Someone left ' || v_name);
  elsif m.status = 'active' then
    perform private.notify(p_user, 'organisations', 'You no longer have access to ' || v_name, null, '/workspace/organisations');
  end if;
end $$;

create function public.transfer_organisation_ownership(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text; v_slug text;
begin
  if private.org_manager_role(p_org) <> 'owner' then raise exception 'Only the owner can transfer ownership' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'You already own this organisation' using errcode = 'P0001'; end if;
  if private.is_minor(p_user) then raise exception 'The owner needs to be 18 or older' using errcode = 'P0001'; end if;
  update public.organisation_members set role = 'owner' where org_id = p_org and user_id = p_user and status = 'active';
  if not found then raise exception 'Choose someone who is already an active member' using errcode = 'P0001'; end if;
  update public.organisation_members set role = 'admin' where org_id = p_org and user_id = auth.uid();
  perform private.log_audit('member.ownership_transferred', 'organisation_member', p_user::text, p_org);
  select name, slug into v_name, v_slug from public.organisations where id = p_org;
  perform private.notify(p_user, 'organisations', 'You''re now the owner of ' || v_name, null, '/workspace/organisations/' || v_slug);
end $$;

-- An invited person can't read a private organisation yet, so the
-- invitation carries just enough to decide on.
create function public.get_my_organisation_invitations() returns table (org_id uuid, name text, kind text, city text, state text,
  is_verified boolean, role text, title text, invited_by uuid, invited_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, o.kind, o.city, o.state, private.is_org_verified(o.id), m.role, m.title, m.invited_by, m.updated_at
  from public.organisation_members m join public.organisations o on o.id = m.org_id
  where m.user_id = (select auth.uid()) and m.status = 'invited' and o.status = 'active' order by m.updated_at desc;
$$;

-- ---------------------------------------------------------------------------
-- Teams and rosters
-- ---------------------------------------------------------------------------
create function public.save_organisation_team(p_org uuid, p_team uuid, p_name text, p_sport text, p_age_group text default null,
  p_description text default null, p_is_public boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_team;
begin
  perform private.org_manager_role(p_org);
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 120 then raise exception 'Enter a team name' using errcode = 'P0001'; end if;
  if coalesce(trim(p_sport), '') = '' then raise exception 'Choose a sport' using errcode = 'P0001'; end if;
  if p_team is null then
    insert into public.organisation_teams (org_id, name, sport, age_group, description, is_public, created_by)
    values (p_org, trim(p_name), trim(p_sport), nullif(trim(p_age_group), ''), nullif(trim(p_description), ''), coalesce(p_is_public, false), auth.uid())
    returning id into v_id;
  else
    update public.organisation_teams set name = trim(p_name), sport = trim(p_sport), age_group = nullif(trim(p_age_group), ''),
      description = nullif(trim(p_description), ''), is_public = coalesce(p_is_public, false)
    where id = p_team and org_id = p_org;
    if not found then raise exception 'Team not found' using errcode = 'P0002'; end if;
  end if;
  perform private.log_audit(case when p_team is null then 'team.created' else 'team.updated' end, 'organisation_team', v_id::text, p_org, null, jsonb_build_object('name', trim(p_name)));
  return v_id;
end $$;

create function public.set_organisation_team_archived(p_team uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.organisation_teams;
begin
  select * into t from public.organisation_teams where id = p_team;
  if not found then raise exception 'Team not found' using errcode = 'P0002'; end if;
  perform private.org_manager_role(t.org_id);
  update public.organisation_teams set status = case when p_archived then 'archived' else 'active' end where id = p_team;
  perform private.log_audit(case when p_archived then 'team.archived' else 'team.restored' end, 'organisation_team', p_team::text, t.org_id, null, jsonb_build_object('name', t.name));
end $$;

create function public.set_team_coach(p_team uuid, p_user uuid, p_assigned boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.organisation_teams;
begin
  select * into t from public.organisation_teams where id = p_team;
  if not found then raise exception 'Team not found' using errcode = 'P0002'; end if;
  perform private.org_manager_role(t.org_id);
  if p_assigned then
    if not exists (select 1 from public.organisation_members where org_id = t.org_id and user_id = p_user and status = 'active' and role in ('owner', 'admin', 'coach')) then
      raise exception 'Choose an active member with the coach, admin or owner role' using errcode = 'P0001';
    end if;
    insert into public.organisation_team_coaches (team_id, user_id, assigned_by) values (p_team, p_user, auth.uid()) on conflict do nothing;
    if not found then return; end if;
    perform private.grant_contact(a.user_id, p_user, 'organisation', p_team, t.name) from public.organisation_team_athletes a
      where a.team_id = p_team and a.status in ('active', 'inactive');
    perform private.notify(p_user, 'organisations', 'You''re now coaching ' || t.name, null, '/workspace/organisations');
  else
    delete from public.organisation_team_coaches where team_id = p_team and user_id = p_user;
    if not found then return; end if;
    update public.contact_grants set revoked_at = now() where context_type = 'organisation' and context_id = p_team and p_user in (user_low, user_high) and revoked_at is null;
  end if;
  perform private.log_audit(case when p_assigned then 'team.coach_assigned' else 'team.coach_removed' end, 'organisation_member', p_user::text, t.org_id, null, jsonb_build_object('team', t.name));
end $$;

create function public.invite_team_athlete(p_team uuid, p_sportfo_id text, p_position text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare t public.organisation_teams; o public.organisations; v_target uuid; v_status text; v_needs_consent boolean;
begin
  if not private.can_manage_team(p_team) then raise exception 'Only this team''s coaches and the organisation''s admins can add athletes' using errcode = '42501'; end if;
  select * into t from public.organisation_teams where id = p_team for update;
  select * into o from public.organisations where id = t.org_id;
  if t.status <> 'active' or o.status <> 'active' then raise exception 'This team is archived or its organisation is suspended' using errcode = 'P0001'; end if;
  -- Rosters can hold children's details, so an unchecked organisation can't build one.
  if not private.is_org_verified(t.org_id) then raise exception 'Verify your organisation before you add athletes' using errcode = 'P0001'; end if;
  select u.user_id into v_target from public.sportfo_users u join public.athlete_profiles a on a.user_id = u.user_id
  where upper(u.sportfo_id) = upper(trim(p_sportfo_id));
  if v_target is null then raise exception 'No athlete has that SportFo ID. Check it with them and try again.' using errcode = 'P0001'; end if;
  if (select count(*) from public.organisation_team_athletes where team_id = p_team and status = 'invited') >= 100 then
    raise exception 'There are already 100 open invitations for this team' using errcode = 'P0001';
  end if;
  select status into v_status from public.organisation_team_athletes where team_id = p_team and user_id = v_target;
  if v_status = 'invited' then raise exception 'This athlete already has an invitation' using errcode = 'P0001'; end if;
  if v_status in ('active', 'inactive') then raise exception 'This athlete is already on the team' using errcode = 'P0001'; end if;
  insert into public.organisation_team_athletes (team_id, user_id, position, invited_by) values (p_team, v_target, nullif(trim(p_position), ''), auth.uid())
  on conflict (team_id, user_id) do update set status = 'invited', position = excluded.position, invited_by = excluded.invited_by, joined_at = null;
  v_needs_consent := not private.has_consent(v_target, 'institution_sharing');
  perform private.log_audit('team.athlete_invited', 'organisation_member', v_target::text, t.org_id, null, jsonb_build_object('team', t.name));
  perform private.notify(v_target, 'organisations', o.name || ' invited you to ' || t.name,
    case when v_needs_consent then 'A parent or guardian needs to allow sharing with institutions before you can accept.' else 'Open the invitation to accept or decline.' end,
    '/workspace/organisations');
  if v_needs_consent then
    perform private.notify(g.guardian_user_id, 'guardian', o.name || ' invited your child to ' || t.name,
      'To let them join, allow sharing with institutions.', '/workspace/guardian')
    from public.guardian_links g where g.child_user_id = v_target and g.status = 'verified';
  end if;
  return v_needs_consent;
end $$;

create function public.respond_team_invitation(p_team uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.organisation_team_athletes; t public.organisation_teams; o public.organisations;
begin
  select * into a from public.organisation_team_athletes where team_id = p_team and user_id = auth.uid() and status = 'invited' for update;
  if not found then raise exception 'This invitation is no longer open' using errcode = 'P0002'; end if;
  select * into t from public.organisation_teams where id = p_team;
  select * into o from public.organisations where id = t.org_id;
  if p_accept then
    if t.status <> 'active' or o.status <> 'active' then raise exception 'This team isn''t active right now' using errcode = 'P0001'; end if;
    if not private.has_consent(auth.uid(), 'institution_sharing') then
      raise exception 'A parent or guardian needs to allow sharing with institutions before you can join' using errcode = 'P0001';
    end if;
    update public.organisation_team_athletes set status = 'active', joined_at = now() where team_id = p_team and user_id = auth.uid();
    perform private.grant_contact(auth.uid(), c.user_id, 'organisation', p_team, t.name) from public.organisation_team_coaches c where c.team_id = p_team;
  else
    delete from public.organisation_team_athletes where team_id = p_team and user_id = auth.uid();
  end if;
  perform private.log_audit(case when p_accept then 'team.athlete_joined' else 'team.athlete_declined' end, 'organisation_member', auth.uid()::text, t.org_id, null, jsonb_build_object('team', t.name));
  perform private.notify(a.invited_by, 'organisations', case when p_accept then 'New team member: ' else 'Invitation declined: ' end || t.name,
    null, '/workspace/organisations/' || o.slug || '/teams/' || p_team::text);
end $$;

-- p_status 'left' ends the membership. Athletes can only do that for
-- themselves; a team manager can also pause and resume.
create function public.set_team_athlete(p_team uuid, p_user uuid, p_status text, p_position text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.organisation_team_athletes; t public.organisation_teams; v_manager boolean := private.can_manage_team(p_team); v_slug text; v_org_name text;
begin
  if not v_manager and not (p_user = auth.uid() and p_status = 'left') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into t from public.organisation_teams where id = p_team;
  select slug, name into v_slug, v_org_name from public.organisations where id = t.org_id;
  select * into a from public.organisation_team_athletes where team_id = p_team and user_id = p_user and status <> 'left' for update;
  if not found then raise exception 'This athlete isn''t on the team' using errcode = 'P0002'; end if;
  if p_status = 'left' and a.status = 'invited' then
    delete from public.organisation_team_athletes where team_id = p_team and user_id = p_user;
  elsif p_status = 'left' then
    update public.organisation_team_athletes set status = 'left' where team_id = p_team and user_id = p_user;
    update public.contact_grants set revoked_at = now() where context_type = 'organisation' and context_id = p_team and p_user in (user_low, user_high) and revoked_at is null;
  elsif p_status in ('active', 'inactive') and a.status in ('active', 'inactive') then
    update public.organisation_team_athletes set status = p_status, position = nullif(trim(p_position), '') where team_id = p_team and user_id = p_user;
    if p_status = a.status then return; end if;
  else
    raise exception 'The athlete needs to accept the invitation first' using errcode = 'P0001';
  end if;
  perform private.log_audit('team.athlete_' || case when a.status = 'invited' then 'invitation_cancelled' else p_status end, 'organisation_member', p_user::text, t.org_id, null, jsonb_build_object('team', t.name));
  if p_user = auth.uid() then
    perform private.notify(c.user_id, 'organisations', 'An athlete left ' || t.name, null, '/workspace/organisations/' || v_slug || '/teams/' || p_team::text)
    from public.organisation_team_coaches c where c.team_id = p_team;
  elsif a.status <> 'invited' then
    perform private.notify(p_user, 'organisations', 'Your place on ' || t.name || ' changed',
      case p_status when 'left' then 'You''re no longer on this team at ' || v_org_name || '.' when 'inactive' then 'You''re marked as inactive for now.' else 'You''re marked as active again.' end,
      '/workspace/organisations');
  end if;
end $$;

-- Names appear once the athlete has accepted; for a minor, only while a
-- guardian's consent to share with institutions is in force.
create function public.get_team_roster(p_team uuid) returns table (user_id uuid, display_name text, sportfo_id text, photo_path text,
  status text, position_role text, joined_at timestamptz, is_junior boolean, needs_consent boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not (private.can_manage_team(p_team) or private.has_org_role(private.team_org(p_team), array['staff'])) then
    raise exception 'Not permitted' using errcode = '42501';
  end if;
  return query
  select a.user_id, case when q.visible then p.full_name end, case when q.visible or a.status = 'invited' then u.sportfo_id end,
    case when q.visible then p.profile_photo_path end, a.status, a.position, a.joined_at, q.junior, q.junior and not q.consent
  from public.organisation_team_athletes a
  join public.sportfo_users u on u.user_id = a.user_id
  left join public.athlete_profiles p on p.user_id = a.user_id
  cross join lateral (select private.is_minor(a.user_id) as junior, private.has_consent(a.user_id, 'institution_sharing') as consent) c
  cross join lateral (select c.junior, c.consent, a.status in ('active', 'inactive') and c.consent as visible) q
  where a.team_id = p_team and a.status <> 'left'
  order by a.status, p.full_name;
end $$;

create function public.get_organisation_team_counts(p_org uuid) returns table (team_id uuid, coaches int, athletes int, invited int)
language sql stable security definer set search_path = '' as $$
  select t.id,
    (select count(*)::int from public.organisation_team_coaches c where c.team_id = t.id),
    (select count(*)::int from public.organisation_team_athletes a where a.team_id = t.id and a.status in ('active', 'inactive')),
    (select count(*)::int from public.organisation_team_athletes a where a.team_id = t.id and a.status = 'invited')
  from public.organisation_teams t where t.org_id = p_org and private.has_org_role(p_org);
$$;

create function public.get_my_teams() returns table (team_id uuid, team_name text, sport text, age_group text, org_name text, org_slug text,
  org_is_public boolean, org_is_verified boolean, status text, needs_consent boolean, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.sport, t.age_group, o.name, o.slug, o.is_public, private.is_org_verified(o.id), a.status,
    not private.has_consent(a.user_id, 'institution_sharing'), a.joined_at
  from public.organisation_team_athletes a join public.organisation_teams t on t.id = a.team_id join public.organisations o on o.id = t.org_id
  where a.user_id = (select auth.uid()) and a.status <> 'left' and t.status = 'active' and o.status = 'active'
  order by a.status = 'invited' desc, t.name;
$$;

-- ---------------------------------------------------------------------------
-- People directory
-- ---------------------------------------------------------------------------
create function public.save_member_listing(p_registration_type text, p_headline text, p_about text default null, p_sports text[] default '{}',
  p_city text default null, p_state text default null, p_listed boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.require_adult(); v_name text;
begin
  select coalesce(display_name, 'SportFo member') into v_name from public.registrations
  where user_id = v_user and registration_type = p_registration_type and registration_type <> 'athlete' and status in ('submitted', 'verified');
  if not found then raise exception 'Finish registering for this role before you list yourself' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(p_headline, ''))) not between 3 and 140 then raise exception 'Write a short headline, up to 140 characters' using errcode = 'P0001'; end if;
  insert into public.member_listings (user_id, slug, registration_type, headline, about, sports, city, state, is_listed)
  values (v_user, private.unique_slug('public.member_listings', v_name), p_registration_type, trim(p_headline), nullif(trim(p_about), ''),
    (private.clean_sports(p_sports))[1:10], nullif(trim(p_city), ''), nullif(trim(p_state), ''), coalesce(p_listed, false))
  on conflict (user_id) do update set registration_type = excluded.registration_type, headline = excluded.headline, about = excluded.about,
    sports = excluded.sports, city = excluded.city, state = excluded.state, is_listed = excluded.is_listed;
  perform private.log_audit(case when p_listed then 'listing.published' else 'listing.hidden' end, 'member_listing', v_user::text);
end $$;

-- Moderators take a listing down (with a reason) or restore it (null).
create function public.moderate_member_listing(p_slug text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_reason text := nullif(trim(p_reason), '');
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  update public.member_listings set hidden_reason = v_reason where slug = p_slug returning user_id into v_user;
  if v_user is null then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  perform private.log_audit(case when v_reason is null then 'listing.restored' else 'listing.taken_down' end, 'member_listing', v_user::text, null, v_reason);
  perform private.notify(v_user, 'account', case when v_reason is null then 'Your directory listing is back' else 'Your directory listing was taken down' end, v_reason, '/workspace/profile');
end $$;

create function private.public_people() returns table (user_id uuid, slug text, kind text, display_name text, headline text, about text, sports text[],
  city text, state text, photo_path text)
language sql stable security definer set search_path = '' as $$
  select a.user_id, a.public_slug, 'athlete'::text, a.full_name, null::text, null::text,
    coalesce((select array_agg(s.primary_sport) from public.athlete_sports s where s.athlete_profile_id = a.id and s.primary_sport is not null), '{}'),
    a.city, a.state, a.profile_photo_path
  from public.athlete_profiles a
  where a.is_public and a.profile_status = 'submitted' and a.public_slug is not null
    -- Under-18s never appear here, and nor does anyone whose age is unknown.
    and a.date_of_birth <= (current_date - interval '18 years')::date
  union all
  select l.user_id, l.slug, l.registration_type, coalesce(r.display_name, 'SportFo member'), l.headline, l.about, l.sports, l.city, l.state,
    coalesce(c.profile_photo_path, e.profile_photo_path)
  from public.member_listings l
  join public.registrations r on r.user_id = l.user_id and r.registration_type = l.registration_type and r.status in ('submitted', 'verified')
  left join public.academy_coach_profiles c on c.user_id = l.user_id
  left join public.performance_expert_profiles e on e.user_id = l.user_id
  where l.is_listed and l.hidden_reason is null and not private.is_minor(l.user_id);
$$;
revoke all on function private.public_people() from public, anon, authenticated;

create function public.search_public_people(p_query text default null, p_kind text default null, p_sport text default null, p_state text default null,
  p_page int default 1, p_page_size int default 20) returns table (slug text, kind text, display_name text, headline text, sports text[], city text, state text, photo_path text, total_count bigint)
language sql stable security definer set search_path = '' as $$
  select p.slug, p.kind, p.display_name, p.headline, p.sports, p.city, p.state, p.photo_path, count(*) over ()
  from private.public_people() p
  where (nullif(trim(p_query), '') is null or strpos(lower(coalesce(p.display_name, '') || ' ' || coalesce(p.headline, '')), lower(trim(p_query))) > 0)
    and (p_kind is null or p.kind = p_kind)
    and (p_sport is null or p_sport = any (p.sports))
    and (p_state is null or p.state = p_state)
  order by p.display_name nulls last, p.slug
  limit least(greatest(coalesce(p_page_size, 20), 1), 50)
  offset (greatest(coalesce(p_page, 1), 1) - 1)::bigint * least(greatest(coalesce(p_page_size, 20), 1), 50);
$$;

create function public.get_public_member(p_slug text) returns table (user_id uuid, slug text, kind text, display_name text, headline text, about text, sports text[],
  city text, state text, photo_path text, organisations jsonb)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.slug, p.kind, p.display_name, p.headline, p.about, p.sports, p.city, p.state, p.photo_path,
    coalesce((select jsonb_agg(jsonb_build_object('slug', o.slug, 'name', o.name, 'title', m.title, 'role', m.role) order by o.name)
      from public.organisation_members m join public.organisations o on o.id = m.org_id
      where m.user_id = p.user_id and m.status = 'active' and o.is_public and o.status = 'active'), '[]'::jsonb)
  from private.public_people() p where p.slug = p_slug and p.kind <> 'athlete';
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
    'create_organisation', 'update_organisation', 'update_organisation_private', 'set_organisation_logo', 'submit_organisation_verification',
    'invite_organisation_member', 'respond_organisation_invitation', 'change_organisation_member', 'remove_organisation_member',
    'transfer_organisation_ownership', 'get_my_organisation_invitations', 'save_organisation_team', 'set_organisation_team_archived',
    'set_team_coach', 'invite_team_athlete', 'respond_team_invitation', 'set_team_athlete', 'get_team_roster', 'get_organisation_team_counts',
    'get_my_teams', 'save_member_listing', 'moderate_member_listing', 'search_public_people', 'get_public_member')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
grant execute on function public.search_public_people(text, text, text, text, int, int), public.get_public_member(text) to anon;
