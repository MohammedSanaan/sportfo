-- Opportunities, jobs and applications.
--
-- Both kinds of listing share one table (`postings.kind`) because they share
-- one lifecycle, one review path and one application workflow. Notable rules:
--   * A listing is open only while it is published, its deadline has not
--     passed (India time) and its organisation is still verified. That test
--     lives in private.is_posting_open and is applied by every write; there
--     is no nightly job to forget.
--   * An application stores a snapshot of exactly what the applicant ticked
--     (application_disclosures). Recruiters read that snapshot, never the
--     applicant's live profile, and lose it when the applicant withdraws.
--   * Internal details (author, review note, view count, recruiter notes)
--     sit in their own tables because a row policy cannot hide a column.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.postings (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('opportunity', 'job')),
  org_id uuid not null references public.organisations (id) on delete cascade,
  slug text not null unique,
  title text not null check (char_length(trim(title)) between 5 and 140),
  type text check (type in ('trial', 'scholarship', 'sponsorship', 'course', 'training', 'camp', 'selection')),
  sport text check (char_length(sport) <= 120),
  mode text not null default 'in_person' check (mode in ('in_person', 'hybrid', 'online')),
  venue text check (char_length(venue) <= 200),
  city text check (char_length(city) <= 120),
  state text check (char_length(state) <= 120),
  deadline date,
  starts_on date,
  ends_on date,
  openings int check (openings between 1 and 10000),
  min_age int check (min_age between 4 and 100),
  max_age int check (max_age between 4 and 100),
  gender text not null default 'any' check (gender in ('any', 'female', 'male')),
  description text check (char_length(description) <= 6000),
  requirements text check (char_length(requirements) <= 4000),
  support_details text check (char_length(support_details) <= 1000),
  fee_amount int not null default 0 check (fee_amount between 0 and 10000000),
  employment_type text check (employment_type in ('full_time', 'part_time', 'contract', 'internship', 'volunteer')),
  min_experience int check (min_experience between 0 and 40),
  salary_min int check (salary_min between 0 and 1000000000),
  salary_max int check (salary_max between 0 and 1000000000),
  salary_period text check (salary_period in ('month', 'year', 'day', 'session')),
  method text not null default 'in_app' check (method in ('in_app', 'external')),
  external_url text check (external_url ~* '^https?://' and char_length(external_url) <= 500),
  requested_documents text[] not null default '{}'
    check (requested_documents <@ array['identity', 'certificate', 'medical', 'education', 'sporting', 'media', 'resume', 'other']),
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'published', 'paused', 'closed', 'rejected', 'removed', 'archived')),
  published_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'job') = (type is null)),
  check (kind = 'opportunity' or (min_age is not null and min_age >= 14 and fee_amount = 0)),
  check (max_age is null or min_age is null or max_age >= min_age),
  check (salary_max is null or salary_min is null or salary_max >= salary_min),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index postings_org_idx on public.postings (org_id, kind, updated_at desc);
create index postings_live_idx on public.postings (kind, published_at desc) where status = 'published';

create table public.posting_internal (
  posting_id uuid primary key references public.postings (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  review_note text,
  view_count int not null default 0,
  notified_at timestamptz,
  notified_count int not null default 0
);
create index posting_internal_created_by_idx on public.posting_internal (created_by);

create table public.posting_saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  posting_id uuid not null references public.postings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, posting_id)
);
create index posting_saves_posting_idx on public.posting_saves (posting_id);

-- Matching alerts are off until a member turns them on. An empty sports
-- list means every sport; a null state means anywhere in India.
create table public.posting_alerts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  opportunities boolean not null default false,
  jobs boolean not null default false,
  sports text[] not null default '{}' check (cardinality(sports) <= 10),
  state text check (char_length(state) <= 120),
  updated_at timestamptz not null default now()
);
create index posting_alerts_sports_idx on public.posting_alerts using gin (sports);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  posting_id uuid not null references public.postings (id) on delete cascade,
  -- Copied from the posting so policies need no join (and cannot recurse).
  org_id uuid not null references public.organisations (id) on delete cascade,
  kind text not null check (kind in ('opportunity', 'job')),
  applicant_id uuid not null references auth.users (id) on delete cascade,
  is_junior boolean not null default false,
  status text not null default 'submitted'
    check (status in ('submitted', 'shortlisted', 'interview', 'accepted', 'rejected', 'withdrawn')),
  interview_at timestamptz,
  interview_location text check (char_length(interview_location) <= 300),
  viewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index applications_one_active_idx on public.applications (posting_id, applicant_id) where status <> 'withdrawn';
create index applications_posting_idx on public.applications (posting_id, status, created_at desc);
create index applications_applicant_idx on public.applications (applicant_id, created_at desc);
create index applications_org_idx on public.applications (org_id);

create table public.application_disclosures (
  application_id uuid primary key references public.applications (id) on delete cascade,
  fields jsonb not null,
  -- [{"id", "title", "category"}]; the file itself is reached through document_shares.
  documents jsonb not null default '[]'::jsonb,
  cover_note text check (char_length(cover_note) <= 3000),
  consented_by uuid references auth.users (id) on delete set null,
  consented_at timestamptz not null default now()
);

create table public.application_events (
  id bigint generated always as identity primary key,
  application_id uuid not null references public.applications (id) on delete cascade,
  from_status text,
  to_status text not null,
  by_applicant boolean not null default false,
  note text check (char_length(note) <= 2000),
  interview_at timestamptz,
  created_at timestamptz not null default now()
);
create index application_events_application_idx on public.application_events (application_id, id);

create table public.application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index application_notes_application_idx on public.application_notes (application_id, created_at);
create index application_notes_author_idx on public.application_notes (author_id);

