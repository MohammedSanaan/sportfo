-- Member profile module: sporting record, goals, support needs, training
-- preferences, document vault rules, account settings and account requests.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.sporting_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('milestone', 'membership', 'selection', 'competition', 'injury')),
  title text not null check (char_length(trim(title)) between 2 and 160),
  organisation text check (char_length(organisation) <= 160),
  sport text check (char_length(sport) <= 80),
  level text check (level in ('school', 'club', 'taluk', 'district', 'division', 'state', 'national', 'international')),
  result text check (char_length(result) <= 160),
  location text check (char_length(location) <= 160),
  started_on date not null check (started_on >= date '1930-01-01'),
  ended_on date,
  details text check (char_length(details) <= 2000),
  visibility text not null default 'private' check (visibility in ('private', 'profile')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'submitted', 'under_review', 'clarification', 'verified', 'rejected', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_on is null or ended_on >= started_on),
  constraint injuries_stay_private check (kind <> 'injury' or visibility = 'private')
);
create index sporting_records_user_idx on public.sporting_records (user_id, started_on desc);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 160),
  category text not null default 'performance' check (category in ('performance', 'competition', 'fitness', 'skill', 'education', 'career', 'other')),
  details text check (char_length(details) <= 2000),
  target_date date,
  progress smallint not null default 0 check (progress between 0 and 100),
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'closed')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index goals_user_idx on public.goals (user_id, status, target_date);

create table public.support_needs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in ('fees', 'travel', 'equipment', 'coaching', 'nutrition', 'medical', 'education', 'facilities', 'other')),
  title text not null check (char_length(trim(title)) between 2 and 160),
  details text check (char_length(details) <= 2000),
  amount_inr integer check (amount_inr between 1 and 100000000),
  visibility text not null default 'private' check (visibility in ('private', 'sponsors')),
  status text not null default 'open' check (status in ('open', 'met', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_needs_user_idx on public.support_needs (user_id, status);
create index support_needs_sponsors_idx on public.support_needs (category, created_at desc) where visibility = 'sponsors' and status = 'open';

create table public.training_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  days text[] not null default '{}' check (days <@ array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
  time_of_day text check (time_of_day in ('early_morning', 'morning', 'afternoon', 'evening', 'flexible')),
  format text check (format in ('in_person', 'online', 'either')),
  max_travel_km smallint check (max_travel_km between 0 and 1000),
  equipment_owned text check (char_length(equipment_owned) <= 1000),
  requirements text check (char_length(requirements) <= 1000),
  updated_at timestamptz not null default now()
);

create table public.member_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  default_context text check (default_context ~ '^(role:[a-z_]{2,40}|org:[0-9a-f-]{36}|guardian)$'),
  updated_at timestamptz not null default now()
);

-- user_id becomes null once the account is gone, so staff can still show
-- that a deletion request was carried out.
create table public.account_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('data_export', 'deletion', 'duplicate_account', 'correction')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'completed', 'declined', 'cancelled')),
  details text check (char_length(details) <= 2000),
  resolution text check (char_length(resolution) <= 2000),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index account_requests_open_idx on public.account_requests (user_id, kind) where status in ('open', 'in_progress');
create index account_requests_queue_idx on public.account_requests (status, created_at);
create index account_requests_resolved_by_idx on public.account_requests (resolved_by);

do $$
declare t text;
begin
  foreach t in array array['sporting_records', 'goals', 'support_needs', 'training_preferences', 'member_settings', 'account_requests']
  loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- verification_status is deliberately absent: only a review can change it.
grant insert (user_id, kind, title, organisation, sport, level, result, location, started_on, ended_on, details, visibility),
  update (kind, title, organisation, sport, level, result, location, started_on, ended_on, details, visibility), delete
  on public.sporting_records to authenticated;
grant insert (user_id, title, category, details, target_date, progress, status),
  update (title, category, details, target_date, progress, status), delete on public.goals to authenticated;
grant insert (user_id, category, title, details, amount_inr, visibility, status),
  update (category, title, details, amount_inr, visibility, status), delete on public.support_needs to authenticated;
grant insert, update, delete on public.training_preferences to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
-- Staff who run a verified funding organisation. Nobody else ever reads
-- another member's support needs.
create function private.is_verified_funder() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organisation_members m join public.organisations o on o.id = m.org_id
    where m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner', 'admin')
      and o.kind in ('sponsor', 'company', 'ngo', 'federation', 'government') and private.is_org_verified(o.id));
