-- Talent discovery, assessment and development (TAL-01..10, ORG-04).
--
-- Rules this file enforces, so the interface never has to be trusted:
--   * An athlete appears to scouts only after opting in, and a minor only
--     while a guardian's 'scout_discovery' consent is in force.
--   * Every search and every profile view records who, for whom and why.
--   * Results are ordered by recency or name. There is no score, no rank
--     and no paid placement anywhere in the schema.
--   * A submitted assessment never changes. A correction is a new, linked
--     assessment that supersedes it.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.talent_access_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('scout', 'assessor')),
  sports text[] not null check (cardinality(sports) between 1 and 10),
  organisation_name text check (char_length(organisation_name) <= 160),
  credentials text not null check (char_length(credentials) between 20 and 2000),
  experience text not null check (char_length(experience) between 20 and 2000),
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'clarification', 'verified', 'rejected', 'revoked', 'expired', 'withdrawn')),
  valid_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index talent_access_open_idx on public.talent_access_applications (user_id, role)
  where status in ('submitted', 'under_review', 'clarification');
create index talent_access_user_idx on public.talent_access_applications (user_id, created_at desc);

create table public.talent_discovery_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  is_discoverable boolean not null default false,
  availability text[] not null default '{}' check (availability <@ array['trials', 'team', 'academy', 'scholarship']),
  available_from date,
  note text check (char_length(note) <= 400),
  show_results boolean not null default true,
  show_assessments boolean not null default false,
  show_videos boolean not null default false,
  updated_at timestamptz not null default now()
);
create index talent_discovery_on_idx on public.talent_discovery_settings (updated_at desc) where is_discoverable;