create trigger postings_set_updated_at before update on public.postings for each row execute function public.set_updated_at();
create trigger applications_set_updated_at before update on public.applications for each row execute function public.set_updated_at();
create trigger posting_alerts_set_updated_at before update on public.posting_alerts for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Predicates used by policies and RPCs
-- ---------------------------------------------------------------------------
create function private.india_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create function private.can_manage_posting(p_org uuid, p_kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_org_role(p_org, case when p_kind = 'job' then array['owner', 'admin', 'recruiter']
    else array['owner', 'admin', 'recruiter', 'organiser'] end);
$$;

-- Set-returning so a policy evaluates it once per query, not once per row.
create function private.verified_org_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.organisations where status = 'active' and verification_status = 'verified'
    and (verified_until is null or verified_until >= current_date);
$$;

create function private.follows_posting(p_posting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications a where a.posting_id = p_posting
      and (a.applicant_id = (select auth.uid()) or private.is_guardian_of(a.applicant_id)))
    or exists (select 1 from public.posting_saves s where s.posting_id = p_posting and s.user_id = (select auth.uid()));
$$;

create function private.can_review_application(p_application uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications a where a.id = p_application and private.can_manage_posting(a.org_id, a.kind));
$$;

create function private.is_own_application(p_application uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.applications a where a.id = p_application
    and (a.applicant_id = (select auth.uid()) or private.is_guardian_of(a.applicant_id)));
$$;

create function private.is_posting_open(p public.postings) returns boolean
language sql stable security definer set search_path = '' as $$
  select p.status = 'published' and p.deadline >= private.india_today() and private.is_org_verified(p.org_id);
$$;

revoke all on function private.india_today(), private.can_manage_posting(uuid, text), private.verified_org_ids(), private.follows_posting(uuid),
  private.can_review_application(uuid), private.is_own_application(uuid), private.is_posting_open(public.postings) from public, anon, authenticated;
grant execute on function private.india_today(), private.can_manage_posting(uuid, text), private.verified_org_ids(), private.follows_posting(uuid) to anon, authenticated;
grant execute on function private.can_review_application(uuid), private.is_own_application(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['postings', 'posting_internal', 'posting_saves', 'posting_alerts', 'applications',
    'application_disclosures', 'application_events', 'application_notes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant select on public.postings to anon;
grant insert, update, delete on public.posting_alerts to authenticated;

-- Paused and closed listings stay readable so that shared links explain
-- themselves; search only ever returns open ones.
create policy "live, own organisation, moderator or follower" on public.postings for select to anon, authenticated
  using ((status in ('published', 'paused', 'closed') and org_id in (select private.verified_org_ids()))
    or private.can_manage_posting(org_id, kind)
    or (select private.has_platform_role('moderator'))
    or private.follows_posting(id));
create policy "posting team or moderator" on public.posting_internal for select to authenticated
  using (exists (select 1 from public.postings p where p.id = posting_id and private.can_manage_posting(p.org_id, p.kind))
    or (select private.has_platform_role('moderator')));
create policy "own saves" on public.posting_saves for select to authenticated using (user_id = (select auth.uid()));
create policy "own alerts" on public.posting_alerts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "applicant, guardian or posting team" on public.applications for select to authenticated
  using (applicant_id = (select auth.uid()) or private.is_guardian_of(applicant_id) or private.can_manage_posting(org_id, kind));
-- Withdrawing takes the shared details back from the organisation.
create policy "applicant, or team while active" on public.application_disclosures for select to authenticated
  using (private.is_own_application(application_id) or exists (
    select 1 from public.applications a join public.postings p on p.id = a.posting_id
    where a.id = application_id and a.status <> 'withdrawn' and p.status <> 'removed' and private.can_manage_posting(a.org_id, a.kind)));
create policy "applicant or posting team" on public.application_events for select to authenticated
  using (private.is_own_application(application_id) or private.can_review_application(application_id));
create policy "posting team only" on public.application_notes for select to authenticated
  using (private.can_review_application(application_id));

-- ---------------------------------------------------------------------------
-- Internal steps
-- ---------------------------------------------------------------------------
create function private.posting_href(p public.postings) returns text
language sql immutable set search_path = '' as $$
  select case p.kind when 'job' then '/jobs/' else '/opportunities/' end || p.slug;
$$;

create function private.posting_manage_href(p public.postings) returns text
language sql stable security definer set search_path = '' as $$
  select '/workspace/organisations/' || o.slug || case p.kind when 'job' then '/jobs/' else '/opportunities/' end || p.id
  from public.organisations o where o.id = p.org_id;
$$;

-- The person who posted it hears about applications; if they have left the
-- team, the owners and admins do.
create function private.notify_posting_team(p public.postings, p_title text, p_body text, p_href text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_poster uuid;
begin
  select i.created_by into v_poster from public.posting_internal i
    join public.organisation_members m on m.user_id = i.created_by and m.org_id = p.org_id and m.status = 'active'
      and m.role in ('owner', 'admin', 'recruiter', 'organiser')
  where i.posting_id = p.id;
  if v_poster is not null then perform private.notify(v_poster, 'applications', p_title, p_body, p_href);
  else perform private.notify_org(p.org_id, array['owner', 'admin'], 'applications', p_title, p_body, p_href);
  end if;
end $$;

create function private.notify_applicant(p_application public.applications, p_title text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(p_application.applicant_id, 'applications', p_title, p_body, '/workspace/applications/' || p_application.id);
  if p_application.is_junior then
    perform private.notify(l.guardian_user_id, 'guardian', p_title, p_body, '/workspace/applications/' || p_application.id)
    from public.guardian_links l where l.child_user_id = p_application.applicant_id and l.status = 'verified';
  end if;
end $$;

create function private.end_application_access(p_application public.applications) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.document_shares set revoked_at = now()
  where context = 'application:' || p_application.id and revoked_at is null;
  update public.contact_grants set revoked_at = now()
  where context_type = p_application.kind and context_id = p_application.posting_id and revoked_at is null
    and p_application.applicant_id in (user_low, user_high);
  delete from public.calendar_entries where source_type = p_application.kind and source_id = p_application.id;
end $$;

create function private.withdraw_application(p_application public.applications, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.postings;
begin
  update public.applications set status = 'withdrawn' where id = p_application.id;
  insert into public.application_events (application_id, from_status, to_status, by_applicant, note)
  values (p_application.id, p_application.status, 'withdrawn', true, nullif(trim(p_reason), ''));
  perform private.end_application_access(p_application);
  perform private.log_audit('application.withdrawn', 'application', p_application.id::text, p_application.org_id);
  select * into p from public.postings where id = p_application.posting_id;
  perform private.notify_posting_team(p, 'Application withdrawn: ' || p.title, null, private.posting_manage_href(p));
end $$;

-- Tells members who asked for alerts. One statement, at most 2,000 people
-- per listing and five alerts per person per day.
create function private.notify_matching_members(p public.postings) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  insert into public.notifications (user_id, category, title, body, href)
  select a.user_id, 'opportunities', case p.kind when 'job' then 'New job: ' else 'New opportunity: ' end || p.title,
    concat_ws(' · ', p.sport, case when p.mode = 'online' then 'Online' else p.city end, 'Apply by ' || to_char(p.deadline, 'FMDD Mon YYYY')),
    private.posting_href(p)
  from public.posting_alerts a
  left join public.athlete_profiles ap on ap.user_id = a.user_id
  where (case p.kind when 'job' then a.jobs else a.opportunities end)
    and (p.sport is null or a.sports = '{}' or p.sport = any (a.sports))
    and (p.mode = 'online' or a.state is null or p.state is null or lower(a.state) = lower(p.state))
    and (ap.date_of_birth is null or (
      extract(year from age(private.india_today(), ap.date_of_birth)) between coalesce(p.min_age, 0) and coalesce(p.max_age, 200)))
    and (p.gender = 'any' or ap.gender is null or ap.gender not in ('male', 'female') or ap.gender = p.gender)
    and private.has_consent(a.user_id, 'applications')
    and not exists (select 1 from public.notification_preferences n where n.user_id = a.user_id and n.category = 'opportunities' and not n.in_app)
    and (select count(*) from public.notifications n where n.user_id = a.user_id and n.category = 'opportunities' and n.created_at > now() - interval '1 day') < 5
  order by a.updated_at desc
  limit 2000;
  get diagnostics v_count = row_count;
  update public.posting_internal set notified_at = now(), notified_count = v_count where posting_id = p.id;
  return v_count;
end $$;

-- Everything a member could choose to disclose, as {key: text | [text]}.
-- Phone, email and government IDs are deliberately not on this list.
create function private.disclosable_profile(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'full_name', coalesce(nullif(trim(a.full_name), ''), r.display_name),
    'sportfo_id', u.sportfo_id,
    'member_type', r.registration_type,
    'age', extract(year from age(private.india_today(), a.date_of_birth))::int::text,
    'gender', nullif(a.gender, ''),
    'location', coalesce(nullif(concat_ws(', ', nullif(trim(a.city), ''), nullif(trim(a.state), '')), ''), nullif(c.location, ''), nullif(e.location, '')),
    'sports', coalesce(
      nullif(concat_ws(', ', s.primary_sport, nullif(s.sport_discipline, ''), nullif(s.position_role, ''), nullif(array_to_string(s.secondary_sports, ', '), '')), ''),
      nullif(c.sports_offered, '')),
    'level', nullif(concat_ws(', ', nullif(s.skill_level, ''), nullif(s.competition_level, '')), ''),
    'club', nullif(a.club_academy, ''),
    'education', nullif(a.school_college, ''),
    'experience', coalesce(nullif(concat_ws(', ', nullif(a.job_title, ''), nullif(a.organization, ''), nullif(a.years_experience, '')), ''),
      nullif(concat_ws(', ', nullif(e.expertise, ''), nullif(e.experience_level, '')), ''),
      nullif(concat_ws(', ', nullif(c.coach_certification, ''), nullif(c.experience_level, '')), '')),
    'about', nullif(a.short_bio, ''),
    'achievements', (select jsonb_agg(concat_ws(', ', x.title, nullif(x.certificate_level, ''), to_char(x.achievement_date, 'YYYY'),
        case when x.verification_status = 'verified' then 'verified by SportFo' end) order by x.achievement_date desc nulls last)
      from (select * from public.athlete_achievements where athlete_profile_id = a.id order by achievement_date desc nulls last limit 20) x)
  ))
  from public.sportfo_users u
  left join public.athlete_profiles a on a.user_id = u.user_id
  left join lateral (select * from public.athlete_sports where athlete_profile_id = a.id limit 1) s on true
  left join public.academy_coach_profiles c on c.user_id = u.user_id
  left join public.performance_expert_profiles e on e.user_id = u.user_id
  left join lateral (select display_name, registration_type from public.registrations g
    where g.user_id = u.user_id and g.status in ('submitted', 'verified') order by registered_at desc limit 1) r on true
  where u.user_id = p_user;
$$;

revoke all on function private.posting_href(public.postings), private.posting_manage_href(public.postings),
  private.notify_posting_team(public.postings, text, text, text), private.notify_applicant(public.applications, text, text),
  private.end_application_access(public.applications), private.withdraw_application(public.applications, text),
  private.notify_matching_members(public.postings), private.disclosable_profile(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Posting RPCs
-- ---------------------------------------------------------------------------
create function private.check_posting_complete(p public.postings) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_org_verified(p.org_id) then
    raise exception 'Your organisation must be verified before it can publish. You can keep this as a draft.' using errcode = 'P0001';
  end if;
  if p.deadline is null or p.deadline < private.india_today() then
    raise exception 'Set an application deadline that has not passed' using errcode = 'P0001';
  end if;
  if char_length(coalesce(trim(p.description), '')) < 40 then
    raise exception 'Add a description of at least 40 characters' using errcode = 'P0001';
  end if;
  if coalesce(trim(p.requirements), '') = '' then
    raise exception 'Say who can apply' using errcode = 'P0001';
  end if;
  if p.mode <> 'online' and (coalesce(trim(p.city), '') = '' or coalesce(trim(p.state), '') = '') then
    raise exception 'Add the city and state' using errcode = 'P0001';
  end if;
  if p.kind = 'job' and p.employment_type is null then
    raise exception 'Choose an employment type' using errcode = 'P0001';
  end if;
  if p.method = 'external' and p.external_url is null then
    raise exception 'Add the link where people apply' using errcode = 'P0001';
  end if;
end $$;
revoke all on function private.check_posting_complete(public.postings) from public, anon, authenticated;

-- Creates or edits. Editing what applicants rely on sends a live listing
-- back to review; the deadline, openings and document hints do not.
create function public.save_posting(p_org uuid, p_kind text, p_data jsonb, p_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_old public.postings; v_new public.postings;
  v_minor text[] := array['deadline', 'openings', 'requested_documents', 'slug', 'status', 'updated_at', 'published_at', 'closed_at'];
begin
  if p_kind not in ('opportunity', 'job') then raise exception 'Unknown listing' using errcode = 'P0001'; end if;
  if not private.can_manage_posting(p_org, p_kind) then raise exception 'You do not have permission to post for this organisation' using errcode = '42501'; end if;
  if char_length(coalesce(trim(p_data ->> 'title'), '')) not between 5 and 140 then
    raise exception 'Give it a title of 5 to 140 characters' using errcode = 'P0001';
  end if;
  if p_id is null then
    v_new.id := gen_random_uuid(); v_new.status := 'draft'; v_new.created_at := now(); v_new.org_id := p_org; v_new.kind := p_kind;
  else
    select * into v_old from public.postings where id = p_id and org_id = p_org and kind = p_kind for update;
    if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
    if v_old.status = 'in_review' then raise exception 'This is being reviewed. Take it back to draft before editing.' using errcode = 'P0001'; end if;
    if v_old.status not in ('draft', 'rejected', 'published', 'paused') then
      raise exception 'This listing can no longer be edited. Duplicate it to post again.' using errcode = 'P0001';
    end if;
    v_new := v_old;
  end if;
  v_new.title := trim(p_data ->> 'title');
  v_new.type := case when p_kind = 'opportunity' then coalesce(p_data ->> 'type', 'trial') end;
  v_new.sport := p_data ->> 'sport';
  v_new.mode := coalesce(p_data ->> 'mode', 'in_person');
  v_new.venue := p_data ->> 'venue';
  v_new.city := p_data ->> 'city';
  v_new.state := p_data ->> 'state';
  v_new.deadline := (p_data ->> 'deadline')::date;
  v_new.starts_on := (p_data ->> 'starts_on')::date;
  v_new.ends_on := (p_data ->> 'ends_on')::date;
  v_new.openings := (p_data ->> 'openings')::int;
  v_new.min_age := coalesce((p_data ->> 'min_age')::int, case when p_kind = 'job' then 18 end);
  v_new.max_age := (p_data ->> 'max_age')::int;
  v_new.gender := coalesce(p_data ->> 'gender', 'any');
  v_new.description := p_data ->> 'description';
  v_new.requirements := p_data ->> 'requirements';
  v_new.support_details := p_data ->> 'support_details';
  v_new.fee_amount := case when p_kind = 'job' then 0 else coalesce((p_data ->> 'fee_amount')::int, 0) end;
  v_new.employment_type := case when p_kind = 'job' then p_data ->> 'employment_type' end;
  v_new.min_experience := case when p_kind = 'job' then (p_data ->> 'min_experience')::int end;
  v_new.salary_min := case when p_kind = 'job' then (p_data ->> 'salary_min')::int end;
  v_new.salary_max := case when p_kind = 'job' then (p_data ->> 'salary_max')::int end;
  v_new.salary_period := case when p_kind = 'job' then p_data ->> 'salary_period' end;
  v_new.method := coalesce(p_data ->> 'method', 'in_app');
  v_new.external_url := case when v_new.method = 'external' then p_data ->> 'external_url' end;
  v_new.requested_documents := coalesce(array(select jsonb_array_elements_text(coalesce(p_data -> 'requested_documents', '[]'::jsonb))), '{}');
  v_new.updated_at := now();
  if v_new.slug is null or (v_new.published_at is null and v_new.title <> v_old.title) then
    v_new.slug := private.unique_slug('public.postings', v_new.title);
  end if;

  if p_id is null then
    insert into public.postings select v_new.*;
    insert into public.posting_internal (posting_id, created_by) values (v_new.id, auth.uid());
    perform private.log_audit('posting.created', p_kind, v_new.id::text, p_org);
  else
    if v_old.status in ('published', 'paused') then
      perform private.check_posting_complete(v_new);
      if (to_jsonb(v_new) - v_minor) is distinct from (to_jsonb(v_old) - v_minor) then v_new.status := 'in_review'; end if;
    end if;
    update public.postings set (title, type, sport, mode, venue, city, state, deadline, starts_on, ends_on, openings, min_age, max_age, gender,
        description, requirements, support_details, fee_amount, employment_type, min_experience, salary_min, salary_max, salary_period,
        method, external_url, requested_documents, slug, status)
      = (v_new.title, v_new.type, v_new.sport, v_new.mode, v_new.venue, v_new.city, v_new.state, v_new.deadline, v_new.starts_on, v_new.ends_on,
        v_new.openings, v_new.min_age, v_new.max_age, v_new.gender, v_new.description, v_new.requirements, v_new.support_details, v_new.fee_amount,
        v_new.employment_type, v_new.min_experience, v_new.salary_min, v_new.salary_max, v_new.salary_period, v_new.method, v_new.external_url,
        v_new.requested_documents, v_new.slug, v_new.status)
    where id = p_id;
    if v_new.status = 'in_review' then
      perform private.enqueue_review(p_kind, p_id, v_new.title, private.posting_href(v_new), p_org);
    end if;
    -- Documents stay readable for 60 days after the deadline, so moving the
    -- deadline moves that date too.
    if v_new.deadline is distinct from v_old.deadline and v_new.deadline is not null then
      update public.document_shares s set expires_at = (v_new.deadline + 61)::timestamp at time zone 'Asia/Kolkata'
      from public.applications a where a.posting_id = p_id and s.context = 'application:' || a.id and s.revoked_at is null;
      update public.calendar_entries set starts_at = v_new.deadline::timestamp at time zone 'Asia/Kolkata' where source_type = p_kind and source_id = p_id;
    end if;
    perform private.log_audit('posting.edited', p_kind, p_id::text, p_org, null, jsonb_build_object('status', v_new.status));
  end if;
  return jsonb_build_object('id', v_new.id, 'slug', v_new.slug, 'status', v_new.status);
end $$;

create function public.change_posting_status(p_id uuid, p_action text) returns text
language plpgsql security definer set search_path = '' as $$
declare p public.postings; v_to text;
begin
  select * into p from public.postings where id = p_id for update;
  if not found or not private.can_manage_posting(p.org_id, p.kind) then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  v_to := case
    when p_action = 'submit' and p.status in ('draft', 'rejected') then 'in_review'
    when p_action = 'recall' and p.status = 'in_review' then 'draft'
    when p_action = 'pause' and p.status = 'published' then 'paused'
    when p_action = 'resume' and p.status = 'paused' then 'published'
    when p_action = 'close' and p.status in ('published', 'paused') then 'closed'
    when p_action = 'archive' and p.status in ('draft', 'rejected', 'closed', 'removed') then 'archived'
    when p_action = 'archive' and p.status = 'published' and p.deadline < private.india_today() then 'archived'
  end;
  if v_to is null then raise exception 'That change is not possible from the current status' using errcode = 'P0001'; end if;
  if v_to in ('in_review', 'published') then perform private.check_posting_complete(p); end if;
  update public.postings set status = v_to, closed_at = case when v_to in ('closed', 'archived') then coalesce(closed_at, now()) else closed_at end where id = p_id;
  if v_to = 'in_review' then
    update public.posting_internal set review_note = null where posting_id = p_id;
    perform private.enqueue_review(p.kind, p_id, p.title, private.posting_href(p), p.org_id);
  elsif p_action = 'recall' then
    delete from public.review_queue where entity_type = p.kind and entity_id = p_id and status = 'pending';
  elsif v_to = 'closed' then
    update public.document_shares s set expires_at = least(s.expires_at, now() + interval '60 days')
    from public.applications a where a.posting_id = p_id and s.context = 'application:' || a.id and s.revoked_at is null;
    delete from public.calendar_entries where source_type = p.kind and source_id = p_id;
  end if;
  perform private.log_audit('posting.' || p_action, p.kind, p_id::text, p.org_id);
  return v_to;
end $$;

create function public.duplicate_posting(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare p public.postings; v_source uuid := p_id;
begin
  select * into p from public.postings where id = p_id;
  if not found or not private.can_manage_posting(p.org_id, p.kind) then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  p.id := gen_random_uuid(); p.status := 'draft'; p.slug := private.unique_slug('public.postings', p.title);
  p.deadline := null; p.starts_on := null; p.ends_on := null; p.published_at := null; p.closed_at := null; p.created_at := now(); p.updated_at := now();
  insert into public.postings select p.*;
  insert into public.posting_internal (posting_id, created_by) values (p.id, auth.uid());
  perform private.log_audit('posting.created', p.kind, p.id::text, p.org_id, null, jsonb_build_object('duplicated_from', v_source));
  return p.id;
end $$;

-- Applies the moderator's decision.
create function private.apply_posting_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p public.postings;
begin
  if new.entity_type not in ('opportunity', 'job') or new.status = old.status or new.status = 'pending' then return new; end if;
  select * into p from public.postings where id = new.entity_id for update;
  if not found then return new; end if;
  if new.status = 'approved' then
    if p.status <> 'in_review' then raise exception 'This listing is not waiting for review' using errcode = 'P0001'; end if;
    if not private.is_org_verified(p.org_id) then raise exception 'This organisation is not verified, so its listing cannot go live' using errcode = 'P0001'; end if;
    update public.postings set status = 'published', published_at = coalesce(published_at, now()) where id = p.id returning * into p;
    if p.deadline >= private.india_today() and exists (select 1 from public.posting_internal where posting_id = p.id and notified_at is null) then
      perform private.notify_matching_members(p);
    end if;
  elsif new.status = 'rejected' then
    update public.postings set status = 'rejected' where id = p.id and status = 'in_review';
  else
    update public.postings set status = 'removed', closed_at = coalesce(closed_at, now()) where id = p.id;
    -- A removed listing may be unsafe: cut the organisation off from what
    -- applicants shared, and tell them.
    perform private.end_application_access(a) from public.applications a where a.posting_id = p.id and a.status <> 'withdrawn';
    perform private.notify_applicant(a, 'Listing removed: ' || p.title,
      'SportFo took this listing down. The organisation can no longer open the documents you shared.')
      from public.applications a where a.posting_id = p.id and a.status not in ('withdrawn', 'rejected');
  end if;
  update public.posting_internal set review_note = new.reason where posting_id = p.id;
  return new;
end $$;
revoke all on function private.apply_posting_review() from public, anon, authenticated;
create trigger postings_apply_review after update of status on public.review_queue
  for each row execute function private.apply_posting_review();

-- SECURITY INVOKER: row policies still apply. This is the only listing
-- query, so the "open" rule holds for every search result.
create function public.search_postings(
  p_kind text, p_query text default null, p_type text default null, p_sport text default null, p_state text default null, p_city text default null,
  p_mode text default null, p_closing_days int default null, p_age_from int default null, p_age_to int default null, p_free boolean default false,
  p_employment text default null, p_experience int default null, p_org text default null, p_for_me boolean default false,
  p_sort text default 'newest', p_limit int default 20, p_offset int default 0
) returns table (id uuid, slug text, title text, type text, sport text, mode text, city text, state text, deadline date, starts_on date,
  min_age int, max_age int, gender text, fee_amount int, support_details text, employment_type text, min_experience int,
  salary_min int, salary_max int, salary_period text, method text, published_at timestamptz, org_name text, org_slug text, total bigint)
language sql stable set search_path = '' as $$
  with me as (
    select extract(year from age(private.india_today(), a.date_of_birth))::int as years, a.gender
    from public.athlete_profiles a where a.user_id = (select auth.uid())
  ), q as (
    select '%' || replace(replace(replace(trim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select p.id, p.slug, p.title, p.type, p.sport, p.mode, p.city, p.state, p.deadline, p.starts_on, p.min_age, p.max_age, p.gender, p.fee_amount,
    p.support_details, p.employment_type, p.min_experience, p.salary_min, p.salary_max, p.salary_period, p.method, p.published_at,
    o.name, o.slug, count(*) over ()
  from public.postings p join public.organisations o on o.id = p.org_id cross join q
  where p.kind = p_kind and p.status = 'published' and p.deadline >= private.india_today()
    and o.status = 'active' and p.org_id in (select private.verified_org_ids())
    and (coalesce(trim(p_query), '') = '' or p.title ilike q.pattern or p.description ilike q.pattern or p.sport ilike q.pattern or o.name ilike q.pattern)
    and (p_type is null or p.type = p_type)
    and (p_sport is null or p.sport = p_sport or p.sport is null)
    and (p_state is null or p.state = p_state)
    and (coalesce(trim(p_city), '') = '' or lower(p.city) = lower(trim(p_city)))
    and (p_mode is null or p.mode = p_mode)
    and (p_closing_days is null or p.deadline <= private.india_today() + p_closing_days)
    and (p_age_from is null or coalesce(p.max_age, 200) >= p_age_from)
    and (p_age_to is null or coalesce(p.min_age, 0) <= p_age_to)
    and (not p_free or p.fee_amount = 0)
    and (p_employment is null or p.employment_type = p_employment)
    and (p_experience is null or coalesce(p.min_experience, 0) <= p_experience)
    and (p_org is null or o.slug = p_org)
    and (not p_for_me or not exists (select 1 from me where
      (me.years is not null and me.years not between coalesce(p.min_age, 0) and coalesce(p.max_age, 200))
      or (p.gender <> 'any' and me.gender in ('male', 'female') and me.gender <> p.gender)))
  order by case when p_sort = 'deadline' then p.deadline end asc nulls last, p.published_at desc, p.id
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

-- A rough reach figure for the poster only, so counting an anonymous
-- visitor twice is acceptable.
create function public.record_posting_view(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.posting_internal i set view_count = view_count + 1
  from public.postings p where p.id = p_id and i.posting_id = p.id and p.status = 'published' and not private.can_manage_posting(p.org_id, p.kind);
$$;

create function public.save_posting_for_later(p_id uuid, p_saved boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.postings; v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Sign in to save listings' using errcode = '28000'; end if;
  if not p_saved then
    delete from public.posting_saves where user_id = v_user and posting_id = p_id;
    delete from public.calendar_entries where user_id = v_user and source_type in ('job', 'opportunity') and source_id = p_id;
    return;
  end if;
  select * into p from public.postings where id = p_id;
  if not found or not private.is_posting_open(p) then raise exception 'This listing is closed' using errcode = 'P0001'; end if;
  insert into public.posting_saves (user_id, posting_id) values (v_user, p_id) on conflict do nothing;
  perform private.set_calendar_entry(v_user, p.kind, p.id, 'Last day to apply: ' || p.title,
    p.deadline::timestamp at time zone 'Asia/Kolkata', null, true, null, private.posting_href(p));
end $$;

-- ---------------------------------------------------------------------------
-- Application RPCs
-- ---------------------------------------------------------------------------
create function public.get_my_disclosable_profile() returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.disclosable_profile((select auth.uid()));
$$;

create function public.submit_application(p_posting uuid, p_fields text[], p_documents uuid[], p_cover_note text, p_consent boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  p public.postings; v_user uuid := auth.uid(); v_app public.applications; v_all jsonb; v_fields jsonb; v_docs jsonb; v_age int; v_poster uuid;
  v_documents uuid[] := array(select distinct x from unnest(coalesce(p_documents, '{}')) x);
begin
  if v_user is null then raise exception 'Sign in to apply' using errcode = '28000'; end if;
  -- Share lock: the listing cannot be closed or edited halfway through.
  select * into p from public.postings where id = p_posting for share;
  if not found then raise exception 'Listing not found' using errcode = 'P0002'; end if;
  if not private.is_posting_open(p) then raise exception 'This listing is closed to new applications' using errcode = 'P0001'; end if;
  if p.method <> 'in_app' then raise exception 'This organisation takes applications on its own site' using errcode = 'P0001'; end if;
  if private.can_manage_posting(p.org_id, p.kind) then raise exception 'You help run this listing, so you cannot apply to it' using errcode = 'P0001'; end if;
  if p_consent is not true then raise exception 'Confirm that you agree to share these details' using errcode = 'P0001'; end if;
  if not private.has_consent(v_user, 'applications') then
    raise exception 'You are under 18, so your parent or guardian needs to give consent for applications first' using errcode = 'P0001';
  end if;
  select extract(year from age(private.india_today(), date_of_birth))::int into v_age from public.athlete_profiles where user_id = v_user;
  if v_age is not null and (v_age < coalesce(p.min_age, 0) or v_age > coalesce(p.max_age, 200)) then
    raise exception 'Your age is outside the limits for this listing' using errcode = 'P0001';
  end if;
  if (select count(*) from public.applications where applicant_id = v_user and created_at > now() - interval '1 day') >= 30 then
    raise exception 'You have sent 30 applications today. Please try again tomorrow.' using errcode = 'P0001';
  end if;

  v_all := private.disclosable_profile(v_user);
  if v_all ->> 'full_name' is null then raise exception 'Finish your profile before you apply, so the organisation knows who you are' using errcode = 'P0001'; end if;
  select jsonb_object_agg(f.key, f.value) into v_fields from jsonb_each(v_all) f
  where f.key = 'full_name' or f.key = any (coalesce(p_fields, '{}'));
  if cardinality(v_documents) > 10 then raise exception 'Attach up to 10 documents' using errcode = 'P0001'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'category', d.category) order by d.title), '[]'::jsonb) into v_docs
  from public.member_documents d where d.id = any (v_documents) and d.user_id = v_user;
  if jsonb_array_length(v_docs) <> cardinality(v_documents) then raise exception 'You can only attach your own documents' using errcode = '42501'; end if;

  begin
    insert into public.applications (posting_id, org_id, kind, applicant_id, is_junior)
    values (p.id, p.org_id, p.kind, v_user, private.is_minor(v_user)) returning * into v_app;
  exception when unique_violation then
    raise exception 'You have already applied to this listing' using errcode = 'P0001';
  end;
  insert into public.application_disclosures (application_id, fields, documents, cover_note, consented_by)
  values (v_app.id, v_fields, v_docs, nullif(trim(p_cover_note), ''), v_user);
  insert into public.application_events (application_id, to_status, by_applicant) values (v_app.id, 'submitted', true);
  insert into public.document_shares (document_id, grantee_org_id, context, expires_at)
  select d, p.org_id, 'application:' || v_app.id, (p.deadline + 61)::timestamp at time zone 'Asia/Kolkata' from unnest(v_documents) d;

  select i.created_by into v_poster from public.posting_internal i
    join public.organisation_members m on m.org_id = p.org_id and m.user_id = i.created_by and m.status = 'active' where i.posting_id = p.id;
  perform private.grant_contact(v_user, v_poster, p.kind, p.id, p.title);
  perform private.log_audit('application.submitted', 'application', v_app.id::text, p.org_id, null,
    jsonb_build_object('posting_id', p.id, 'fields', (select jsonb_agg(k) from jsonb_object_keys(v_fields) k), 'documents', cardinality(v_documents)));
  perform private.notify_posting_team(p, 'New application: ' || p.title, null, private.posting_manage_href(p) || '/applicants/' || v_app.id);
  perform private.notify_applicant(v_app, 'Application sent: ' || p.title, null);
  return v_app.id;
end $$;

create function public.withdraw_application(p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  select * into a from public.applications where id = p_id for update;
  if not found or not (a.applicant_id = auth.uid() or private.is_guardian_of(a.applicant_id)) then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if a.status in ('withdrawn', 'rejected') then raise exception 'This application is already finished' using errcode = 'P0001'; end if;
  perform private.withdraw_application(a, p_reason);
end $$;

create function public.mark_application_viewed(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.applications;
begin
  select * into a from public.applications where id = p_id;
  if not found or not private.can_manage_posting(a.org_id, a.kind) or a.status = 'withdrawn' then return; end if;
  update public.applications set viewed_at = now() where id = p_id and viewed_at is null;
  -- One line per viewer per day keeps the trail useful.
  if not exists (select 1 from public.audit_events where entity_type = 'application' and entity_id = p_id::text and action = 'application.viewed'
      and actor_id = auth.uid() and created_at > now() - interval '1 day') then
    perform private.log_audit('application.viewed', 'application', p_id::text, a.org_id);
  end if;
end $$;

create function public.set_application_status(p_id uuid, p_status text, p_note text default null,
  p_interview_at timestamptz default null, p_interview_location text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.applications; p public.postings; v_note text := nullif(trim(p_note), ''); v_title text;
begin
  select * into a from public.applications where id = p_id for update;
  if not found or not private.can_manage_posting(a.org_id, a.kind) then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if a.status = 'withdrawn' then raise exception 'The applicant has withdrawn' using errcode = 'P0001'; end if;
  if p_status is null or p_status not in ('shortlisted', 'interview', 'accepted', 'rejected') or (p_status = a.status and p_status <> 'interview') then
    raise exception 'That change is not possible from the current status' using errcode = 'P0001';
  end if;
  if a.status = 'accepted' and p_status <> 'rejected' then raise exception 'This applicant has already been accepted' using errcode = 'P0001'; end if;
  if a.status = 'accepted' and v_note is null then raise exception 'Tell the applicant why their acceptance is being taken back' using errcode = 'P0001'; end if;
  if p_status = 'interview' and (p_interview_at is null or p_interview_at < now()) then
    raise exception 'Choose an interview time in the future' using errcode = 'P0001';
  end if;
  select * into p from public.postings where id = a.posting_id;
  if p.status = 'removed' then raise exception 'This listing was removed' using errcode = 'P0001'; end if;

  update public.applications set status = p_status,
    interview_at = case when p_status = 'interview' then p_interview_at when p_status = 'rejected' then null else interview_at end,
    interview_location = case when p_status = 'interview' then nullif(trim(p_interview_location), '') when p_status = 'rejected' then null else interview_location end
  where id = p_id returning * into a;
  insert into public.application_events (application_id, from_status, to_status, note, interview_at)
  values (p_id, (select to_status from public.application_events where application_id = p_id order by id desc limit 1), p_status, v_note,
    case when p_status = 'interview' then p_interview_at end);

  if p_status = 'interview' then
    v_title := case p.kind when 'job' then 'Interview: ' else 'Meeting: ' end || p.title;
    -- Rescheduled by a colleague: drop everyone's old time first.
    delete from public.calendar_entries where source_type = p.kind and source_id = a.id;
    perform private.set_calendar_entry(a.applicant_id, p.kind, a.id, v_title, p_interview_at, p_interview_at + interval '1 hour', false,
      a.interview_location, '/workspace/applications/' || a.id);
    perform private.set_calendar_entry(auth.uid(), p.kind, a.id, v_title, p_interview_at, p_interview_at + interval '1 hour', false,
      a.interview_location, private.posting_manage_href(p) || '/applicants/' || a.id);
  elsif p_status = 'rejected' then
    delete from public.calendar_entries where source_type = p.kind and source_id = a.id;
  elsif p_status = 'accepted' and p.starts_on is not null then
    perform private.set_calendar_entry(a.applicant_id, p.kind, a.id, p.title, p.starts_on::timestamp at time zone 'Asia/Kolkata', null, true,
      concat_ws(', ', p.venue, p.city), '/workspace/applications/' || a.id);
  end if;
  perform private.log_audit('application.' || p_status, 'application', p_id::text, a.org_id);
  perform private.notify_applicant(a, case p_status when 'shortlisted' then 'You are shortlisted: ' when 'interview' then 'Interview scheduled: '
    when 'accepted' then 'You are accepted: ' else 'Application not successful: ' end || p.title, v_note);
end $$;

create function public.add_application_note(p_id uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_review_application(p_id) then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if char_length(coalesce(trim(p_body), '')) not between 1 and 2000 then raise exception 'Write a note of up to 2,000 characters' using errcode = 'P0001'; end if;
  insert into public.application_notes (application_id, author_id, body) values (p_id, auth.uid(), trim(p_body));
end $$;

-- Lets any member of the posting team open a conversation, not only the
-- person who posted.
create function public.contact_applicant(p_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a public.applications; p public.postings;
begin
  select * into a from public.applications where id = p_id;
  if not found or not private.can_manage_posting(a.org_id, a.kind) then raise exception 'Application not found' using errcode = 'P0002'; end if;
  select * into p from public.postings where id = a.posting_id;
  if a.status = 'withdrawn' or p.status = 'removed' then raise exception 'You can no longer message this applicant' using errcode = 'P0001'; end if;
  perform private.grant_contact(auth.uid(), a.applicant_id, a.kind, a.posting_id, p.title);
  return a.applicant_id;
end $$;

create function public.export_applications(p_posting uuid) returns table (
  application_id uuid, status text, applied_at timestamptz, interview_at timestamptz, is_junior boolean, fields jsonb, documents jsonb, cover_note text)
language plpgsql security definer set search_path = '' as $$
declare p public.postings;
begin
  select * into p from public.postings where id = p_posting;
  if not found or not private.has_org_role(p.org_id, array['owner', 'admin']) then
    raise exception 'Only the owner or an admin can export applications' using errcode = '42501';
  end if;
  if p.status = 'removed' then raise exception 'This listing was removed' using errcode = 'P0001'; end if;
  perform private.log_audit('application.exported', p.kind, p.id::text, p.org_id, null,
    jsonb_build_object('rows', (select count(*) from public.applications a where a.posting_id = p.id and a.status <> 'withdrawn')));
  return query select a.id, a.status, a.created_at, a.interview_at, a.is_junior, d.fields, d.documents, d.cover_note
    from public.applications a join public.application_disclosures d on d.application_id = a.id
    where a.posting_id = p.id and a.status <> 'withdrawn' order by a.created_at;
end $$;

-- When a guardian withdraws consent (or the link ends), the child's live
-- applications are withdrawn too, which takes the shared documents back.
create function private.stop_junior_applications() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Nested on purpose: guardian_links rows have no purpose column, and one
  -- combined condition would still try to read it.
  if tg_table_name = 'guardian_consents' then
    if new.purpose <> 'applications' then return new; end if;
  end if;
  if new.status = old.status or private.has_consent(new.child_user_id, 'applications') then return new; end if;
  perform private.withdraw_application(a, 'Guardian consent ended')
  from public.applications a where a.applicant_id = new.child_user_id and a.status in ('submitted', 'shortlisted', 'interview', 'accepted');
  return new;
end $$;
revoke all on function private.stop_junior_applications() from public, anon, authenticated;
create trigger applications_follow_consent after update of status on public.guardian_consents
  for each row execute function private.stop_junior_applications();
create trigger applications_follow_guardian after update of status on public.guardian_links
  for each row execute function private.stop_junior_applications();

revoke all on function public.save_posting(uuid, text, jsonb, uuid), public.change_posting_status(uuid, text), public.duplicate_posting(uuid),
  public.search_postings(text, text, text, text, text, text, text, int, int, int, boolean, text, int, text, boolean, text, int, int),
  public.record_posting_view(uuid), public.save_posting_for_later(uuid, boolean), public.get_my_disclosable_profile(),
  public.submit_application(uuid, text[], uuid[], text, boolean), public.withdraw_application(uuid, text), public.mark_application_viewed(uuid),
  public.set_application_status(uuid, text, text, timestamptz, text), public.add_application_note(uuid, text), public.contact_applicant(uuid),
  public.export_applications(uuid) from public, anon;
grant execute on function public.save_posting(uuid, text, jsonb, uuid), public.change_posting_status(uuid, text), public.duplicate_posting(uuid),
  public.save_posting_for_later(uuid, boolean), public.get_my_disclosable_profile(),
  public.submit_application(uuid, text[], uuid[], text, boolean), public.withdraw_application(uuid, text), public.mark_application_viewed(uuid),
  public.set_application_status(uuid, text, text, timestamptz, text), public.add_application_note(uuid, text), public.contact_applicant(uuid),
  public.export_applications(uuid) to authenticated;
grant execute on function public.record_posting_view(uuid),
  public.search_postings(text, text, text, text, text, text, text, int, int, int, boolean, text, int, text, boolean, text, int, int) to anon, authenticated;