$$;
revoke all on function private.is_verified_funder() from public;
grant execute on function private.is_verified_funder() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['sporting_records', 'goals', 'support_needs', 'training_preferences']
  loop
    execute format('create policy "add own" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format('create policy "edit own" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy "delete own" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end $$;
create policy "own or child records" on public.sporting_records for select to authenticated
  using (user_id = (select auth.uid()) or private.is_guardian_of(user_id));
create policy "own or child goals" on public.goals for select to authenticated
  using (user_id = (select auth.uid()) or private.is_guardian_of(user_id));
create policy "own, child or shared with funders" on public.support_needs for select to authenticated
  using (user_id = (select auth.uid()) or private.is_guardian_of(user_id)
    or (visibility = 'sponsors' and status = 'open' and (select private.is_verified_funder()) and private.has_consent(user_id, 'profile_visibility')));
create policy "own or child preferences" on public.training_preferences for select to authenticated
  using (user_id = (select auth.uid()) or private.is_guardian_of(user_id));
create policy "own settings" on public.member_settings for select to authenticated using (user_id = (select auth.uid()));
create policy "own or support staff" on public.account_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_platform_role('support')));

-- ---------------------------------------------------------------------------
-- Minors: nothing about an under-18 becomes visible to others without a
-- guardian's consent, whichever path the write takes.
-- ---------------------------------------------------------------------------
create function private.guard_member_visibility() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.visibility <> 'private' and not private.has_consent(new.user_id, 'profile_visibility') then
    raise exception 'A parent or guardian needs to allow profile visibility before others can see this. You can still save it as private.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger sporting_records_visibility before insert or update of visibility on public.sporting_records
  for each row execute function private.guard_member_visibility();
create trigger support_needs_visibility before insert or update of visibility on public.support_needs
  for each row execute function private.guard_member_visibility();

create function private.guard_athlete_public_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_public and new.date_of_birth > (current_date - interval '18 years')::date
    and not exists (
      select 1 from public.guardian_consents c join public.guardian_links l on l.id = c.guardian_link_id
      where c.child_user_id = new.user_id and c.purpose = 'profile_visibility' and c.status = 'granted' and l.status = 'verified') then
    if tg_op = 'INSERT' or not old.is_public then
      raise exception 'A parent or guardian needs to allow profile visibility before this profile can be public.' using errcode = 'P0001';
    elsif new.date_of_birth is distinct from old.date_of_birth then
      -- A corrected date of birth turned a public profile into a junior's.
      new.is_public := false;
    end if;
  end if;
  return new;
end $$;
create trigger athlete_profiles_visibility_consent before insert or update of is_public, date_of_birth on public.athlete_profiles
  for each row execute function private.guard_athlete_public_profile();

-- Withdrawing consent (or losing the guardian link) hides everything again.
create function private.hide_after_consent_withdrawn() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_consent(new.child_user_id, 'profile_visibility') then
    update public.athlete_profiles set is_public = false where user_id = new.child_user_id and is_public;
    update public.sporting_records set visibility = 'private' where user_id = new.child_user_id and visibility <> 'private';
    update public.support_needs set visibility = 'private' where user_id = new.child_user_id and visibility <> 'private';
  end if;
  return null;
end $$;
create trigger guardian_consents_hide_profile after update of status on public.guardian_consents
  for each row when (new.purpose = 'profile_visibility' and new.status = 'withdrawn') execute function private.hide_after_consent_withdrawn();
create trigger guardian_links_hide_profile after update of status on public.guardian_links
  for each row when (old.status = 'verified' and new.status <> 'verified') execute function private.hide_after_consent_withdrawn();