create table public.talent_searches (
  id bigint generated always as identity primary key,
  searcher_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid references public.organisations (id) on delete cascade,
  purpose text not null check (purpose in ('trial_selection', 'team_recruitment', 'scholarship', 'development_programme')),
  filters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index talent_searches_user_idx on public.talent_searches (searcher_id, created_at desc);
create index talent_searches_org_idx on public.talent_searches (org_id) where org_id is not null;

create table public.talent_profile_views (
  id uuid primary key default gen_random_uuid(),
  viewer_id uuid not null references auth.users (id) on delete cascade,
  athlete_user_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid references public.organisations (id) on delete cascade,
  purpose text not null check (purpose in ('trial_selection', 'team_recruitment', 'scholarship', 'development_programme')),
  created_at timestamptz not null default now()
);
create index talent_profile_views_athlete_idx on public.talent_profile_views (athlete_user_id, created_at desc);
create index talent_profile_views_viewer_idx on public.talent_profile_views (viewer_id, created_at desc);
create index talent_profile_views_org_idx on public.talent_profile_views (org_id) where org_id is not null;

-- A pipeline belongs to one organisation or to one individual scout.
create table public.talent_pipeline_entries (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organisations (id) on delete cascade,
  scout_id uuid references auth.users (id) on delete cascade,
  athlete_user_id uuid not null references auth.users (id) on delete cascade,
  sport text not null check (char_length(sport) between 1 and 80),
  purpose text not null check (purpose in ('trial_selection', 'team_recruitment', 'scholarship', 'development_programme')),
  stage text not null default 'discovered' check (stage in ('discovered', 'reviewed', 'assessed', 'shortlisted', 'invited', 'outcome')),
  outcome text check (outcome in ('selected', 'not_selected', 'withdrawn')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(org_id, scout_id) = 1),
  check ((stage = 'outcome') = (outcome is not null))
);
create unique index talent_pipeline_open_idx on public.talent_pipeline_entries (coalesce(org_id, scout_id), athlete_user_id, sport) where stage <> 'outcome';
create index talent_pipeline_org_idx on public.talent_pipeline_entries (org_id, stage, updated_at desc) where org_id is not null;
create index talent_pipeline_scout_idx on public.talent_pipeline_entries (scout_id, stage, updated_at desc) where scout_id is not null;
create index talent_pipeline_athlete_idx on public.talent_pipeline_entries (athlete_user_id);

create table public.talent_pipeline_events (
  id bigint generated always as identity primary key,
  entry_id uuid not null references public.talent_pipeline_entries (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('stage', 'note', 'invitation', 'assessment')),
  from_stage text,
  to_stage text,
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now()
);
create index talent_pipeline_events_entry_idx on public.talent_pipeline_events (entry_id, created_at desc);

create table public.talent_invitations (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.talent_pipeline_entries (id) on delete cascade,
  athlete_user_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid references public.organisations (id) on delete cascade,
  invited_by uuid references auth.users (id) on delete set null,
  sport text not null,
  message text not null check (char_length(message) between 10 and 2000),
  trial_at timestamptz,
  trial_location text check (char_length(trial_location) <= 200),
  respond_by date not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  athlete_accepted_at timestamptz,
  guardian_id uuid references auth.users (id) on delete set null,
  guardian_approved_at timestamptz,
  response_note text check (char_length(response_note) <= 1000),
  responded_at timestamptz,
  outcome text check (outcome in ('selected', 'not_selected', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index talent_invitations_pending_idx on public.talent_invitations (entry_id) where status in ('pending', 'accepted');
create index talent_invitations_athlete_idx on public.talent_invitations (athlete_user_id, created_at desc);
create index talent_invitations_org_idx on public.talent_invitations (org_id) where org_id is not null;
create index talent_invitations_sender_idx on public.talent_invitations (invited_by);

create table public.talent_rubrics (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organisations (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 3 and 120),
  sport text not null check (char_length(sport) between 1 and 80),
  description text check (char_length(description) <= 1000),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(org_id, owner_id) = 1)
);
create index talent_rubrics_org_idx on public.talent_rubrics (org_id) where org_id is not null;
create index talent_rubrics_owner_idx on public.talent_rubrics (owner_id) where owner_id is not null;

-- criteria: [{key, name, description, levels: [{label, description}, …]}],
-- lowest level first. A level is a described stage, not a score.
create table public.talent_rubric_versions (
  id uuid primary key default gen_random_uuid(),
  rubric_id uuid not null references public.talent_rubrics (id) on delete cascade,
  version int not null check (version > 0),
  criteria jsonb not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (rubric_id, version)
);

create table public.talent_assessments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.talent_pipeline_entries (id) on delete cascade,
  org_id uuid references public.organisations (id) on delete cascade,
  athlete_user_id uuid not null references auth.users (id) on delete cascade,
  assessor_id uuid references auth.users (id) on delete set null,
  assigned_by uuid references auth.users (id) on delete set null,
  rubric_version_id uuid not null references public.talent_rubric_versions (id),
  sport text not null,
  status text not null default 'assigned' check (status in ('assigned', 'submitted', 'cancelled')),
  due_on date,
  conflict_status text not null default 'undeclared' check (conflict_status in ('undeclared', 'none', 'declared', 'acknowledged')),
  conflict_details text check (char_length(conflict_details) <= 1000),
  conflict_reviewed_by uuid references auth.users (id) on delete set null,
  conflict_review_note text check (char_length(conflict_review_note) <= 1000),
  assessed_on date,
  context text check (char_length(context) <= 500),
  conditions text check (char_length(conditions) <= 500),
  ratings jsonb not null default '{}'::jsonb,
  observations text check (char_length(observations) <= 5000),
  evidence text check (char_length(evidence) <= 3000),
  limitations text check (char_length(limitations) <= 2000),
  recommendation text check (char_length(recommendation) <= 2000),
  amends_id uuid references public.talent_assessments (id) on delete cascade,
  amendment_reason text check (char_length(amendment_reason) <= 1000),
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'submitted' or (submitted_at is not null and assessed_on is not null and context is not null
    and conditions is not null and observations is not null and evidence is not null and limitations is not null
    and conflict_status in ('none', 'acknowledged')))
);
create unique index talent_assessments_amends_idx on public.talent_assessments (amends_id) where status <> 'cancelled';
create index talent_assessments_entry_idx on public.talent_assessments (entry_id);
create index talent_assessments_org_idx on public.talent_assessments (org_id, status) where org_id is not null;
create index talent_assessments_athlete_idx on public.talent_assessments (athlete_user_id, assessed_on);
create index talent_assessments_assessor_idx on public.talent_assessments (assessor_id, status);
create index talent_assessments_rubric_idx on public.talent_assessments (rubric_version_id);

create table public.talent_correction_requests (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.talent_assessments (id) on delete cascade,
  requested_by uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(reason) between 10 and 2000),
  status text not null default 'open' check (status in ('open', 'accepted', 'rejected')),
  response text check (char_length(response) <= 2000),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index talent_corrections_open_idx on public.talent_correction_requests (assessment_id) where status = 'open';
create index talent_corrections_assessment_idx on public.talent_correction_requests (assessment_id);

create table public.talent_development_plans (
  id uuid primary key default gen_random_uuid(),
  athlete_user_id uuid not null references auth.users (id) on delete cascade,
  coach_id uuid not null references auth.users (id) on delete cascade,
  org_id uuid references public.organisations (id) on delete cascade,
  sport text not null check (char_length(sport) between 1 and 80),
  title text not null check (char_length(trim(title)) between 3 and 160),
  summary text check (char_length(summary) <= 2000),
  status text not null default 'proposed' check (status in ('proposed', 'active', 'completed', 'declined', 'ended')),
  review_on date,
  agreed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (athlete_user_id <> coach_id)
);
create index talent_plans_athlete_idx on public.talent_development_plans (athlete_user_id, updated_at desc);
create index talent_plans_coach_idx on public.talent_development_plans (coach_id, updated_at desc);
create index talent_plans_org_idx on public.talent_development_plans (org_id) where org_id is not null;

create table public.talent_plan_milestones (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.talent_development_plans (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 200),
  detail text check (char_length(detail) <= 1000),
  due_on date,
  status text not null default 'planned' check (status in ('suggested', 'planned', 'in_progress', 'done', 'confirmed', 'dropped')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index talent_plan_milestones_plan_idx on public.talent_plan_milestones (plan_id, created_at);

create table public.talent_plan_reviews (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.talent_development_plans (id) on delete cascade,
  reviewer_id uuid references auth.users (id) on delete set null,
  note text not null check (char_length(note) between 5 and 2000),
  next_review_on date,
  created_at timestamptz not null default now()
);
create index talent_plan_reviews_plan_idx on public.talent_plan_reviews (plan_id, created_at desc);

-- Footage stays on the host the athlete already uses; only the link is kept.
create table public.talent_videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 160),
  url text not null check (char_length(url) <= 500 and url ~ '^https://(www\.youtube\.com|youtube\.com|m\.youtube\.com|youtu\.be|vimeo\.com|www\.vimeo\.com|player\.vimeo\.com|drive\.google\.com)/[^\s]+$'),
  sport text not null check (char_length(sport) between 1 and 80),
  recorded_on date,
  visibility text not null default 'private' check (visibility in ('private', 'selected', 'scouts')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index talent_videos_user_idx on public.talent_videos (user_id, created_at desc);

create table public.talent_video_shares (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.talent_videos (id) on delete cascade,
  grantee_user_id uuid references auth.users (id) on delete cascade,
  grantee_org_id uuid references public.organisations (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(grantee_user_id, grantee_org_id) = 1)
);
create unique index talent_video_shares_unique_idx on public.talent_video_shares (video_id, coalesce(grantee_user_id, grantee_org_id));
create index talent_video_shares_user_idx on public.talent_video_shares (grantee_user_id) where grantee_user_id is not null;
create index talent_video_shares_org_idx on public.talent_video_shares (grantee_org_id) where grantee_org_id is not null;

create table public.talent_video_observations (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.talent_videos (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  at_seconds int not null check (at_seconds between 0 and 43200),
  note text not null check (char_length(trim(note)) between 3 and 1000),
  created_at timestamptz not null default now()
);
create index talent_video_observations_video_idx on public.talent_video_observations (video_id, at_seconds);
create index talent_video_observations_author_idx on public.talent_video_observations (author_id);

do $$
declare t text;
begin
  foreach t in array array['talent_access_applications', 'talent_discovery_settings', 'talent_pipeline_entries', 'talent_invitations',
    'talent_rubrics', 'talent_assessments', 'talent_development_plans', 'talent_plan_milestones', 'talent_videos']
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Predicates used by policies and RPCs
-- ---------------------------------------------------------------------------
create function private.user_has_platform_role(p_user uuid, p_role text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_roles
    where user_id = p_user and role = p_role and (expires_at is null or expires_at > now()));
$$;

-- May read a pipeline. Losing scout access also closes an individual pipeline.
create function private.can_view_talent(p_org uuid, p_scout uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_org is not null then private.has_org_role(p_org, array['owner', 'admin', 'recruiter', 'coach'])
    else p_scout = (select auth.uid()) and private.has_platform_role('scout') end;
$$;

-- May change one: the organisation must be verified as well.
create function private.can_manage_talent(p_org uuid, p_scout uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_org is not null then private.has_org_role(p_org, array['owner', 'admin', 'recruiter']) and private.is_org_verified(p_org)
    else p_scout = (select auth.uid()) and private.has_platform_role('scout') end;
$$;

create function private.is_talent_discoverable(p_athlete uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_consent(p_athlete, 'scout_discovery') and exists (
    select 1 from public.talent_discovery_settings s join public.athlete_profiles p on p.user_id = s.user_id
    where s.user_id = p_athlete and s.is_discoverable and p.profile_status = 'submitted');
$$;

-- Who may look at an athlete's talent profile. A minor is open only to
-- individually verified scouts, the assigned assessor, or a team that a
-- verified scout already brought them to.
create function private.can_review_athlete(p_athlete uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is distinct from p_athlete and private.has_consent(p_athlete, 'scout_discovery') and (
    (private.is_talent_discoverable(p_athlete) and (
      private.has_platform_role('scout')
      or (not private.is_minor(p_athlete) and exists (select 1 from public.organisation_members m
        where m.user_id = (select auth.uid()) and m.status = 'active' and m.role in ('owner', 'admin', 'recruiter') and private.is_org_verified(m.org_id)))
      or exists (select 1 from public.talent_pipeline_entries e where e.athlete_user_id = p_athlete and e.stage <> 'outcome'
        and e.org_id is not null and private.can_view_talent(e.org_id, null) and private.is_org_verified(e.org_id))))
    or exists (select 1 from public.talent_invitations i join public.talent_pipeline_entries e on e.id = i.entry_id
      where i.athlete_user_id = p_athlete and i.status = 'accepted' and private.can_view_talent(e.org_id, e.scout_id))
    or exists (select 1 from public.talent_assessments a
      where a.athlete_user_id = p_athlete and a.assessor_id = (select auth.uid()) and a.status = 'assigned'
        and private.has_platform_role('assessor')));
$$;

create function private.is_self_or_guardian(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user = (select auth.uid()) or private.is_guardian_of(p_user);
$$;

create function private.can_view_assessment(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.talent_assessments a join public.talent_pipeline_entries e on e.id = a.entry_id
    where a.id = p_id and (
      (a.status = 'submitted' and private.is_self_or_guardian(a.athlete_user_id))
      or (private.has_consent(a.athlete_user_id, 'scout_discovery')
        and (a.assessor_id = (select auth.uid()) or private.can_view_talent(e.org_id, e.scout_id)))));
$$;

create function private.can_view_rubric(p_rubric uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.talent_rubrics r where r.id = p_rubric and (
      r.owner_id = (select auth.uid()) or (r.org_id is not null and private.can_view_talent(r.org_id, null))))
    or exists (select 1 from public.talent_assessments a join public.talent_rubric_versions v on v.id = a.rubric_version_id
      where v.rubric_id = p_rubric and (a.assessor_id = (select auth.uid())
        or (a.status = 'submitted' and private.is_self_or_guardian(a.athlete_user_id))));
$$;

create function private.can_view_talent_video(p_video uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.talent_videos v where v.id = p_video and (
    private.is_self_or_guardian(v.user_id)
    or (private.has_consent(v.user_id, 'media') and private.has_consent(v.user_id, 'scout_discovery') and (
      (v.visibility = 'scouts' and private.can_review_athlete(v.user_id)
        and exists (select 1 from public.talent_discovery_settings s where s.user_id = v.user_id and s.show_videos))
      or (v.visibility = 'selected' and exists (select 1 from public.talent_video_shares g where g.video_id = v.id
        and (g.grantee_user_id = (select auth.uid()) or (g.grantee_org_id is not null and private.can_view_talent(g.grantee_org_id, null)))))))));
$$;

create function private.owns_talent_video(p_video uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.talent_videos where id = p_video and user_id = (select auth.uid()));
$$;

create function private.can_view_talent_plan(p_plan uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.talent_development_plans p where p.id = p_plan and (
    private.is_self_or_guardian(p.athlete_user_id)
    or (private.has_consent(p.athlete_user_id, 'scout_discovery') and (p.coach_id = (select auth.uid())
      or (p.org_id is not null and private.has_org_role(p.org_id, array['owner', 'admin', 'coach']))))));
$$;

revoke all on function private.user_has_platform_role(uuid, text), private.can_view_talent(uuid, uuid), private.can_manage_talent(uuid, uuid),
  private.is_talent_discoverable(uuid), private.can_review_athlete(uuid), private.is_self_or_guardian(uuid), private.can_view_assessment(uuid),
  private.can_view_rubric(uuid), private.can_view_talent_video(uuid), private.owns_talent_video(uuid), private.can_view_talent_plan(uuid) from public;
grant execute on function private.can_view_talent(uuid, uuid), private.is_self_or_guardian(uuid), private.can_view_assessment(uuid),
  private.can_view_rubric(uuid), private.can_view_talent_video(uuid), private.owns_talent_video(uuid), private.can_view_talent_plan(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Internal writers
-- ---------------------------------------------------------------------------
-- Tells an athlete, and for a minor every verified guardian too.
create function private.notify_athlete(p_athlete uuid, p_title text, p_body text, p_href text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(p_athlete, 'talent', p_title, p_body, p_href);
  if private.is_minor(p_athlete) then
    perform private.notify(g.guardian_user_id, 'talent', p_title, p_body, p_href)
    from public.guardian_links g where g.child_user_id = p_athlete and g.status = 'verified';
  end if;
end $$;

create function private.pipeline_event(p_entry uuid, p_kind text, p_from text, p_to text, p_note text) returns void
language sql security definer set search_path = '' as $$
  insert into public.talent_pipeline_events (entry_id, actor_id, kind, from_stage, to_stage, note)
  values (p_entry, (select auth.uid()), p_kind, p_from, p_to, nullif(trim(p_note), ''));
$$;

-- Ends an open invitation and takes back everything accepting it created.
create function private.close_invitation(p_invitation uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.talent_invitations;
begin
  update public.talent_invitations set status = p_status, updated_at = now()
  where id = p_invitation and status in ('pending', 'accepted') returning * into i;
  if not found then return; end if;
  perform private.remove_calendar_entry(i.athlete_user_id, 'talent', i.id), private.remove_calendar_entry(i.invited_by, 'talent', i.id);
  update public.contact_grants set revoked_at = now() where context_type = 'talent' and context_id = i.id and revoked_at is null;
end $$;

create function private.raise_if_no_scout_consent(p_athlete uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_consent(p_athlete, 'scout_discovery') then
    raise exception 'A guardian needs to give consent for talent scouting before this can continue.' using errcode = 'P0001';
  end if;
end $$;

revoke all on function private.notify_athlete(uuid, text, text, text), private.pipeline_event(uuid, text, text, text, text),
  private.close_invitation(uuid, text), private.raise_if_no_scout_consent(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Scout and assessor access
-- ---------------------------------------------------------------------------
create function public.submit_talent_access(p_role text, p_sports text[], p_organisation text, p_credentials text, p_experience text, p_evidence text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_role is null or p_role not in ('scout', 'assessor') then raise exception 'Choose scout or assessor access' using errcode = 'P0001'; end if;
  if private.is_minor(auth.uid()) then raise exception 'You must be 18 or older to apply' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_evidence), 0) not between 1 and 5 then raise exception 'Attach between one and five credential documents' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_sports), 0) not between 1 and 10 then raise exception 'Choose between one and ten sports' using errcode = 'P0001'; end if;
  if char_length(coalesce(trim(p_credentials), '')) not between 20 and 2000 or char_length(coalesce(trim(p_experience), '')) not between 20 and 2000 then
    raise exception 'Describe your credentials and experience in at least 20 characters each' using errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(p_evidence) e where not exists (select 1 from public.member_documents d where d.path = e and d.user_id = auth.uid())) then
    raise exception 'Evidence must be one of your own documents' using errcode = '42501';
  end if;
  begin
    insert into public.talent_access_applications (user_id, role, sports, organisation_name, credentials, experience)
    values (auth.uid(), p_role, p_sports, nullif(trim(p_organisation), ''), trim(p_credentials), trim(p_experience)) returning id into v_id;
  exception when unique_violation then
    raise exception 'You already have an application under review' using errcode = 'P0001';
  end;
  perform private.submit_verification(p_role, v_id::text,
    case p_role when 'scout' then 'Scout access' else 'Assessor access' end || ': ' || left(array_to_string(p_sports, ', '), 150),
    'Credentials:' || chr(10) || trim(p_credentials) || chr(10) || chr(10) || 'Experience:' || chr(10) || left(trim(p_experience), 1900)
      || coalesce(chr(10) || 'Organisation: ' || nullif(trim(p_organisation), ''), ''), p_evidence);
  return v_id;
end $$;

create function private.apply_talent_access_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_until date;
begin
  if new.subject_type not in ('scout', 'assessor') or new.status = old.status then return null; end if;
  -- Access is never open-ended: one year unless the reviewer sets a date.
  v_until := coalesce(new.expires_at, (current_date + interval '1 year')::date);
  update public.talent_access_applications set status = new.status, valid_until = case when new.status = 'verified' then v_until else valid_until end
  where id::text = new.subject_id and user_id = new.requester_id and role = new.subject_type;
  if not found then return null; end if;
  if new.status = 'verified' then
    insert into public.platform_roles (user_id, role, granted_by, expires_at)
    values (new.requester_id, new.subject_type, new.decided_by, (v_until + 1)::timestamp at time zone 'Asia/Kolkata')
    on conflict (user_id, role) do update set granted_by = excluded.granted_by, expires_at = excluded.expires_at;
    perform private.log_audit('role.granted', 'platform_role', new.requester_id::text, null, null, jsonb_build_object('role', new.subject_type, 'until', v_until));
  elsif old.status = 'verified' and not exists (select 1 from public.talent_access_applications
      where user_id = new.requester_id and role = new.subject_type and status = 'verified') then
    delete from public.platform_roles where user_id = new.requester_id and role = new.subject_type;
    perform private.log_audit('role.removed', 'platform_role', new.requester_id::text, null, new.decision_reason, jsonb_build_object('role', new.subject_type));
  end if;
  return null;
end $$;
revoke all on function private.apply_talent_access_decision() from public;
create trigger talent_access_decision after update of status on public.verification_requests
  for each row execute function private.apply_talent_access_decision();

-- ---------------------------------------------------------------------------
-- Athlete controls
-- ---------------------------------------------------------------------------
create function public.save_talent_discovery(p_user uuid, p_discoverable boolean, p_availability text[], p_available_from date, p_note text,
  p_show_results boolean, p_show_assessments boolean, p_show_videos boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := coalesce(p_user, auth.uid());
begin
  if auth.uid() is null or not private.is_self_or_guardian(v_user) then raise exception 'Not permitted' using errcode = '42501'; end if;
  if p_discoverable then
    if not exists (select 1 from public.athlete_profiles where user_id = v_user and profile_status = 'submitted') then
      raise exception 'Finish your athlete registration before opening your profile to scouts.' using errcode = 'P0001';
    end if;
    perform private.raise_if_no_scout_consent(v_user);
    if p_show_videos and not private.has_consent(v_user, 'media') then
      raise exception 'A guardian needs to give consent for photos and video before videos can be shown.' using errcode = 'P0001';
    end if;
  end if;
  if p_note ~ '[0-9][0-9 -]{7,}' or p_note ~ '@' then
    raise exception 'Leave phone numbers and email addresses out of your note. Scouts contact you through SportFo.' using errcode = 'P0001';
  end if;
  insert into public.talent_discovery_settings (user_id, is_discoverable, availability, available_from, note, show_results, show_assessments, show_videos)
  values (v_user, coalesce(p_discoverable, false), coalesce(p_availability, '{}'), p_available_from, nullif(trim(p_note), ''),
    coalesce(p_show_results, false), coalesce(p_show_assessments, false), coalesce(p_show_videos, false))
  on conflict (user_id) do update set is_discoverable = excluded.is_discoverable, availability = excluded.availability,
    available_from = excluded.available_from, note = excluded.note, show_results = excluded.show_results,
    show_assessments = excluded.show_assessments, show_videos = excluded.show_videos;
  perform private.log_audit(case when p_discoverable then 'talent.discovery_on' else 'talent.discovery_off' end, 'member', v_user::text);
end $$;

-- When the last guardian consent for scouting goes, scouting stops at once.
create function private.stop_scouting_on_withdrawal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_child uuid; e record;
begin
  v_child := new.child_user_id;
  if private.has_consent(v_child, 'scout_discovery') then return null; end if;
  update public.talent_discovery_settings set is_discoverable = false where user_id = v_child and is_discoverable;
  for e in select * from public.talent_pipeline_entries where athlete_user_id = v_child and stage <> 'outcome' for update loop
    perform private.close_invitation(i.id, 'cancelled') from public.talent_invitations i where i.entry_id = e.id and i.status in ('pending', 'accepted');
    update public.talent_pipeline_entries set stage = 'outcome', outcome = 'withdrawn' where id = e.id;
    perform private.pipeline_event(e.id, 'stage', e.stage, 'outcome', 'A guardian withdrew consent for scouting.');
    update public.talent_assessments set status = 'cancelled' where entry_id = e.id and status = 'assigned';
  end loop;
  update public.talent_development_plans set status = 'ended' where athlete_user_id = v_child and status in ('proposed', 'active');
  return null;
end $$;
revoke all on function private.stop_scouting_on_withdrawal() from public;
create trigger talent_consent_withdrawn after update of status on public.guardian_consents
  for each row when (new.purpose = 'scout_discovery' and new.status = 'withdrawn') execute function private.stop_scouting_on_withdrawal();
create trigger talent_guardian_removed after update of status on public.guardian_links
  for each row when (old.status = 'verified' and new.status <> 'verified') execute function private.stop_scouting_on_withdrawal();

-- ---------------------------------------------------------------------------
-- Search and profile review
-- ---------------------------------------------------------------------------
create function private.age_band(p_dob date) returns text language sql stable set search_path = '' as $$
  select case when p_dob is null then null
    when p_dob > (current_date - interval '14 years')::date then 'under_14'
    when p_dob > (current_date - interval '18 years')::date then '14_17'
    when p_dob > (current_date - interval '22 years')::date then '18_21'
    when p_dob > (current_date - interval '26 years')::date then '22_25' else '26_plus' end;
$$;

create function private.assert_can_scout(p_org uuid, p_purpose text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_org is null then
    if not private.has_platform_role('scout') then raise exception 'Approved scout access is needed to search for athletes.' using errcode = '42501'; end if;
  elsif not private.can_manage_talent(p_org, null) then
    raise exception 'Only recruiters and managers of a verified organisation can search on its behalf.' using errcode = '42501';
  end if;
  if p_purpose is null or p_purpose not in ('trial_selection', 'team_recruitment', 'scholarship', 'development_programme') then
    raise exception 'State why you are searching. Athletes can see this reason.' using errcode = 'P0001';
  end if;
end $$;
revoke all on function private.age_band(date), private.assert_can_scout(uuid, text) from public, anon, authenticated;

-- Never returns contact details, a date of birth, a school, or a minor's city.
create function public.search_talent(p_purpose text, p_org uuid default null, p_sports text[] default null, p_category text default null,
  p_state text default null, p_level text default null, p_age_band text default null, p_availability text default null,
  p_verified_only boolean default false, p_sort text default 'recent', p_limit int default 20, p_offset int default 0)
returns table (athlete_user_id uuid, sport text, discipline text, competition_level text, state text, city text, age_band text,
  availability text[], available_from date, verified_results int, updated_at timestamptz, total_count bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_filters jsonb; v_scout boolean := private.has_platform_role('scout');
begin
  perform private.assert_can_scout(p_org, p_purpose);
  if (select count(*) from public.talent_searches where searcher_id = auth.uid() and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'You have searched a lot in the last hour. Please try again later.' using errcode = 'P0001';
  end if;
  v_filters := jsonb_strip_nulls(jsonb_build_object('sports', case when p_category is null then to_jsonb(p_sports) end, 'category', p_category, 'state', p_state, 'level', p_level,
    'age_band', p_age_band, 'availability', p_availability, 'verified_only', nullif(p_verified_only, false)));
  -- Paging or re-sorting the same search is one search, not several.
  if not exists (select 1 from public.talent_searches s where s.searcher_id = auth.uid() and s.org_id is not distinct from p_org
      and s.purpose = p_purpose and s.filters = v_filters and s.created_at > now() - interval '1 hour') then
    insert into public.talent_searches (searcher_id, org_id, purpose, filters) values (auth.uid(), p_org, p_purpose, v_filters);
  end if;
  return query
  with found as (
    select p.user_id, s.primary_sport, s.sport_discipline, s.competition_level, p.state,
      case when private.is_minor(p.user_id) then null else p.city end as city, private.age_band(p.date_of_birth) as band,
      d.availability, d.available_from,
      case when d.show_results then (select count(*)::int from public.athlete_achievements a where a.athlete_profile_id = p.id and a.verification_status = 'verified') else 0 end as verified_results,
      d.updated_at,
      -- A masked junior must not be placed by the name we are hiding.
      case when private.has_consent(p.user_id, 'profile_visibility') then lower(coalesce(p.full_name, '')) else 'junior member' end as sort_name
    from public.talent_discovery_settings d join public.athlete_profiles p on p.user_id = d.user_id
    left join lateral (select x.* from public.athlete_sports x where x.athlete_profile_id = p.id order by x.created_at limit 1) s on true
    where d.is_discoverable and p.profile_status = 'submitted' and p.user_id <> auth.uid()
      and private.has_consent(p.user_id, 'scout_discovery') and (v_scout or not private.is_minor(p.user_id))
      and ((p_sports is null and p_category is null) or s.primary_sport = any (p_sports) or s.secondary_sports && p_sports or s.sport_category = p_category)
      and (p_state is null or p.state = p_state) and (p_level is null or s.competition_level = p_level)
      and (p_age_band is null or private.age_band(p.date_of_birth) = p_age_band)
      and (p_availability is null or p_availability = any (d.availability))
  )
  select f.user_id, f.primary_sport, f.sport_discipline, f.competition_level, f.state, f.city, f.band, f.availability, f.available_from,
    f.verified_results, f.updated_at, count(*) over ()
  from found f where not coalesce(p_verified_only, false) or f.verified_results > 0
  order by case when p_sort = 'name' then f.sort_name end, f.updated_at desc, f.user_id
  limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0);
end $$;

create function private.assessment_card(a public.talent_assessments) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'assessed_on', a.assessed_on, 'rubric', r.name, 'version', v.version, 'criteria', v.criteria, 'ratings', a.ratings,
    'context', a.context, 'conditions', a.conditions, 'observations', a.observations, 'evidence', a.evidence, 'limitations', a.limitations,
    'recommendation', a.recommendation, 'assessor_id', a.assessor_id, 'organisation', o.name, 'is_amendment', a.amends_id is not null,
    'conflict_declared', a.conflict_status = 'acknowledged')
  from public.talent_rubric_versions v join public.talent_rubrics r on r.id = v.rubric_id left join public.organisations o on o.id = a.org_id
  where v.id = a.rubric_version_id;
$$;
revoke all on function private.assessment_card(public.talent_assessments) from public, anon, authenticated;

create function public.get_talent_profile(p_athlete uuid, p_purpose text, p_org uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.athlete_profiles; s public.athlete_sports; d public.talent_discovery_settings; v_minor boolean; v_results boolean;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_org is not null and not private.can_view_talent(p_org, null) then raise exception 'Not permitted' using errcode = '42501'; end if;
  if not private.can_review_athlete(p_athlete) then
    raise exception 'This athlete is not open to you. They may have turned off scouting, or a guardian may have withdrawn consent.' using errcode = '42501';
  end if;
  if p_purpose is null or p_purpose not in ('trial_selection', 'team_recruitment', 'scholarship', 'development_programme') then
    raise exception 'State why you are viewing this profile. The athlete can see this reason.' using errcode = 'P0001';
  end if;
  select * into p from public.athlete_profiles where user_id = p_athlete;
  select * into s from public.athlete_sports where athlete_profile_id = p.id order by created_at limit 1;
  select * into d from public.talent_discovery_settings where user_id = p_athlete;
  v_minor := private.is_minor(p_athlete);
  v_results := coalesce(d.show_results, false);
  if not exists (select 1 from public.talent_profile_views where viewer_id = auth.uid() and athlete_user_id = p_athlete
      and org_id is not distinct from p_org and purpose = p_purpose and created_at > now() - interval '12 hours') then
    insert into public.talent_profile_views (viewer_id, athlete_user_id, org_id, purpose) values (auth.uid(), p_athlete, p_org, p_purpose);
  end if;
  return jsonb_build_object(
    'athlete_user_id', p_athlete, 'is_minor', v_minor, 'sport', s.primary_sport, 'discipline', s.sport_discipline, 'position', s.position_role,
    'secondary_sports', s.secondary_sports, 'competition_level', s.competition_level, 'skill_level', s.skill_level,
    'state', p.state, 'city', case when v_minor then null else p.city end, 'age_band', private.age_band(p.date_of_birth),
    'bio', case when v_minor then null else p.short_bio end,
    'availability', coalesce(to_jsonb(d.availability), '[]'::jsonb), 'available_from', d.available_from, 'note', d.note, 'updated_at', d.updated_at,
    'shows_results', v_results, 'shows_assessments', coalesce(d.show_assessments, false), 'shows_videos', coalesce(d.show_videos, false),
    'results', case when v_results then coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'date', a.achievement_date,
        'level', a.certificate_level, 'medal', a.medal_type, 'issuer', a.issuing_organization, 'verified', a.verification_status = 'verified') order by a.achievement_date desc nulls last)
      from public.athlete_achievements a where a.athlete_profile_id = p.id and a.verification_status <> 'rejected'), '[]'::jsonb) else '[]'::jsonb end,
    'assessments', coalesce((select jsonb_agg(private.assessment_card(a) order by a.assessed_on desc, a.submitted_at desc)
      from public.talent_assessments a join public.talent_pipeline_entries e on e.id = a.entry_id
      where a.athlete_user_id = p_athlete and a.status = 'submitted'
        and not exists (select 1 from public.talent_assessments n where n.amends_id = a.id and n.status = 'submitted')
        and (d.show_assessments or private.can_view_talent(e.org_id, e.scout_id))), '[]'::jsonb),
    'videos', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'title', v.title, 'sport', v.sport, 'recorded_on', v.recorded_on) order by v.created_at desc)
      from public.talent_videos v where v.user_id = p_athlete and private.can_view_talent_video(v.id)), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Pipeline
-- ---------------------------------------------------------------------------
create function public.add_to_talent_pipeline(p_athlete uuid, p_purpose text, p_org uuid default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_sport text;
begin
  perform private.assert_can_scout(p_org, p_purpose);
  if not private.can_review_athlete(p_athlete) then raise exception 'This athlete is not open to scouting.' using errcode = '42501'; end if;
  select s.primary_sport into v_sport from public.athlete_sports s join public.athlete_profiles p on p.id = s.athlete_profile_id
    where p.user_id = p_athlete order by s.created_at limit 1;
  if v_sport is null then raise exception 'This athlete has not added a sport yet.' using errcode = 'P0001'; end if;
  begin
    insert into public.talent_pipeline_entries (org_id, scout_id, athlete_user_id, sport, purpose, created_by)
    values (p_org, case when p_org is null then auth.uid() end, p_athlete, v_sport, p_purpose, auth.uid()) returning id into v_id;
  exception when unique_violation then raise exception 'This athlete is already in the pipeline.' using errcode = 'P0001';
  end;
  perform private.pipeline_event(v_id, 'stage', null, 'discovered', p_note);
  perform private.log_audit('talent.pipeline_added', 'talent_entry', v_id::text, p_org);
  return v_id;
end $$;

-- Loads and locks an entry the caller may manage.
create function private.lock_talent_entry(p_entry uuid) returns public.talent_pipeline_entries
language plpgsql security definer set search_path = '' as $$
declare e public.talent_pipeline_entries;
begin
  select * into e from public.talent_pipeline_entries where id = p_entry for update;
  if not found or not private.can_view_talent(e.org_id, e.scout_id) then raise exception 'Pipeline entry not found' using errcode = 'P0002'; end if;
  if not private.can_manage_talent(e.org_id, e.scout_id) then
    raise exception 'Only recruiters and managers of a verified organisation can change this pipeline.' using errcode = '42501';
  end if;
  return e;
end $$;
revoke all on function private.lock_talent_entry(uuid) from public, anon, authenticated;

create function public.move_talent_entry(p_entry uuid, p_stage text, p_outcome text default null, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.talent_pipeline_entries; i public.talent_invitations;
begin
  e := private.lock_talent_entry(p_entry);
  if e.stage = 'outcome' then raise exception 'This entry is closed. Add the athlete again to start a new one.' using errcode = 'P0001'; end if;
  if p_stage is null or p_stage = e.stage or p_stage not in ('discovered', 'reviewed', 'assessed', 'shortlisted', 'outcome') then
    raise exception '%', case when p_stage = 'invited' then 'Send an invitation to move an athlete to Invited.' else 'Choose a different stage.' end using errcode = 'P0001';
  end if;
  select * into i from public.talent_invitations where entry_id = e.id and status in ('pending', 'accepted') for update;
  if p_stage = 'outcome' then
    if p_outcome is null or p_outcome not in ('selected', 'not_selected', 'withdrawn') then raise exception 'Choose an outcome.' using errcode = 'P0001'; end if;
    if p_outcome = 'selected' and i.status is distinct from 'accepted' then
      raise exception 'An athlete can be selected only after they accept an invitation.' using errcode = 'P0001';
    end if;
    if i.id is not null then
      update public.talent_invitations set outcome = p_outcome where id = i.id;
      if p_outcome = 'withdrawn' or i.status = 'pending' then perform private.close_invitation(i.id, 'cancelled');
      elsif p_outcome = 'not_selected' and private.is_minor(e.athlete_user_id) then
        update public.contact_grants set revoked_at = now() where context_type = 'talent' and context_id = i.id and revoked_at is null;
      end if;
      perform private.notify_athlete(e.athlete_user_id,
        case p_outcome when 'selected' then 'You have been selected' when 'not_selected' then 'An outcome was recorded for your trial' else 'An invitation was withdrawn' end,
        e.sport, '/workspace/talent/invitations/' || i.id);
    end if;
    update public.talent_assessments set status = 'cancelled' where entry_id = e.id and status = 'assigned' and amends_id is null;
  else
    perform private.raise_if_no_scout_consent(e.athlete_user_id);
    if i.id is not null then raise exception 'Cancel the invitation before moving this athlete back.' using errcode = 'P0001'; end if;
    if p_stage = 'assessed' and not exists (select 1 from public.talent_assessments where entry_id = e.id and status = 'submitted') then
      raise exception 'An athlete moves to Assessed once an assessment has been submitted.' using errcode = 'P0001';
    end if;
  end if;
  update public.talent_pipeline_entries set stage = p_stage, outcome = case when p_stage = 'outcome' then p_outcome end where id = e.id;
  perform private.pipeline_event(e.id, 'stage', e.stage, p_stage, p_note);
  perform private.log_audit('talent.stage_changed', 'talent_entry', e.id::text, e.org_id, null, jsonb_build_object('from', e.stage, 'to', p_stage, 'outcome', p_outcome));
end $$;

create function public.add_talent_note(p_entry uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.talent_pipeline_entries;
begin
  select * into e from public.talent_pipeline_entries where id = p_entry;
  if not found or not private.can_view_talent(e.org_id, e.scout_id) then raise exception 'Pipeline entry not found' using errcode = 'P0002'; end if;
  if char_length(coalesce(trim(p_note), '')) not between 2 and 2000 then raise exception 'Write a note of up to 2,000 characters.' using errcode = 'P0001'; end if;
  perform private.pipeline_event(e.id, 'note', null, null, p_note);
end $$;

create function public.invite_talent(p_entry uuid, p_message text, p_respond_by date, p_trial_at timestamptz default null, p_location text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e public.talent_pipeline_entries; v_id uuid; v_from text;
begin
  e := private.lock_talent_entry(p_entry);
  if e.stage not in ('shortlisted', 'invited') then raise exception 'Shortlist the athlete before inviting them.' using errcode = 'P0001'; end if;
  perform private.raise_if_no_scout_consent(e.athlete_user_id);
  if not private.can_review_athlete(e.athlete_user_id) then raise exception 'This athlete is no longer open to scouting.' using errcode = 'P0001'; end if;
  if char_length(coalesce(trim(p_message), '')) not between 10 and 2000 then raise exception 'Write a message of at least 10 characters.' using errcode = 'P0001'; end if;
  if p_respond_by is null or p_respond_by < (now() at time zone 'Asia/Kolkata')::date then raise exception 'Choose a reply date that is not in the past.' using errcode = 'P0001'; end if;
  if p_trial_at is not null and p_trial_at <= now() then raise exception 'Choose a trial date in the future.' using errcode = 'P0001'; end if;
  if p_trial_at is not null and coalesce(trim(p_location), '') = '' then raise exception 'Say where the trial takes place.' using errcode = 'P0001'; end if;
  update public.talent_invitations set status = 'expired' where entry_id = e.id and status = 'pending' and respond_by < (now() at time zone 'Asia/Kolkata')::date;
  begin
    insert into public.talent_invitations (entry_id, athlete_user_id, org_id, invited_by, sport, message, trial_at, trial_location, respond_by)
    values (e.id, e.athlete_user_id, e.org_id, auth.uid(), e.sport, trim(p_message), p_trial_at, nullif(trim(p_location), ''), p_respond_by) returning id into v_id;
  exception when unique_violation then raise exception 'There is already an open invitation for this athlete.' using errcode = 'P0001';
  end;
  v_from := e.stage;
  update public.talent_pipeline_entries set stage = 'invited' where id = e.id;
  perform private.pipeline_event(e.id, 'invitation', v_from, 'invited', 'Invitation sent');
  perform private.log_audit('talent.invited', 'talent_invitation', v_id::text, e.org_id);
  perform private.notify_athlete(e.athlete_user_id, 'You have a talent invitation',
    coalesce((select name from public.organisations where id = e.org_id), 'A verified scout') || ' · ' || e.sport, '/workspace/talent/invitations/' || v_id);
  return v_id;
end $$;

create function public.cancel_talent_invitation(p_invitation uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.talent_invitations; e public.talent_pipeline_entries;
begin
  select * into i from public.talent_invitations where id = p_invitation;
  if not found then raise exception 'Invitation not found' using errcode = 'P0002'; end if;
  e := private.lock_talent_entry(i.entry_id);
  select * into i from public.talent_invitations where id = p_invitation for update;
  if i.status not in ('pending', 'accepted') or e.stage = 'outcome' then raise exception 'This invitation is already closed.' using errcode = 'P0001'; end if;
  if char_length(coalesce(trim(p_reason), '')) not between 5 and 1000 then raise exception 'Give a short reason. The athlete will see it.' using errcode = 'P0001'; end if;
  perform private.close_invitation(i.id, 'cancelled');
  update public.talent_invitations set response_note = trim(p_reason) where id = i.id;
  update public.talent_pipeline_entries set stage = 'shortlisted' where id = e.id;
  perform private.pipeline_event(e.id, 'invitation', 'invited', 'shortlisted', 'Invitation cancelled: ' || trim(p_reason));
  perform private.log_audit('talent.invitation_cancelled', 'talent_invitation', i.id::text, i.org_id, p_reason);
  perform private.notify_athlete(i.athlete_user_id, 'An invitation was cancelled', trim(p_reason), '/workspace/talent/invitations/' || i.id);
end $$;

-- An adult answers alone. For a minor both the athlete and a verified
-- guardian must say yes; either can say no.
create function public.respond_talent_invitation(p_invitation uuid, p_accept boolean, p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.talent_invitations; v_minor boolean; v_self boolean; v_title text; v_href text; v_status text;
begin
  -- Entry first, then invitation: the same order as the scout-side RPCs.
  perform 1 from public.talent_pipeline_entries e join public.talent_invitations x on x.entry_id = e.id where x.id = p_invitation for update of e;
  select * into i from public.talent_invitations where id = p_invitation for update;
  if not found or auth.uid() is null or not private.is_self_or_guardian(i.athlete_user_id) then raise exception 'Invitation not found' using errcode = 'P0002'; end if;
  v_minor := private.is_minor(i.athlete_user_id);
  v_self := i.athlete_user_id = auth.uid();
  if not v_self and not v_minor then raise exception 'This athlete is an adult and answers their own invitations.' using errcode = '42501'; end if;
  if i.status <> 'pending' then raise exception 'This invitation has already been answered or closed.' using errcode = 'P0001'; end if;
  if i.respond_by < (now() at time zone 'Asia/Kolkata')::date then raise exception 'The reply date for this invitation has passed.' using errcode = 'P0001'; end if;
  if p_accept is null then raise exception 'Choose accept or decline.' using errcode = 'P0001'; end if;
  if char_length(p_note) > 1000 then raise exception 'Keep your note under 1,000 characters.' using errcode = 'P0001'; end if;
  if p_accept then
    perform private.raise_if_no_scout_consent(i.athlete_user_id);
    update public.talent_invitations set
      athlete_accepted_at = case when v_self then now() else athlete_accepted_at end,
      guardian_id = case when v_self then guardian_id else auth.uid() end,
      guardian_approved_at = case when v_self then guardian_approved_at else now() end,
      response_note = coalesce(nullif(trim(p_note), ''), response_note)
    where id = i.id returning * into i;
    if i.athlete_accepted_at is null or (v_minor and i.guardian_approved_at is null) then
      perform private.log_audit('talent.invitation_part_accepted', 'talent_invitation', i.id::text, i.org_id);
      return 'pending';
    end if;
    v_status := 'accepted';
  else v_status := 'declined';
  end if;
  update public.talent_invitations set status = v_status, responded_at = now(), response_note = coalesce(nullif(trim(p_note), ''), response_note)
  where id = i.id returning * into i;
  v_title := coalesce((select name from public.organisations where id = i.org_id), 'Scout') || ': ' || i.sport;
  if p_accept then
    -- For a minor the conversation is with the guardian; the junior joins
    -- only where messaging consent exists.
    if v_minor then perform private.grant_contact(i.invited_by, i.guardian_id, 'talent', i.id, v_title); end if;
    if private.has_consent(i.athlete_user_id, 'messaging') then perform private.grant_contact(i.invited_by, i.athlete_user_id, 'talent', i.id, v_title); end if;
    if i.trial_at is not null then
      perform private.set_calendar_entry(i.athlete_user_id, 'talent', i.id, 'Trial, ' || v_title, i.trial_at, null, false, i.trial_location, '/workspace/talent/invitations/' || i.id);
      if i.invited_by is not null then
        perform private.set_calendar_entry(i.invited_by, 'talent', i.id, 'Trial, ' || i.sport, i.trial_at, null, false, i.trial_location, '/workspace/talent/invitations/' || i.id);
      end if;
    end if;
  end if;
  perform private.pipeline_event(i.entry_id, 'invitation', null, null, case when p_accept then 'Invitation accepted' else 'Invitation declined' end);
  perform private.log_audit('talent.invitation_' || v_status, 'talent_invitation', i.id::text, i.org_id);
  v_href := '/workspace/talent/invitations/' || i.id;
  perform private.notify(i.invited_by, 'talent', case when p_accept then 'Invitation accepted' else 'Invitation declined' end, i.sport, v_href);
  return v_status;
end $$;

-- ---------------------------------------------------------------------------
-- Rubrics
-- ---------------------------------------------------------------------------
create function private.clean_rubric_criteria(p jsonb) returns jsonb
language plpgsql set search_path = '' as $$
declare c jsonb; l jsonb; v_levels jsonb; v_out jsonb := '[]'::jsonb; v_key text; v_keys text[] := '{}';
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) not between 1 and 12 then raise exception 'Add between one and twelve criteria.' using errcode = 'P0001'; end if;
  for c in select * from jsonb_array_elements(p) loop
    if char_length(coalesce(trim(c ->> 'name'), '')) not between 2 and 80 then raise exception 'Give every criterion a name of 2 to 80 characters.' using errcode = 'P0001'; end if;
    if jsonb_typeof(c -> 'levels') is distinct from 'array' or jsonb_array_length(c -> 'levels') not between 2 and 6 then
      raise exception 'Describe between two and six levels for "%".', trim(c ->> 'name') using errcode = 'P0001';
    end if;
    v_levels := '[]'::jsonb;
    for l in select * from jsonb_array_elements(c -> 'levels') loop
      if char_length(coalesce(trim(l ->> 'label'), '')) not between 2 and 40 or char_length(coalesce(trim(l ->> 'description'), '')) not between 5 and 400 then
        raise exception 'Every level of "%" needs a name and a description of what you would see.', trim(c ->> 'name') using errcode = 'P0001';
      end if;
      v_levels := v_levels || jsonb_build_object('label', trim(l ->> 'label'), 'description', trim(l ->> 'description'));
    end loop;
    v_key := c ->> 'key';
    if v_key is null or v_key !~ '^[a-z0-9]{4,20}$' or v_key = any (v_keys) then v_key := substr(md5(gen_random_uuid()::text), 1, 10); end if;
    v_keys := v_keys || v_key;
    v_out := v_out || jsonb_build_object('key', v_key, 'name', trim(c ->> 'name'), 'description', left(coalesce(trim(c ->> 'description'), ''), 400), 'levels', v_levels);
  end loop;
  return v_out;
end $$;
revoke all on function private.clean_rubric_criteria(jsonb) from public, anon, authenticated;

create function public.save_talent_rubric(p_rubric uuid, p_org uuid, p_name text, p_sport text, p_description text, p_criteria jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.talent_rubrics; v public.talent_rubric_versions; v_id uuid := p_rubric; v_criteria jsonb;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if char_length(coalesce(trim(p_name), '')) not between 3 and 120 then raise exception 'Give the rubric a name of 3 to 120 characters.' using errcode = 'P0001'; end if;
  v_criteria := private.clean_rubric_criteria(p_criteria);
  if v_id is null then
    if not private.can_manage_talent(p_org, case when p_org is null then auth.uid() end) then raise exception 'Not permitted' using errcode = '42501'; end if;
    if char_length(coalesce(trim(p_sport), '')) not between 1 and 80 then raise exception 'Choose a sport.' using errcode = 'P0001'; end if;
    insert into public.talent_rubrics (org_id, owner_id, name, sport, description)
    values (p_org, case when p_org is null then auth.uid() end, trim(p_name), trim(p_sport), nullif(trim(p_description), '')) returning id into v_id;
    insert into public.talent_rubric_versions (rubric_id, version, criteria, created_by) values (v_id, 1, v_criteria, auth.uid());
    perform private.log_audit('talent.rubric_created', 'talent_rubric', v_id::text, p_org);
    return v_id;
  end if;
  select * into r from public.talent_rubrics where id = v_id for update;
  if not found or not private.can_manage_talent(r.org_id, r.owner_id) then raise exception 'Rubric not found' using errcode = 'P0002'; end if;
  if r.status = 'archived' then raise exception 'Restore this rubric before editing it.' using errcode = 'P0001'; end if;
  -- The sport is fixed: changing it would make earlier assessments misleading.
  update public.talent_rubrics set name = trim(p_name), description = nullif(trim(p_description), '') where id = v_id;
  select * into v from public.talent_rubric_versions where rubric_id = v_id order by version desc limit 1;
  if v.criteria = v_criteria then return v_id; end if;
  if exists (select 1 from public.talent_assessments where rubric_version_id = v.id) then
    insert into public.talent_rubric_versions (rubric_id, version, criteria, created_by) values (v_id, v.version + 1, v_criteria, auth.uid());
    perform private.log_audit('talent.rubric_versioned', 'talent_rubric', v_id::text, r.org_id, null, jsonb_build_object('version', v.version + 1));
  else
    update public.talent_rubric_versions set criteria = v_criteria where id = v.id;
  end if;
  return v_id;
end $$;

create function public.set_talent_rubric_archived(p_rubric uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.talent_rubrics;
begin
  select * into r from public.talent_rubrics where id = p_rubric for update;
  if not found or not private.can_manage_talent(r.org_id, r.owner_id) then raise exception 'Rubric not found' using errcode = 'P0002'; end if;
  update public.talent_rubrics set status = case when p_archived then 'archived' else 'active' end where id = p_rubric;
  perform private.log_audit('talent.rubric_' || case when p_archived then 'archived' else 'restored' end, 'talent_rubric', p_rubric::text, r.org_id);
end $$;

-- A version that an assessment relies on can never be rewritten.
create function private.protect_rubric_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.criteria is distinct from old.criteria and exists (select 1 from public.talent_assessments where rubric_version_id = old.id) then
    raise exception 'This rubric version is already in use' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.protect_rubric_version() from public;
create trigger talent_rubric_version_frozen before update on public.talent_rubric_versions for each row execute function private.protect_rubric_version();

-- ---------------------------------------------------------------------------
-- Assessments
-- ---------------------------------------------------------------------------
create function private.protect_submitted_assessment() returns trigger
language plpgsql set search_path = '' as $$
-- Account deletion may still clear these references.
declare v_people text[] := array['assessor_id', 'assigned_by', 'conflict_reviewed_by', 'updated_at'];
begin
  if old.status = 'submitted' and ((to_jsonb(new) - v_people) is distinct from (to_jsonb(old) - v_people)
      or (new.assessor_id is distinct from old.assessor_id and new.assessor_id is not null)) then
    raise exception 'A submitted assessment cannot be changed. Start a correction instead.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.protect_submitted_assessment() from public;
create trigger talent_assessment_immutable before update on public.talent_assessments for each row execute function private.protect_submitted_assessment();

-- Resolves a person who may independently assess this athlete.
create function private.resolve_assessor(p_assessor uuid, p_sportfo_id text, p_athlete uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := p_assessor;
begin
  if coalesce(trim(p_sportfo_id), '') <> '' then select user_id into v from public.sportfo_users where sportfo_id = upper(trim(p_sportfo_id)); end if;
  if v is null or not private.user_has_platform_role(v, 'assessor') then raise exception 'Choose someone with approved assessor access.' using errcode = 'P0001'; end if;
  if v = p_athlete or exists (select 1 from public.guardian_links where child_user_id = p_athlete and guardian_user_id = v and status = 'verified') then
    raise exception 'An athlete or their guardian cannot assess them.' using errcode = 'P0001';
  end if;
  return v;
end $$;
revoke all on function private.resolve_assessor(uuid, text, uuid) from public, anon, authenticated;

create function public.list_talent_assessors(p_org uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.user_id from public.organisation_members m
  where private.can_manage_talent(p_org, null) and m.org_id = p_org and m.status = 'active' and private.user_has_platform_role(m.user_id, 'assessor');
$$;

create function public.assign_talent_assessment(p_entry uuid, p_rubric uuid, p_assessor uuid default null, p_sportfo_id text default null, p_due_on date default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e public.talent_pipeline_entries; r public.talent_rubrics; v_version uuid; v_assessor uuid; v_id uuid;
begin
  e := private.lock_talent_entry(p_entry);
  if e.stage = 'outcome' then raise exception 'This entry is closed.' using errcode = 'P0001'; end if;
  perform private.raise_if_no_scout_consent(e.athlete_user_id);
  if not private.can_review_athlete(e.athlete_user_id) then raise exception 'This athlete is no longer open to scouting.' using errcode = 'P0001'; end if;
  -- Shared lock: an edit that is under way finishes before we pin a version.
  select * into r from public.talent_rubrics where id = p_rubric for share;
  if not found or r.status <> 'active' or r.org_id is distinct from e.org_id or r.owner_id is distinct from e.scout_id then raise exception 'Choose one of your active rubrics.' using errcode = 'P0001'; end if;
  if lower(r.sport) <> lower(e.sport) then raise exception 'Use a rubric written for %.', e.sport using errcode = 'P0001'; end if;
  if p_due_on < (now() at time zone 'Asia/Kolkata')::date then raise exception 'Choose a due date that is not in the past.' using errcode = 'P0001'; end if;
  v_assessor := private.resolve_assessor(p_assessor, p_sportfo_id, e.athlete_user_id);
  if exists (select 1 from public.talent_assessments where entry_id = e.id and assessor_id = v_assessor and status = 'assigned') then
    raise exception 'This assessor already has an open assessment for this athlete.' using errcode = 'P0001';
  end if;
  select id into v_version from public.talent_rubric_versions where rubric_id = r.id order by version desc limit 1;
  insert into public.talent_assessments (entry_id, org_id, athlete_user_id, assessor_id, assigned_by, rubric_version_id, sport, due_on)
  values (e.id, e.org_id, e.athlete_user_id, v_assessor, auth.uid(), v_version, e.sport, p_due_on) returning id into v_id;
  perform private.pipeline_event(e.id, 'assessment', null, null, 'Assessment assigned: ' || r.name);
  perform private.log_audit('talent.assessment_assigned', 'talent_assessment', v_id::text, e.org_id);
  perform private.notify(v_assessor, 'talent', 'You have an assessment to complete', r.name, '/workspace/talent/assessments/' || v_id);
  return v_id;
end $$;

create function public.cancel_talent_assessment(p_assessment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.talent_assessments; e public.talent_pipeline_entries;
begin
  select * into a from public.talent_assessments where id = p_assessment for update;
  if not found then raise exception 'Assessment not found' using errcode = 'P0002'; end if;
  select * into e from public.talent_pipeline_entries where id = a.entry_id;
  if not private.can_manage_talent(e.org_id, e.scout_id) then raise exception 'Not permitted' using errcode = '42501'; end if;
  if a.status <> 'assigned' then raise exception 'Only an open assessment can be cancelled.' using errcode = 'P0001'; end if;
  update public.talent_assessments set status = 'cancelled' where id = a.id;
  perform private.pipeline_event(a.entry_id, 'assessment', null, null, 'Assessment cancelled');
  perform private.log_audit('talent.assessment_cancelled', 'talent_assessment', a.id::text, a.org_id);
  if a.assessor_id is distinct from auth.uid() then perform private.notify(a.assessor_id, 'talent', 'An assessment was cancelled', a.sport, '/workspace/talent/assessments'); end if;
end $$;

create function private.lock_own_assessment(p_assessment uuid) returns public.talent_assessments
language plpgsql security definer set search_path = '' as $$
declare a public.talent_assessments;
begin
  -- Entry first, like every scout-side RPC, so the two can't deadlock.
  perform 1 from public.talent_pipeline_entries e join public.talent_assessments x on x.entry_id = e.id where x.id = p_assessment for update of e;
  select * into a from public.talent_assessments where id = p_assessment for update;
  if not found or a.assessor_id is distinct from auth.uid() then raise exception 'Assessment not found' using errcode = 'P0002'; end if;
  if not private.user_has_platform_role(auth.uid(), 'assessor') then raise exception 'Your assessor access is no longer active.' using errcode = '42501'; end if;
  perform private.raise_if_no_scout_consent(a.athlete_user_id);
  if a.status <> 'assigned' then raise exception 'This assessment is closed. Start a correction instead.' using errcode = 'P0001'; end if;
  return a;
end $$;
revoke all on function private.lock_own_assessment(uuid) from public, anon, authenticated;

create function public.declare_talent_conflict(p_assessment uuid, p_has_conflict boolean, p_details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.talent_assessments;
begin
  a := private.lock_own_assessment(p_assessment);
  if p_has_conflict is null then raise exception 'Say whether you have a conflict of interest.' using errcode = 'P0001'; end if;
  if a.conflict_status in ('declared', 'acknowledged') then raise exception 'You have already declared a conflict. An organisation manager decides what happens next.' using errcode = 'P0001'; end if;
  if p_has_conflict and char_length(coalesce(trim(p_details), '')) not between 10 and 1000 then raise exception 'Describe the conflict in at least 10 characters.' using errcode = 'P0001'; end if;
  update public.talent_assessments set conflict_status = case when p_has_conflict then 'declared' else 'none' end,
    conflict_details = case when p_has_conflict then trim(p_details) end where id = a.id;
  perform private.log_audit('talent.conflict_' || case when p_has_conflict then 'declared' else 'none' end, 'talent_assessment', a.id::text, a.org_id);
  if p_has_conflict then
    if a.org_id is not null then
      perform private.notify_org(a.org_id, array['owner', 'admin'], 'talent', 'An assessor declared a conflict of interest', a.sport, '/workspace/talent/assessments/' || a.id);
    else perform private.notify(a.assigned_by, 'talent', 'An assessor declared a conflict of interest', a.sport, '/workspace/talent/assessments/' || a.id);
    end if;
  end if;
end $$;

-- Governance decisions sit with an organisation manager, or with the
-- individual scout who assigned the work, and never with the assessor.
create function private.can_govern_assessment(a public.talent_assessments) returns boolean
language sql stable security definer set search_path = '' as $$
  select a.assessor_id is distinct from (select auth.uid()) and case when a.org_id is not null
    then private.has_org_role(a.org_id, array['owner', 'admin']) and private.is_org_verified(a.org_id)
    else exists (select 1 from public.talent_pipeline_entries e where e.id = a.entry_id and private.can_manage_talent(null, e.scout_id)) end;
$$;
revoke all on function private.can_govern_assessment(public.talent_assessments) from public, anon, authenticated;

create function public.can_govern_talent_assessment(p_assessment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select private.can_govern_assessment(a) from public.talent_assessments a where a.id = p_assessment), false);
$$;

create function public.resolve_talent_conflict(p_assessment uuid, p_acknowledge boolean, p_note text, p_assessor uuid default null, p_sportfo_id text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.talent_assessments; v_new uuid;
begin
  select * into a from public.talent_assessments where id = p_assessment for update;
  if not found or not private.can_govern_assessment(a) then raise exception 'Not permitted' using errcode = '42501'; end if;
  if a.status <> 'assigned' or a.conflict_status <> 'declared' then raise exception 'There is no open conflict to decide.' using errcode = 'P0001'; end if;
  if char_length(coalesce(trim(p_note), '')) not between 5 and 1000 then raise exception 'Record why you made this decision.' using errcode = 'P0001'; end if;
  if p_acknowledge then
    update public.talent_assessments set conflict_status = 'acknowledged', conflict_reviewed_by = auth.uid(), conflict_review_note = trim(p_note) where id = a.id;
    perform private.notify(a.assessor_id, 'talent', 'You can continue your assessment', trim(p_note), '/workspace/talent/assessments/' || a.id);
  else
    v_new := private.resolve_assessor(p_assessor, p_sportfo_id, a.athlete_user_id);
    if v_new = a.assessor_id then raise exception 'Choose a different assessor.' using errcode = 'P0001'; end if;
    update public.talent_assessments set assessor_id = v_new, conflict_status = 'undeclared', conflict_details = null, ratings = '{}'::jsonb, observations = null,
      evidence = null, limitations = null, recommendation = null, context = null, conditions = null, assessed_on = null where id = a.id;
    perform private.notify(a.assessor_id, 'talent', 'An assessment was reassigned', trim(p_note), '/workspace/talent/assessments');
    perform private.notify(v_new, 'talent', 'You have an assessment to complete', a.sport, '/workspace/talent/assessments/' || a.id);
  end if;
  perform private.log_audit('talent.conflict_' || case when p_acknowledge then 'acknowledged' else 'reassigned' end, 'talent_assessment', a.id::text, a.org_id, p_note,
    jsonb_build_object('details', a.conflict_details, 'assessor', a.assessor_id));
end $$;

create function public.save_talent_assessment(p_assessment uuid, p_submit boolean, p_assessed_on date, p_context text, p_conditions text, p_ratings jsonb,
  p_observations text, p_evidence text, p_limitations text, p_recommendation text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.talent_assessments; e public.talent_pipeline_entries; v_criteria jsonb; c jsonb; v_rating jsonb; v_clean jsonb := '{}'::jsonb; v_level int; v_rated int := 0;
begin
  a := private.lock_own_assessment(p_assessment);
  if p_assessed_on > (now() at time zone 'Asia/Kolkata')::date then raise exception 'The assessment date cannot be in the future.' using errcode = 'P0001'; end if;
  select criteria into v_criteria from public.talent_rubric_versions where id = a.rubric_version_id;
  for c in select * from jsonb_array_elements(v_criteria) loop
    v_rating := p_ratings -> (c ->> 'key');
    if v_rating is null or jsonb_typeof(v_rating) <> 'object' then continue; end if;
    v_level := null;
    if coalesce(v_rating ->> 'level', '') ~ '^[0-9]$' then v_level := (v_rating ->> 'level')::int; end if;
    if v_level is not null and v_level not between 1 and jsonb_array_length(c -> 'levels') then raise exception 'Choose one of the described levels.' using errcode = 'P0001'; end if;
    if v_level is not null then v_rated := v_rated + 1; end if;
    v_clean := v_clean || jsonb_build_object(c ->> 'key', jsonb_build_object('level', v_level, 'note', left(coalesce(trim(v_rating ->> 'note'), ''), 1000)));
  end loop;
  if p_submit then
    if a.conflict_status not in ('none', 'acknowledged') then
      raise exception '%', case when a.conflict_status = 'declared' then 'A manager needs to review your conflict of interest before you can submit.'
        else 'Declare whether you have a conflict of interest before submitting.' end using errcode = 'P0001';
    end if;
    if p_assessed_on is null then raise exception 'Add the date you made the assessment.' using errcode = 'P0001'; end if;
    if v_rated = 0 then raise exception 'Choose a level for at least one criterion you observed.' using errcode = 'P0001'; end if;
    if char_length(coalesce(trim(p_context), '')) < 3 or char_length(coalesce(trim(p_conditions), '')) < 3 then raise exception 'Describe where you saw the athlete and the conditions.' using errcode = 'P0001'; end if;
    if char_length(coalesce(trim(p_observations), '')) < 20 then raise exception 'Describe what you observed in at least 20 characters.' using errcode = 'P0001'; end if;
    if char_length(coalesce(trim(p_evidence), '')) < 5 then raise exception 'Say what evidence your assessment is based on.' using errcode = 'P0001'; end if;
    if char_length(coalesce(trim(p_limitations), '')) < 10 then raise exception 'State the limitations of this assessment.' using errcode = 'P0001'; end if;
  end if;
  update public.talent_assessments set assessed_on = p_assessed_on, context = nullif(trim(p_context), ''), conditions = nullif(trim(p_conditions), ''), ratings = v_clean,
    observations = nullif(trim(p_observations), ''), evidence = nullif(trim(p_evidence), ''), limitations = nullif(trim(p_limitations), ''),
    recommendation = nullif(trim(p_recommendation), ''), status = case when p_submit then 'submitted' else status end,
    submitted_at = case when p_submit then now() end
  where id = a.id;
  if not p_submit then return; end if;
  select * into e from public.talent_pipeline_entries where id = a.entry_id for update;
  if e.stage in ('discovered', 'reviewed') then
    update public.talent_pipeline_entries set stage = 'assessed' where id = e.id;
    perform private.pipeline_event(e.id, 'stage', e.stage, 'assessed', 'Assessment submitted');
  else perform private.pipeline_event(e.id, 'assessment', null, null, case when a.amends_id is null then 'Assessment submitted' else 'Corrected assessment submitted' end);
  end if;
  perform private.log_audit('talent.assessment_submitted', 'talent_assessment', a.id::text, a.org_id, a.amendment_reason, jsonb_build_object('amends', a.amends_id));
  if a.assigned_by is distinct from auth.uid() then perform private.notify(a.assigned_by, 'talent', 'An assessment was submitted', a.sport, '/workspace/talent/assessments/' || a.id); end if;
  perform private.notify_athlete(a.athlete_user_id, case when a.amends_id is null then 'You have a new assessment' else 'An assessment about you was corrected' end, a.sport, '/workspace/talent/assessments/' || a.id);
end $$;

create function private.create_amendment(a public.talent_assessments, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if a.status <> 'submitted' then raise exception 'Only a submitted assessment can be corrected.' using errcode = 'P0001'; end if;
  if not private.user_has_platform_role(a.assessor_id, 'assessor') then raise exception 'The original assessor no longer has access, so a correction cannot be started. Assign a new assessment instead.' using errcode = 'P0001'; end if;
  begin
    insert into public.talent_assessments (entry_id, org_id, athlete_user_id, assessor_id, assigned_by, rubric_version_id, sport, assessed_on, context, conditions,
      ratings, observations, evidence, limitations, recommendation, amends_id, amendment_reason)
    values (a.entry_id, a.org_id, a.athlete_user_id, a.assessor_id, auth.uid(), a.rubric_version_id, a.sport, a.assessed_on, a.context, a.conditions,
      a.ratings, a.observations, a.evidence, a.limitations, a.recommendation, a.id, p_reason) returning id into v_id;
  exception when unique_violation then raise exception 'A correction of this assessment already exists.' using errcode = 'P0001';
  end;
  perform private.log_audit('talent.amendment_started', 'talent_assessment', v_id::text, a.org_id, p_reason, jsonb_build_object('amends', a.id));
  return v_id;
end $$;
revoke all on function private.create_amendment(public.talent_assessments, text) from public, anon, authenticated;

create function public.amend_talent_assessment(p_assessment uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a public.talent_assessments;
begin
  select * into a from public.talent_assessments where id = p_assessment for update;
  if not found or a.assessor_id is distinct from auth.uid() then raise exception 'Assessment not found' using errcode = 'P0002'; end if;
  perform private.raise_if_no_scout_consent(a.athlete_user_id);
  if char_length(coalesce(trim(p_reason), '')) not between 5 and 1000 then raise exception 'Say what needs correcting.' using errcode = 'P0001'; end if;
  return private.create_amendment(a, trim(p_reason));
end $$;

create function public.request_talent_correction(p_assessment uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a public.talent_assessments; v_id uuid;
begin
  select * into a from public.talent_assessments where id = p_assessment and status = 'submitted';
  if not found or auth.uid() is null or not private.is_self_or_guardian(a.athlete_user_id) then raise exception 'Assessment not found' using errcode = 'P0002'; end if;
  if char_length(coalesce(trim(p_reason), '')) not between 10 and 2000 then raise exception 'Explain what is wrong in at least 10 characters.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.talent_assessments where amends_id = a.id and status <> 'cancelled') then raise exception 'A correction of this assessment already exists.' using errcode = 'P0001'; end if;
  begin
    insert into public.talent_correction_requests (assessment_id, requested_by, reason) values (a.id, auth.uid(), trim(p_reason)) returning id into v_id;
  exception when unique_violation then raise exception 'You already have an open request for this assessment.' using errcode = 'P0001';
  end;
  perform private.log_audit('talent.correction_requested', 'talent_assessment', a.id::text, a.org_id);
  if a.org_id is not null then perform private.notify_org(a.org_id, array['owner', 'admin'], 'talent', 'An athlete asked for a correction', a.sport, '/workspace/talent/assessments/' || a.id);
  else perform private.notify(e.scout_id, 'talent', 'An athlete asked for a correction', a.sport, '/workspace/talent/assessments/' || a.id) from public.talent_pipeline_entries e where e.id = a.entry_id;
  end if;
  return v_id;
end $$;

create function public.resolve_talent_correction(p_request uuid, p_accept boolean, p_response text) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.talent_correction_requests; a public.talent_assessments; v_new uuid;
begin
  select * into q from public.talent_correction_requests where id = p_request for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  select * into a from public.talent_assessments where id = q.assessment_id for update;
  if not private.can_govern_assessment(a) then raise exception 'A manager other than the assessor needs to decide this.' using errcode = '42501'; end if;
  if q.status <> 'open' then raise exception 'This request has already been decided.' using errcode = 'P0001'; end if;
  if p_accept is null or char_length(coalesce(trim(p_response), '')) not between 5 and 2000 then raise exception 'Write a reply. The athlete will see it.' using errcode = 'P0001'; end if;
  if p_accept then
    perform private.raise_if_no_scout_consent(a.athlete_user_id);
    v_new := private.create_amendment(a, left('Requested by the athlete: ' || q.reason, 1000));
    perform private.notify(a.assessor_id, 'talent', 'An assessment needs a correction', trim(p_response), '/workspace/talent/assessments/' || v_new);
  end if;
  update public.talent_correction_requests set status = case when p_accept then 'accepted' else 'rejected' end, response = trim(p_response), resolved_by = auth.uid(), resolved_at = now() where id = q.id;
  perform private.log_audit('talent.correction_' || case when p_accept then 'accepted' else 'rejected' end, 'talent_assessment', a.id::text, a.org_id, p_response);
  perform private.notify_athlete(a.athlete_user_id, case when p_accept then 'Your correction request was accepted' else 'Your correction request was reviewed' end, trim(p_response), '/workspace/talent/assessments/' || a.id);
end $$;

-- ---------------------------------------------------------------------------
-- Development plans
-- ---------------------------------------------------------------------------
create function private.plan_review_entry(p public.talent_development_plans) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p.status = 'active' and p.review_on is not null then
    perform private.set_calendar_entry(u, 'talent', p.id, 'Plan review: ' || p.title, p.review_on::timestamp at time zone 'Asia/Kolkata', null, true, null, '/workspace/talent/plans/' || p.id)
    from unnest(array[p.athlete_user_id, p.coach_id]) u;
  else
    perform private.remove_calendar_entry(u, 'talent', p.id) from unnest(array[p.athlete_user_id, p.coach_id]) u;
  end if;
end $$;
create function private.sync_plan_review() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.plan_review_entry(new); return null; end $$;
revoke all on function private.plan_review_entry(public.talent_development_plans), private.sync_plan_review() from public, anon, authenticated;
create trigger talent_plan_calendar after update of status, review_on, title on public.talent_development_plans for each row execute function private.sync_plan_review();

create function public.create_talent_plan(p_entry uuid, p_title text, p_summary text, p_review_on date, p_milestones jsonb default '[]'::jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e public.talent_pipeline_entries; v_id uuid; m jsonb;
begin
  select * into e from public.talent_pipeline_entries where id = p_entry;
  if not found or not private.can_view_talent(e.org_id, e.scout_id) then raise exception 'Pipeline entry not found' using errcode = 'P0002'; end if;
  if e.org_id is not null and not (private.is_org_verified(e.org_id) and private.has_org_role(e.org_id, array['owner', 'admin', 'coach'])) then
    raise exception 'Only coaches and managers of a verified organisation can write a plan.' using errcode = '42501'; end if;
  perform private.raise_if_no_scout_consent(e.athlete_user_id);
  if not exists (select 1 from public.talent_invitations where entry_id = e.id and status = 'accepted') then
    raise exception 'The athlete needs to accept your invitation before you can write a plan together.' using errcode = 'P0001'; end if;
  if char_length(coalesce(trim(p_title), '')) not between 3 and 160 then raise exception 'Give the plan a title.' using errcode = 'P0001'; end if;
  if p_review_on < (now() at time zone 'Asia/Kolkata')::date then raise exception 'Choose a review date that is not in the past.' using errcode = 'P0001'; end if;
  if jsonb_typeof(coalesce(p_milestones, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_milestones, '[]'::jsonb)) > 20 then raise exception 'Add up to 20 milestones.' using errcode = 'P0001'; end if;
  insert into public.talent_development_plans (athlete_user_id, coach_id, org_id, sport, title, summary, review_on)
  values (e.athlete_user_id, auth.uid(), e.org_id, e.sport, trim(p_title), nullif(trim(p_summary), ''), p_review_on) returning id into v_id;
  for m in select * from jsonb_array_elements(coalesce(p_milestones, '[]'::jsonb)) loop
    if char_length(coalesce(trim(m ->> 'title'), '')) not between 3 and 200 then raise exception 'Give every milestone a title of 3 to 200 characters.' using errcode = 'P0001'; end if;
    insert into public.talent_plan_milestones (plan_id, title, due_on, created_by) values (v_id, trim(m ->> 'title'), nullif(m ->> 'due_on', '')::date, auth.uid());
  end loop;
  perform private.log_audit('talent.plan_proposed', 'talent_plan', v_id::text, e.org_id);
  perform private.notify_athlete(e.athlete_user_id, 'A coach has proposed a development plan', trim(p_title), '/workspace/talent/plans/' || v_id);
  return v_id;
end $$;

create function private.lock_talent_plan(p_plan uuid) returns public.talent_development_plans
language plpgsql security definer set search_path = '' as $$
declare p public.talent_development_plans;
begin
  select * into p from public.talent_development_plans where id = p_plan for update;
  if not found or not private.can_view_talent_plan(p_plan) then raise exception 'Plan not found' using errcode = 'P0002'; end if;
  return p;
end $$;
revoke all on function private.lock_talent_plan(uuid) from public, anon, authenticated;

create function public.set_talent_plan_status(p_plan uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.talent_development_plans; v_minor boolean; v_athlete_side boolean;
begin
  p := private.lock_talent_plan(p_plan);
  v_minor := private.is_minor(p.athlete_user_id);
  v_athlete_side := private.is_self_or_guardian(p.athlete_user_id);
  if p.status = 'proposed' and p_status in ('active', 'declined') then
    -- A guardian agrees on a minor's behalf; an adult agrees alone.
    if p_status = 'active' and not (case when v_minor then private.is_guardian_of(p.athlete_user_id) else p.athlete_user_id = auth.uid() end) then
      raise exception '%', case when v_minor then 'A guardian needs to agree to this plan.' else 'Only the athlete can agree to this plan.' end using errcode = '42501';
    end if;
    if p_status = 'declined' and not v_athlete_side then raise exception 'Only the athlete can decline this plan.' using errcode = '42501'; end if;
    if p_status = 'active' then perform private.raise_if_no_scout_consent(p.athlete_user_id); end if;
  elsif p.status = 'active' and p_status = 'completed' then
    if p.coach_id <> auth.uid() then raise exception 'Only the coach can complete this plan.' using errcode = '42501'; end if;
  elsif p.status in ('proposed', 'active') and p_status = 'ended' then
    if not (v_athlete_side or p.coach_id = auth.uid()) then raise exception 'Only the athlete or coach can end this plan.' using errcode = '42501'; end if;
  else raise exception 'That change is not allowed from the current status' using errcode = 'P0001';
  end if;
  update public.talent_development_plans set status = p_status, agreed_at = case when p_status = 'active' then now() else agreed_at end where id = p.id;
  perform private.log_audit('talent.plan_' || p_status, 'talent_plan', p.id::text, p.org_id);
  if v_athlete_side then perform private.notify(p.coach_id, 'talent', case p_status when 'active' then 'A development plan was agreed' when 'declined' then 'A development plan was declined' else 'A development plan ended' end, p.title, '/workspace/talent/plans/' || p.id);
  else perform private.notify_athlete(p.athlete_user_id, case p_status when 'completed' then 'Your development plan is complete' else 'A development plan ended' end, p.title, '/workspace/talent/plans/' || p.id);
  end if;
end $$;

create function public.add_talent_milestone(p_plan uuid, p_title text, p_detail text, p_due_on date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare p public.talent_development_plans; v_id uuid; v_coach boolean;
begin
  p := private.lock_talent_plan(p_plan);
  v_coach := p.coach_id = auth.uid();
  if not (v_coach or private.is_self_or_guardian(p.athlete_user_id)) then raise exception 'Only the athlete and coach can change this plan.' using errcode = '42501'; end if;
  if p.status not in ('proposed', 'active') then raise exception 'This plan is closed.' using errcode = 'P0001'; end if;
  if char_length(coalesce(trim(p_title), '')) not between 3 and 200 then raise exception 'Give the milestone a title of 3 to 200 characters.' using errcode = 'P0001'; end if;
  if (select count(*) from public.talent_plan_milestones where plan_id = p.id) >= 50 then raise exception 'A plan can hold up to 50 milestones.' using errcode = 'P0001'; end if;
  insert into public.talent_plan_milestones (plan_id, title, detail, due_on, status, created_by)
  values (p.id, trim(p_title), nullif(trim(p_detail), ''), p_due_on, case when v_coach then 'planned' else 'suggested' end, auth.uid()) returning id into v_id;
  if v_coach then perform private.notify_athlete(p.athlete_user_id, 'Your coach added a milestone', trim(p_title), '/workspace/talent/plans/' || p.id);
  else perform private.notify(p.coach_id, 'talent', 'A milestone was suggested', trim(p_title), '/workspace/talent/plans/' || p.id); end if;
  return v_id;
end $$;

create function public.set_talent_milestone_status(p_milestone uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.talent_plan_milestones; p public.talent_development_plans; v_coach boolean;
begin
  select * into m from public.talent_plan_milestones where id = p_milestone;
  if not found then raise exception 'Milestone not found' using errcode = 'P0002'; end if;
  p := private.lock_talent_plan(m.plan_id);
  select * into m from public.talent_plan_milestones where id = p_milestone for update;
  v_coach := p.coach_id = auth.uid();
  if not (v_coach or private.is_self_or_guardian(p.athlete_user_id)) then raise exception 'Only the athlete and coach can change this plan.' using errcode = '42501'; end if;
  if p.status <> 'active' and not (p.status = 'proposed' and p_status in ('planned', 'dropped')) then raise exception 'This plan is not active.' using errcode = 'P0001'; end if;
  -- Suggestions and completion are the coach's to review.
  if not (
    (m.status = 'suggested' and p_status in ('planned', 'dropped') and v_coach)
    or (m.status = 'planned' and p_status = 'in_progress') or (m.status = 'in_progress' and p_status in ('planned', 'done'))
    or (m.status = 'done' and p_status in ('confirmed', 'in_progress') and v_coach)
    or (m.status in ('planned', 'in_progress') and p_status = 'dropped' and v_coach)
  ) then raise exception '%', case when v_coach then 'That change is not allowed from the current status' else 'Your coach needs to review this milestone.' end using errcode = 'P0001'; end if;
  update public.talent_plan_milestones set status = p_status where id = m.id;
  if p_status = 'done' and not v_coach then perform private.notify(p.coach_id, 'talent', 'A milestone is ready to review', m.title, '/workspace/talent/plans/' || p.id); end if;
  if p_status = 'confirmed' or m.status = 'suggested' then
    perform private.notify_athlete(p.athlete_user_id, case p_status when 'confirmed' then 'Your coach confirmed a milestone' when 'planned' then 'Your suggestion was added to the plan' else 'Your suggestion was not added' end, m.title, '/workspace/talent/plans/' || p.id);
  end if;
end $$;

create function public.review_talent_plan(p_plan uuid, p_note text, p_next_review_on date) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.talent_development_plans;
begin
  p := private.lock_talent_plan(p_plan);
  if p.coach_id <> auth.uid() then raise exception 'Only the coach can record a review.' using errcode = '42501'; end if;
  if p.status <> 'active' then raise exception 'This plan is not active.' using errcode = 'P0001'; end if;
  if char_length(coalesce(trim(p_note), '')) not between 5 and 2000 then raise exception 'Write a short review note.' using errcode = 'P0001'; end if;
  if p_next_review_on <= (now() at time zone 'Asia/Kolkata')::date then raise exception 'Choose a next review date in the future.' using errcode = 'P0001'; end if;
  insert into public.talent_plan_reviews (plan_id, reviewer_id, note, next_review_on) values (p.id, auth.uid(), trim(p_note), p_next_review_on);
  update public.talent_development_plans set review_on = p_next_review_on where id = p.id;
  perform private.log_audit('talent.plan_reviewed', 'talent_plan', p.id::text, p.org_id);
  perform private.notify_athlete(p.athlete_user_id, 'Your coach reviewed your plan', p.title, '/workspace/talent/plans/' || p.id);
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
do $$
declare t text; f record;
begin
  foreach t in array array['talent_access_applications', 'talent_discovery_settings', 'talent_searches', 'talent_profile_views', 'talent_pipeline_entries',
    'talent_pipeline_events', 'talent_invitations', 'talent_rubrics', 'talent_rubric_versions', 'talent_assessments', 'talent_correction_requests',
    'talent_development_plans', 'talent_plan_milestones', 'talent_plan_reviews', 'talent_videos', 'talent_video_shares', 'talent_video_observations']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  for f in select p.oid::regprocedure as sig from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
    'submit_talent_access', 'save_talent_discovery', 'search_talent', 'get_talent_profile', 'add_to_talent_pipeline', 'move_talent_entry', 'add_talent_note',
    'invite_talent', 'cancel_talent_invitation', 'respond_talent_invitation', 'save_talent_rubric', 'set_talent_rubric_archived', 'list_talent_assessors',
    'assign_talent_assessment', 'cancel_talent_assessment', 'declare_talent_conflict', 'can_govern_talent_assessment', 'resolve_talent_conflict', 'save_talent_assessment',
    'amend_talent_assessment', 'request_talent_correction', 'resolve_talent_correction', 'create_talent_plan', 'set_talent_plan_status', 'add_talent_milestone',
    'set_talent_milestone_status', 'review_talent_plan')
  loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
grant insert (user_id, title, url, sport, recorded_on, visibility), update (title, sport, recorded_on, visibility), delete on public.talent_videos to authenticated;
grant insert (video_id, grantee_user_id, grantee_org_id), delete on public.talent_video_shares to authenticated;
grant insert (video_id, author_id, at_seconds, note), delete on public.talent_video_observations to authenticated;

create policy "own or reviewer" on public.talent_access_applications for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_platform_role('reviewer')));
create policy "self or guardian" on public.talent_discovery_settings for select to authenticated using (private.is_self_or_guardian(user_id));
create policy "own searches or admin" on public.talent_searches for select to authenticated using (searcher_id = (select auth.uid()) or (select private.is_admin()));
create policy "athlete, guardian or viewer" on public.talent_profile_views for select to authenticated
  using (viewer_id = (select auth.uid()) or private.is_self_or_guardian(athlete_user_id) or (select private.is_admin()));
create policy "pipeline team" on public.talent_pipeline_entries for select to authenticated using (private.can_view_talent(org_id, scout_id));
create policy "follows the entry" on public.talent_pipeline_events for select to authenticated
  using (exists (select 1 from public.talent_pipeline_entries e where e.id = entry_id));
create policy "athlete, guardian or team" on public.talent_invitations for select to authenticated
  using (private.is_self_or_guardian(athlete_user_id) or exists (select 1 from public.talent_pipeline_entries e where e.id = entry_id));
create policy "permitted rubrics" on public.talent_rubrics for select to authenticated using (private.can_view_rubric(id));
create policy "permitted versions" on public.talent_rubric_versions for select to authenticated using (private.can_view_rubric(rubric_id));
create policy "permitted assessments" on public.talent_assessments for select to authenticated using (private.can_view_assessment(id));
create policy "follows the assessment" on public.talent_correction_requests for select to authenticated using (private.can_view_assessment(assessment_id));
create policy "plan participants" on public.talent_development_plans for select to authenticated using (private.can_view_talent_plan(id));
create policy "plan participants" on public.talent_plan_milestones for select to authenticated using (private.can_view_talent_plan(plan_id));
create policy "plan participants" on public.talent_plan_reviews for select to authenticated using (private.can_view_talent_plan(plan_id));

create policy "permitted videos" on public.talent_videos for select to authenticated using (user_id = (select auth.uid()) or private.can_view_talent_video(id));
create policy "add own videos" on public.talent_videos for insert to authenticated
  with check (user_id = (select auth.uid()) and private.has_consent((select auth.uid()), 'media'));
-- Narrowing who sees a video must always work, even after consent is withdrawn.
create policy "edit own videos" on public.talent_videos for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (visibility = 'private' or private.has_consent((select auth.uid()), 'media')));
create policy "delete own videos" on public.talent_videos for delete to authenticated using (user_id = (select auth.uid()));
create policy "owner or grantee" on public.talent_video_shares for select to authenticated
  using (private.owns_talent_video(video_id) or grantee_user_id = (select auth.uid()));
create policy "owner shares" on public.talent_video_shares for insert to authenticated
  with check (private.owns_talent_video(video_id) and private.has_consent((select auth.uid()), 'media'));
create policy "owner unshares" on public.talent_video_shares for delete to authenticated using (private.owns_talent_video(video_id));
-- The athlete sees every observation about them; observers see their own.
create policy "athlete or author" on public.talent_video_observations for select to authenticated
  using (private.can_view_talent_video(video_id) and (author_id = (select auth.uid())
    or exists (select 1 from public.talent_videos v where v.id = video_id and private.is_self_or_guardian(v.user_id))));
create policy "observe permitted videos" on public.talent_video_observations for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_view_talent_video(video_id));
create policy "remove own observations" on public.talent_video_observations for delete to authenticated using (author_id = (select auth.uid()));