-- ---------------------------------------------------------------------------
-- Verification of achievements and sporting records. A verification covers
-- the exact claim a reviewer saw, so editing or deleting the claim ends it.
-- ---------------------------------------------------------------------------
create function private.end_verification(p_subject_type text, p_subject_id uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  for v in select id, status from public.verification_requests
    where subject_type = p_subject_type and subject_id = p_subject_id::text
      and status in ('submitted', 'under_review', 'clarification', 'verified') for update
  loop
    update public.verification_requests set status = 'withdrawn', decision_reason = p_note where id = v.id;
    insert into public.verification_events (request_id, actor_id, from_status, to_status, note)
    values (v.id, (select u.id from auth.users u where u.id = auth.uid()), v.status, 'withdrawn', p_note);
    perform private.log_audit('verification.withdrawn', p_subject_type, p_subject_id::text, null, p_note);
  end loop;
end $$;

create function private.sporting_record_claim(r public.sporting_records) returns text
language sql immutable set search_path = '' as $$
  select concat_ws(chr(31), r.kind, r.title, coalesce(r.organisation, ''), coalesce(r.sport, ''), coalesce(r.level, ''), coalesce(r.result, ''),
    coalesce(r.location, ''), r.started_on::text, coalesce(r.ended_on::text, ''), coalesce(r.details, ''));
$$;
create function private.achievement_claim(a public.athlete_achievements) returns text
language sql immutable set search_path = '' as $$
  select concat_ws(chr(31), coalesce(a.title, ''), coalesce(a.achievement_type, ''), coalesce(a.achievement_type_other, ''), coalesce(a.certificate_level, ''),
    coalesce(a.issuing_organization, ''), coalesce(a.issuing_organization_other, ''), coalesce(a.achievement_date::text, ''),
    coalesce(a.description, ''), coalesce(a.medal_type, ''));
$$;

create function private.reset_claim_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'athlete_achievements' then
    if private.achievement_claim(new) is distinct from private.achievement_claim(old) then new.verification_status := 'pending'; end if;
  elsif private.sporting_record_claim(new) is distinct from private.sporting_record_claim(old) then
    new.verification_status := 'unverified';
  end if;
  return new;
end $$;
create trigger sporting_records_reset_claim before update on public.sporting_records
  for each row execute function private.reset_claim_status();
create trigger athlete_achievements_reset_claim before update on public.athlete_achievements
  for each row execute function private.reset_claim_status();

-- Runs after the row is written: ending a request updates the same row
-- through sync_claim_status, which a BEFORE trigger may not do.
create function private.end_changed_claim() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'athlete_achievements' then
    if tg_op = 'DELETE' then
      perform private.end_verification('achievement', old.id, 'The achievement was deleted by its owner.');
    elsif private.achievement_claim(new) is distinct from private.achievement_claim(old) then
      perform private.end_verification('achievement', new.id, 'The achievement was edited after it was sent for review.');
    end if;
  elsif tg_op = 'DELETE' then
    perform private.end_verification('sporting_record', old.id, 'The record was deleted by its owner.');
  elsif private.sporting_record_claim(new) is distinct from private.sporting_record_claim(old) then
    perform private.end_verification('sporting_record', new.id, 'The record was edited after it was sent for review.');
  end if;
  return null;
end $$;
create trigger sporting_records_end_claim after update or delete on public.sporting_records
  for each row execute function private.end_changed_claim();
create trigger athlete_achievements_end_claim after update or delete on public.athlete_achievements
  for each row execute function private.end_changed_claim();

-- The review decides; the record follows. Requires the requester to own
-- the record, so a request can never verify somebody else's claim.
create function private.sync_claim_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_status text;
begin
  if new.subject_type = 'achievement' then
    v_status := case when new.status in ('verified', 'rejected') then new.status else 'pending' end;
    update public.athlete_achievements a set verification_status = v_status
    from public.athlete_profiles p
    where a.id::text = new.subject_id and p.id = a.athlete_profile_id and p.user_id = new.requester_id
      and a.verification_status <> v_status;
  else
    v_status := case when new.status = 'withdrawn' then 'unverified' else new.status end;
    update public.sporting_records r set verification_status = v_status
    where r.id::text = new.subject_id and r.user_id = new.requester_id and r.verification_status <> v_status;
  end if;
  return null;
end $$;
create trigger verification_requests_sync_claim after insert or update of status on public.verification_requests
  for each row when (new.subject_type in ('achievement', 'sporting_record')) execute function private.sync_claim_status();

create function public.request_record_verification(p_subject_type text, p_subject_id uuid, p_document_ids uuid[], p_statement text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_title text; v_status text; v_kind text; v_paths text[];
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_subject_type = 'achievement' then
    select a.title, a.verification_status into v_title, v_status
    from public.athlete_achievements a join public.athlete_profiles p on p.id = a.athlete_profile_id
    where a.id = p_subject_id and p.user_id = auth.uid() for update of a;
  elsif p_subject_type = 'sporting_record' then
    select title, verification_status, kind into v_title, v_status, v_kind
    from public.sporting_records where id = p_subject_id and user_id = auth.uid() for update;
  else
    raise exception 'This item cannot be verified here' using errcode = 'P0001';
  end if;
  if not found then raise exception 'We could not find that record' using errcode = 'P0002'; end if;
  if v_kind = 'injury' then raise exception 'Injuries stay private and are not sent for review' using errcode = 'P0001'; end if;
  if v_status = 'verified' then raise exception 'This record is already verified' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(v_title, ''))) < 2 then raise exception 'Add a title before asking for verification' using errcode = 'P0001'; end if;
  if not private.has_consent(auth.uid(), 'platform_participation') then
    raise exception 'A parent or guardian needs to give consent before you can ask for verification' using errcode = 'P0001';
  end if;
  select array_agg(path order by created_at) into v_paths from public.member_documents
  where id = any (p_document_ids) and user_id = auth.uid();
  if coalesce(cardinality(v_paths), 0) = 0 then raise exception 'Choose at least one document that supports this claim' using errcode = 'P0001'; end if;
  if cardinality(v_paths) > 10 then raise exception 'Choose up to 10 documents' using errcode = 'P0001'; end if;
  return private.submit_verification(p_subject_type, p_subject_id::text, left(trim(v_title), 200), nullif(trim(p_statement), ''), v_paths);
end $$;

-- ---------------------------------------------------------------------------
-- Goals feed the calendar
-- ---------------------------------------------------------------------------
create function private.stamp_goal() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'completed' then
    new.progress := 100;
    new.completed_at := case when tg_op = 'UPDATE' and old.status = 'completed' then old.completed_at else now() end;
  else
    new.completed_at := null;
  end if;
  return new;
end $$;
create trigger goals_stamp before insert or update on public.goals for each row execute function private.stamp_goal();

create function private.sync_goal_calendar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op <> 'DELETE' and new.status = 'active' and new.target_date is not null then
    perform private.set_calendar_entry(new.user_id, 'goal', new.id, new.title,
      new.target_date::timestamp at time zone 'Asia/Kolkata', null, true, null, '/workspace/goals');
  else
    perform private.remove_calendar_entry(coalesce(new.user_id, old.user_id), 'goal', coalesce(new.id, old.id));
  end if;
  return null;
end $$;
create trigger goals_calendar after insert or update or delete on public.goals for each row execute function private.sync_goal_calendar();

-- ---------------------------------------------------------------------------
-- Document vault
-- ---------------------------------------------------------------------------
insert into public.app_settings (key, value, description, is_public) values
  ('vault_quota_mb', '200', 'Document storage each member can use, in megabytes.', true)
on conflict (key) do nothing;

create function private.is_document_under_review(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.verification_requests
      where p_path = any (evidence_paths) and status in ('submitted', 'under_review', 'clarification'))
    or exists (select 1 from public.guardian_links where evidence_path = p_path and status = 'pending');
$$;

create function private.guard_document_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_meta jsonb; v_used bigint; v_quota bigint;
begin
  -- Trust the stored file's own size and type over what the browser says.
  select metadata into v_meta from storage.objects where bucket_id = 'member-documents' and name = new.path;
  if v_meta ? 'size' then new.size_bytes := (v_meta ->> 'size')::bigint; end if;
  if v_meta ? 'mimetype' then new.mime_type := v_meta ->> 'mimetype'; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 42));
  select coalesce(sum(size_bytes), 0) into v_used from public.member_documents where user_id = new.user_id;
  select (value #>> '{}')::bigint * 1048576 into v_quota from public.app_settings where key = 'vault_quota_mb';
  if v_used + new.size_bytes > coalesce(v_quota, 209715200) then
    raise exception 'Your document storage is full. Delete a document you no longer need, then try again.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger member_documents_guard_insert before insert on public.member_documents
  for each row execute function private.guard_document_insert();

create function private.guard_document_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- When the whole account is being deleted, its documents go too.
  if private.is_document_under_review(old.path) and exists (select 1 from auth.users where id = old.user_id) then
    raise exception 'This document is evidence in a review that is still open. Withdraw the request or wait for the decision, then delete it.' using errcode = 'P0001';
  end if;
  return old;
end $$;
create trigger member_documents_guard_delete before delete on public.member_documents
  for each row execute function private.guard_document_delete();

-- Same rule for the file itself, which the Storage API can delete directly.
grant execute on function private.is_document_under_review(text) to authenticated;
create policy "keep evidence under review" on storage.objects as restrictive for delete to authenticated
  using (bucket_id <> 'member-documents' or not private.is_document_under_review(name));

create function public.share_document(p_document_id uuid, p_reason text, p_sportfo_id text default null, p_org_id uuid default null, p_expires_on date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_doc public.member_documents; v_user uuid; v_id uuid; v_reason text := trim(coalesce(p_reason, ''));
  v_expires timestamptz := (p_expires_on + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  select * into v_doc from public.member_documents where id = p_document_id and user_id = auth.uid() for update;
  if not found then raise exception 'We could not find that document' using errcode = 'P0002'; end if;
  if not private.has_consent(auth.uid(), 'applications') then
    raise exception 'A parent or guardian needs to give consent before you can share documents' using errcode = 'P0001';
  end if;
  if char_length(v_reason) not between 3 and 200 then raise exception 'Say why you are sharing this, in up to 200 characters' using errcode = 'P0001'; end if;
  if v_expires <= now() then raise exception 'Choose an end date in the future' using errcode = 'P0001'; end if;
  if num_nonnulls(nullif(trim(p_sportfo_id), ''), p_org_id) <> 1 then raise exception 'Choose one person or one organisation' using errcode = 'P0001'; end if;
  if (select count(*) from public.audit_events where actor_id = auth.uid() and action = 'document.shared' and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'You have shared a lot of documents in the last hour. Please try again later.' using errcode = 'P0001';
  end if;
  if p_org_id is not null then
    if not exists (select 1 from public.organisations where id = p_org_id and status = 'active' and (is_public or private.has_org_role(p_org_id))) then
      raise exception 'We could not find that organisation' using errcode = 'P0002';
    end if;
  else
    select user_id into v_user from public.sportfo_users where sportfo_id = upper(trim(p_sportfo_id));
    if v_user is null then raise exception 'No member has that SportFo ID. Check it and try again.' using errcode = 'P0001'; end if;
    if v_user = auth.uid() then raise exception 'That is your own SportFo ID' using errcode = 'P0001'; end if;
  end if;
  update public.document_shares set context = v_reason, expires_at = v_expires
  where document_id = p_document_id and revoked_at is null and (expires_at is null or expires_at > now())
    and grantee_user_id is not distinct from v_user and grantee_org_id is not distinct from p_org_id
  returning id into v_id;
  if v_id is null then
    insert into public.document_shares (document_id, grantee_user_id, grantee_org_id, context, expires_at)
    values (p_document_id, v_user, p_org_id, v_reason, v_expires) returning id into v_id;
    if v_user is not null then
      perform private.notify(v_user, 'account', 'A document was shared with you', v_reason, '/workspace/vault?tab=shared');
    else
      perform private.notify_org(p_org_id, array['owner', 'admin', 'recruiter', 'organiser'], 'organisations', 'A document was shared with your organisation', v_reason, '/workspace/vault?tab=shared');
    end if;
  end if;
  perform private.log_audit('document.shared', 'member_document', p_document_id::text, null, v_reason,
    jsonb_build_object('share_id', v_id, 'grantee_user_id', v_user, 'grantee_org_id', p_org_id, 'expires_at', v_expires));
  return v_id;
end $$;

create function public.revoke_document_share(p_share_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_document uuid;
begin
  update public.document_shares s set revoked_at = now() from public.member_documents d
  where s.id = p_share_id and d.id = s.document_id and d.user_id = auth.uid() and s.revoked_at is null
  returning s.document_id into v_document;
  if v_document is null then raise exception 'That access has already ended' using errcode = 'P0002'; end if;
  perform private.log_audit('document.share_revoked', 'member_document', v_document::text, null, null, jsonb_build_object('share_id', p_share_id));
end $$;

-- ---------------------------------------------------------------------------
-- Settings, privacy and account requests
-- ---------------------------------------------------------------------------
create function private.is_own_context(p_context text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_context = 'guardian' then exists (select 1 from public.guardian_links where guardian_user_id = (select auth.uid()) and status in ('pending', 'verified'))
    when p_context like 'role:%' then exists (select 1 from public.registrations
      where user_id = (select auth.uid()) and registration_type = substr(p_context, 6) and status in ('submitted', 'verified'))
    when p_context like 'org:%' then exists (select 1 from public.organisation_members m join public.organisations o on o.id = m.org_id
      where m.user_id = (select auth.uid()) and m.org_id::text = substr(p_context, 5) and m.status = 'active' and o.status = 'active')
    else false end;
$$;
revoke all on function private.is_own_context(text) from public;

create function public.set_default_context(p_context text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_context is not null and not private.is_own_context(p_context) then
    raise exception 'You no longer have that role' using errcode = '42501';
  end if;
  insert into public.member_settings (user_id, default_context) values (auth.uid(), p_context)
  on conflict (user_id) do update set default_context = excluded.default_context;
end $$;

-- Only ever returns a context the caller still holds, so a saved
-- preference can't outlive the access it points to.
create function public.get_default_context() returns text
language sql stable security definer set search_path = '' as $$
  select default_context from public.member_settings where user_id = (select auth.uid()) and private.is_own_context(default_context);
$$;

create function public.make_everything_private() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  update public.athlete_profiles set is_public = false where user_id = auth.uid() and is_public;
  update public.sporting_records set visibility = 'private' where user_id = auth.uid() and visibility <> 'private';
  update public.support_needs set visibility = 'private' where user_id = auth.uid() and visibility <> 'private';
  update public.document_shares s set revoked_at = now() from public.member_documents d
  where d.id = s.document_id and d.user_id = auth.uid() and s.revoked_at is null;
  perform private.log_audit('privacy.all_hidden', 'member', auth.uid()::text);
end $$;

create function public.get_my_sessions() returns table (id uuid, user_agent text, started_at timestamptz, last_active_at timestamptz, is_current boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.user_agent, s.created_at, coalesce(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at), s.id::text = (select auth.jwt()) ->> 'session_id'
  from auth.sessions s where s.user_id = (select auth.uid()) and (s.not_after is null or s.not_after > now())
  order by 5 desc nulls last, 4 desc limit 20;
$$;

create function public.create_account_request(p_kind text, p_details text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_details text := nullif(trim(p_details), '');
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_kind not in ('data_export', 'deletion', 'duplicate_account', 'correction') then raise exception 'Choose what you need' using errcode = 'P0001'; end if;
  if p_kind in ('duplicate_account', 'correction') and char_length(coalesce(v_details, '')) < 10 then
    raise exception 'Tell us a little more so we can help' using errcode = 'P0001';
  end if;
  if char_length(v_details) > 2000 then raise exception 'Keep the details under 2,000 characters' using errcode = 'P0001'; end if;
  if (select count(*) from public.account_requests where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have sent several requests today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.account_requests (user_id, kind, details) values (auth.uid(), p_kind, v_details) returning id into v_id;
  perform private.log_audit('account_request.created', 'account_request', v_id::text, null, null, jsonb_build_object('kind', p_kind));
  perform private.notify(s.user_id, 'account', 'New account request', null, '/admin/support')
  from (select user_id from public.platform_roles where role = 'support' and (expires_at is null or expires_at > now())
    union select user_id from public.sportfo_users where is_admin) s where s.user_id <> auth.uid();
  if p_kind = 'deletion' and private.is_minor(auth.uid()) then
    perform private.notify(guardian_user_id, 'guardian', 'Your child asked for their account to be deleted', null, '/workspace/guardian')
    from public.guardian_links where child_user_id = auth.uid() and status = 'verified';
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'You already have a request like this open' using errcode = 'P0001';
end $$;

create function public.cancel_account_request(p_request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.account_requests set status = 'cancelled', resolved_at = now()
  where id = p_request_id and user_id = auth.uid() and status = 'open';
  if not found then raise exception 'This request can no longer be cancelled' using errcode = 'P0001'; end if;
  perform private.log_audit('account_request.cancelled', 'account_request', p_request_id::text);
end $$;

create function public.resolve_account_request(p_request_id uuid, p_status text, p_resolution text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.account_requests; v_note text := nullif(trim(p_resolution), '');
begin
  if not private.has_platform_role('support') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into r from public.account_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if r.user_id = auth.uid() then raise exception 'You cannot resolve your own request' using errcode = '42501'; end if;
  if r.status not in ('open', 'in_progress') or p_status not in ('in_progress', 'completed', 'declined') or p_status = r.status then
    raise exception 'That change is not allowed from the current status' using errcode = 'P0001';
  end if;
  if p_status = 'declined' and v_note is null then raise exception 'A reason is required' using errcode = 'P0001'; end if;
  update public.account_requests set status = p_status, resolution = coalesce(v_note, resolution),
    resolved_by = case when p_status = 'in_progress' then null else auth.uid() end,
    resolved_at = case when p_status = 'in_progress' then null else now() end
  where id = p_request_id;
  perform private.log_audit('account_request.' || p_status, 'account_request', p_request_id::text, null, v_note, jsonb_build_object('kind', r.kind));
  perform private.notify(r.user_id, 'account', case p_status when 'in_progress' then 'We are working on your account request'
    when 'completed' then 'Your account request is complete' else 'Update on your account request' end, v_note, '/workspace/settings');
end $$;

-- SECURITY INVOKER on purpose: the file holds exactly what row level
-- security already lets this member read about themselves, and new modules'
-- tables are picked up without touching this function.
create function public.export_my_data() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare v_result jsonb := '{}'::jsonb; v_rows jsonb; t record;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  for t in
    select c.relname, string_agg(format('t.%I = auth.uid()', a.attname), ' or ' order by a.attnum) as own
    from pg_catalog.pg_class c join pg_catalog.pg_attribute a on a.attrelid = c.oid
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not a.attisdropped and a.atttypid = 'uuid'::regtype
      and a.attname in ('user_id', 'requester_id', 'guardian_user_id', 'child_user_id', 'reporter_id', 'author_id', 'sender_id', 'applicant_id')
      and has_table_privilege(c.oid, 'select')
    group by c.relname order by c.relname
  loop
    execute format('select jsonb_agg(to_jsonb(x)) from (select * from public.%I t where %s limit 5000) x', t.relname, t.own) into v_rows;
    if v_rows is not null then v_result := v_result || jsonb_build_object(t.relname, v_rows); end if;
  end loop;
  select jsonb_agg(to_jsonb(x)) into v_rows from public.athlete_sports x where public.owns_athlete_profile(x.athlete_profile_id);
  if v_rows is not null then v_result := v_result || jsonb_build_object('athlete_sports', v_rows); end if;
  select jsonb_agg(to_jsonb(x)) into v_rows from public.athlete_achievements x where public.owns_athlete_profile(x.athlete_profile_id);
  if v_rows is not null then v_result := v_result || jsonb_build_object('athlete_achievements', v_rows); end if;
  return v_result;
end $$;

-- Records a member chose to show, on a profile that is itself public.
create function public.get_public_sporting_records(p_slug text) returns table (
  id uuid, kind text, title text, organisation text, sport text, level text, result text, location text,
  started_on date, ended_on date, details text, is_verified boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.kind, r.title, r.organisation, r.sport, r.level, r.result, r.location, r.started_on, r.ended_on, r.details, r.verification_status = 'verified'
  from public.athlete_profiles p join public.sporting_records r on r.user_id = p.user_id
  where p.public_slug = p_slug and p.is_public and p.profile_status = 'submitted' and r.visibility = 'profile' and r.kind <> 'injury'
    and private.has_consent(p.user_id, 'profile_visibility')
  order by r.started_on desc limit 200;
$$;

revoke all on function private.guard_member_visibility(), private.guard_athlete_public_profile(), private.hide_after_consent_withdrawn(),
  private.end_verification(text, uuid, text), private.sporting_record_claim(public.sporting_records), private.achievement_claim(public.athlete_achievements),
  private.reset_claim_status(), private.end_changed_claim(), private.sync_claim_status(), private.stamp_goal(), private.sync_goal_calendar(),
  private.guard_document_insert(), private.guard_document_delete(), private.is_document_under_review(text) from public, anon;
revoke all on function public.request_record_verification(text, uuid, uuid[], text), public.share_document(uuid, text, text, uuid, date),
  public.revoke_document_share(uuid), public.set_default_context(text), public.get_default_context(), public.make_everything_private(),
  public.get_my_sessions(), public.create_account_request(text, text), public.cancel_account_request(uuid),
  public.resolve_account_request(uuid, text, text), public.export_my_data(), public.get_public_sporting_records(text) from public, anon;
grant execute on function public.request_record_verification(text, uuid, uuid[], text), public.share_document(uuid, text, text, uuid, date),
  public.revoke_document_share(uuid), public.set_default_context(text), public.get_default_context(), public.make_everything_private(),
  public.get_my_sessions(), public.create_account_request(text, text), public.cancel_account_request(uuid),
  public.resolve_account_request(uuid, text, text), public.export_my_data(), public.get_public_sporting_records(text) to authenticated;
grant execute on function public.get_public_sporting_records(text) to anon;
