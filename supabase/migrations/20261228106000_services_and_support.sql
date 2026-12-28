-- Professional services (listings, credentials, requests, terms, feedback)
-- and sponsorship support (programmes, applications, fund tracking, impact).
--
-- Every state change below goes through a SECURITY DEFINER RPC, so the
-- tables only carry SELECT policies. A service request becomes a booking
-- only when the client (a guardian, for a minor) accepts one exact version
-- of the provider's terms.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------------------
-- Services: tables
-- ---------------------------------------------------------------------------
create table public.service_listings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  provider_id uuid not null references auth.users (id) on delete cascade,
  -- Snapshot of the registered name: a published listing is readable while
  -- signed out, where get_member_cards deliberately returns nothing.
  provider_name text not null,
  title text not null check (char_length(trim(title)) between 5 and 120),
  category text not null check (category in ('coaching', 'strength_conditioning', 'physiotherapy', 'nutrition', 'psychology',
    'sports_medicine', 'performance_analysis', 'career_guidance', 'legal_management', 'media_production', 'other')),
  scope text not null check (char_length(trim(scope)) between 10 and 2000),
  description text not null check (char_length(trim(description)) between 20 and 5000),
  sports text[] not null default '{}' check (cardinality(sports) <= 20),
  age_groups text[] not null check (cardinality(age_groups) > 0 and age_groups <@ array['under_13', '13_17', '18_plus']),
  mode text not null check (mode in ('in_person', 'online', 'both')),
  city text check (char_length(city) <= 100),
  state text check (char_length(state) <= 100),
  price_inr integer not null check (price_inr between 0 and 10000000),
  price_unit text not null check (price_unit in ('session', 'hour', 'month', 'package')),
  duration_minutes integer not null check (duration_minutes between 15 and 480),
  cancellation_terms text not null check (char_length(trim(cancellation_terms)) between 5 and 2000),
  refund_terms text not null check (char_length(trim(refund_terms)) between 5 and 2000),
  status text not null default 'draft' check (status in ('draft', 'in_review', 'published', 'paused', 'rejected', 'archived')),
  review_note text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (mode = 'online' or (city is not null and state is not null))
);
create index service_listings_provider_idx on public.service_listings (provider_id, created_at desc);
create index service_listings_public_idx on public.service_listings (category, published_at desc) where status = 'published';
create index service_listings_sports_idx on public.service_listings using gin (sports);

create table public.service_availability (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.service_listings (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  check (end_time > start_time)
);
create index service_availability_listing_idx on public.service_availability (listing_id);

-- Evidence paths stay on the verification request, so nothing here is
-- private once the credential itself is shown.
create table public.service_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  qualification text not null check (char_length(trim(qualification)) between 2 and 160),
  issuer text not null check (char_length(trim(issuer)) between 2 and 160),
  issued_year integer check (issued_year between 1950 and 2100),
  years_experience integer check (years_experience between 0 and 70),
  scope text check (char_length(scope) <= 1000),
  status text not null default 'submitted'
    check (status in ('submitted', 'under_review', 'clarification', 'verified', 'rejected', 'revoked', 'expired', 'withdrawn')),
  verified_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_credentials_user_idx on public.service_credentials (user_id, status);

create table public.service_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.service_listings (id) on delete cascade,
  listing_title text not null,
  provider_id uuid not null references auth.users (id) on delete cascade,
  -- The person the service is for. For a minor, a guardian may have sent it.
  client_id uuid not null references auth.users (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('enquiry', 'slot')),
  preferred_start timestamptz,
  sport text,
  message text not null check (char_length(trim(message)) between 5 and 2000),
  status text not null default 'new' check (status in ('new', 'clarification', 'pending', 'confirmed', 'in_progress', 'completed', 'disputed', 'closed')),
  outcome text check (outcome in ('declined', 'withdrawn', 'cancelled', 'resolved')),
  terms_version integer not null default 0,
  accepted_version integer,
  starts_at timestamptz,
  ends_at timestamptz,
  -- Who the provider talks to once confirmed: the client, or the guardian
  -- who accepted for a minor.
  contact_user_id uuid references auth.users (id) on delete set null,
  disputed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (provider_id <> client_id),
  check (kind = 'enquiry' or preferred_start is not null),
  check (status not in ('confirmed', 'in_progress') or (starts_at is not null and ends_at > starts_at and accepted_version is not null)),
  -- The last line of defence against double booking; the RPCs explain it first.
  constraint service_requests_no_double_booking exclude using gist (
    provider_id extensions.gist_uuid_ops with =, tstzrange(starts_at, ends_at) with &&) where (status in ('confirmed', 'in_progress'))
);
create index service_requests_provider_idx on public.service_requests (provider_id, status, created_at desc);
create index service_requests_client_idx on public.service_requests (client_id, status, created_at desc);
create index service_requests_listing_idx on public.service_requests (listing_id);
create index service_requests_disputed_idx on public.service_requests (disputed_at) where disputed_at is not null;
create unique index service_requests_open_idx on public.service_requests (listing_id, client_id) where status in ('new', 'clarification', 'pending');

create table public.service_terms (
  request_id uuid not null references public.service_requests (id) on delete cascade,
  version integer not null check (version > 0),
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes between 15 and 480),
  fee_inr integer not null check (fee_inr between 0 and 10000000),
  scope text not null check (char_length(trim(scope)) between 5 and 2000),
  mode text not null check (mode in ('in_person', 'online')),
  venue text check (char_length(venue) <= 300),
  cancellation_terms text not null check (char_length(trim(cancellation_terms)) between 5 and 2000),
  refund_terms text not null check (char_length(trim(refund_terms)) between 5 and 2000),
  status text not null default 'proposed' check (status in ('proposed', 'accepted', 'declined', 'superseded')),
  accepted_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (request_id, version)
);

create table public.service_request_events (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.service_requests (id) on delete cascade,
  actor_side text not null check (actor_side in ('provider', 'client', 'guardian', 'staff')),
  kind text not null check (kind in ('requested', 'message', 'terms_proposed', 'terms_accepted', 'terms_declined', 'started', 'completed', 'disputed', 'resolved', 'closed')),
  note text check (char_length(note) <= 2000),
  terms_version integer,
  created_at timestamptz not null default now()
);
create index service_request_events_request_idx on public.service_request_events (request_id, id);

create table public.service_feedback (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.service_requests (id) on delete cascade,
  listing_id uuid not null references public.service_listings (id) on delete cascade,
  provider_id uuid not null references auth.users (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1500),
  status text not null default 'in_review' check (status in ('in_review', 'published', 'rejected', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_feedback_provider_idx on public.service_feedback (provider_id) where status = 'published';
create index service_feedback_listing_idx on public.service_feedback (listing_id, created_at desc) where status = 'published';
create index service_feedback_author_idx on public.service_feedback (author_id);

-- ---------------------------------------------------------------------------
-- Support: tables
-- ---------------------------------------------------------------------------
create table public.support_programmes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  org_id uuid not null references public.organisations (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 5 and 140),
  description text not null check (char_length(trim(description)) between 20 and 5000),
  -- Anything a person has to judge; the structured columns are what
  -- matching uses.
  other_criteria text check (char_length(other_criteria) <= 2000),
  need_categories text[] not null check (cardinality(need_categories) > 0 and need_categories <@
    array['fees', 'travel', 'equipment', 'coaching', 'nutrition', 'medical', 'education', 'other']),
  sports text[] not null default '{}' check (cardinality(sports) <= 30),
  states text[] not null default '{}' check (cardinality(states) <= 40),
  min_age integer check (min_age between 4 and 100),
  max_age integer check (max_age between 4 and 100),
  budget_inr integer not null check (budget_inr between 1 and 1000000000),
  per_person_cap_inr integer not null check (per_person_cap_inr > 0),
  terms text not null check (char_length(trim(terms)) between 20 and 5000),
  deadline date not null,
  status text not null default 'draft' check (status in ('draft', 'in_review', 'published', 'closed', 'rejected', 'archived')),
  review_note text,
  created_by uuid references auth.users (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (per_person_cap_inr <= budget_inr),
  check (min_age is null or max_age is null or min_age <= max_age)
);
create index support_programmes_org_idx on public.support_programmes (org_id, created_at desc);
create index support_programmes_open_idx on public.support_programmes (deadline) where status = 'published';

create table public.support_applications (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.support_programmes (id) on delete cascade,
  org_id uuid not null references public.organisations (id) on delete cascade,
  applicant_id uuid not null references auth.users (id) on delete cascade,
  submitted_by uuid references auth.users (id) on delete set null,
  -- The need is copied, not referenced: the sponsor decided on this text,
  -- and later edits to the member's own record must not rewrite it.
  need_id uuid,
  need_category text not null check (need_category in ('fees', 'travel', 'equipment', 'coaching', 'nutrition', 'medical', 'education', 'other')),
  need_title text not null check (char_length(trim(need_title)) between 3 and 160),
  need_details text check (char_length(need_details) <= 2000),
  amount_requested_inr integer not null check (amount_requested_inr > 0),
  -- Only what the consent screen listed is shared with the sponsor.
  shared_sport text,
  shared_state text,
  shared_age_group text check (shared_age_group in ('under_13', '13_17', '18_plus')),
  consented_at timestamptz not null default now(),
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'clarification', 'committed', 'received',
    'allocated', 'utilised', 'declined', 'withdrawn', 'cancelled')),
  committed_inr integer not null default 0 check (committed_inr >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index support_applications_one_active_idx on public.support_applications (programme_id, applicant_id)
  where status not in ('declined', 'withdrawn', 'cancelled');
create index support_applications_programme_idx on public.support_applications (programme_id, status, created_at desc);
create index support_applications_org_idx on public.support_applications (org_id, created_at desc);
create index support_applications_applicant_idx on public.support_applications (applicant_id, created_at desc);

-- One ledger for the conversation and the money trail; both sides read it.
create table public.support_records (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.support_applications (id) on delete cascade,
  side text not null check (side in ('sponsor', 'applicant', 'guardian')),
  stage text not null check (stage in ('submitted', 'under_review', 'clarification', 'note', 'declined', 'withdrawn',
    'committed', 'received', 'allocated', 'utilised', 'released')),
  amount_inr integer check (amount_inr > 0),
  occurred_on date not null default ((now() at time zone 'Asia/Kolkata')::date),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default clock_timestamp()
);
create index support_records_application_idx on public.support_records (application_id, created_at);

create table public.support_record_documents (
  record_id uuid not null references public.support_records (id) on delete cascade,
  document_id uuid not null references public.member_documents (id) on delete cascade,
  title text not null,
  primary key (record_id, document_id)
);
create index support_record_documents_document_idx on public.support_record_documents (document_id);

do $$
declare t text;
begin
  foreach t in array array['service_listings', 'service_credentials', 'service_requests', 'service_feedback', 'support_programmes', 'support_applications'] loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
  foreach t in array array['service_listings', 'service_availability', 'service_credentials', 'service_requests', 'service_terms',
    'service_request_events', 'service_feedback', 'support_programmes', 'support_applications', 'support_records', 'support_record_documents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------------
create function private.is_service_provider(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not private.is_minor(p_user) and exists (select 1 from public.registrations where user_id = p_user
    and status in ('submitted', 'verified')
    and registration_type in ('performance_expert', 'academy_coach_parent', 'management_legal', 'media_creator'));
$$;

create function private.age_group_of(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when age < 13 then 'under_13' when age < 18 then '13_17' else '18_plus' end
  from (select extract(year from age((now() at time zone 'Asia/Kolkata')::date, date_of_birth))::int as age
    from public.athlete_profiles where user_id = p_user and date_of_birth is not null limit 1) a;
$$;

-- Which side of a service request the caller is on, or null.
create function private.service_side(p_provider uuid, p_client uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) = p_provider then 'provider'
    when (select auth.uid()) = p_client then 'client'
    when private.is_guardian_of(p_client) then 'guardian' end;
$$;

create function private.support_side(p_org uuid, p_applicant uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when (select auth.uid()) = p_applicant then 'applicant'
    when private.is_guardian_of(p_applicant) then 'guardian'
    when private.has_org_role(p_org, array['owner', 'admin']) then 'sponsor' end;
$$;

revoke all on function private.is_service_provider(uuid), private.age_group_of(uuid), private.service_side(uuid, uuid),
  private.support_side(uuid, uuid) from public, anon, authenticated;
grant execute on function private.service_side(uuid, uuid), private.support_side(uuid, uuid) to authenticated;

-- Tells a member and, for a minor, every verified guardian; never the
-- person who just acted.
create function private.notify_member_and_guardians(p_user uuid, p_category text, p_title text, p_body text, p_href text) returns void
language sql security definer set search_path = '' as $$
  select private.notify(u, p_category, p_title, p_body, p_href) from (
    select p_user as u
    union select guardian_user_id from public.guardian_links
      where child_user_id = p_user and status = 'verified' and private.is_minor(p_user)) people
  where u is distinct from (select auth.uid());
$$;
revoke all on function private.notify_member_and_guardians(uuid, text, text, text, text) from public, anon, authenticated;

create function private.log_service_event(p_request uuid, p_side text, p_kind text, p_note text default null, p_version integer default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.service_request_events (request_id, actor_side, kind, note, terms_version)
  values (p_request, p_side, p_kind, nullif(trim(p_note), ''), p_version);
  select private.log_audit('service_request.' || p_kind, 'service_request', p_request::text, null, null, jsonb_build_object('terms_version', p_version));
$$;
revoke all on function private.log_service_event(uuid, text, text, text, integer) from public, anon, authenticated;

create function private.service_is_free(p_provider uuid, p_start timestamptz, p_end timestamptz, p_except uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.service_requests where provider_id = p_provider and status in ('confirmed', 'in_progress')
    and id is distinct from p_except and tstzrange(starts_at, ends_at) && tstzrange(p_start, p_end));
$$;
revoke all on function private.service_is_free(uuid, timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
grant select on public.service_listings, public.service_availability, public.service_credentials to anon, authenticated;
grant select on public.service_requests, public.service_terms, public.service_request_events to authenticated;
-- author_id is left out: feedback is shown as "a client", and an account id
-- would let anyone work out which junior wrote it.
grant select (id, request_id, listing_id, provider_id, rating, comment, status, created_at) on public.service_feedback to authenticated;
grant select (id, listing_id, provider_id, rating, comment, status, created_at) on public.service_feedback to anon;
grant select on public.support_programmes, public.support_applications, public.support_records, public.support_record_documents to authenticated;

create policy "published, own or moderator" on public.service_listings for select to anon, authenticated
  using (status = 'published' or provider_id = (select auth.uid()) or (select private.has_platform_role('moderator')));
create policy "follows the listing" on public.service_availability for select to anon, authenticated
  using (exists (select 1 from public.service_listings l where l.id = listing_id));
create policy "verified, own or reviewer" on public.service_credentials for select to anon, authenticated
  using ((status = 'verified' and (verified_until is null or verified_until >= current_date)
      and exists (select 1 from public.service_listings l where l.provider_id = service_credentials.user_id and l.status = 'published'))
    or user_id = (select auth.uid()) or (select private.has_platform_role('reviewer')) or (select private.has_platform_role('moderator')));
-- Staff see a request only once somebody has asked for help with it.
create policy "both sides, guardian, staff on dispute" on public.service_requests for select to authenticated
  using ((select auth.uid()) in (provider_id, client_id) or private.is_guardian_of(client_id)
    or (disputed_at is not null and ((select private.has_platform_role('moderator')) or (select private.has_platform_role('support')))));
create policy "follows the request" on public.service_terms for select to authenticated
  using (exists (select 1 from public.service_requests r where r.id = request_id));
create policy "follows the request" on public.service_request_events for select to authenticated
  using (exists (select 1 from public.service_requests r where r.id = request_id));

create function private.wrote_feedback(p_feedback uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.service_feedback where id = p_feedback and author_id = (select auth.uid()));
$$;
revoke all on function private.wrote_feedback(uuid) from public;
grant execute on function private.wrote_feedback(uuid) to authenticated;
create policy "published feedback" on public.service_feedback for select to anon using (status = 'published');
create policy "published, author or moderator" on public.service_feedback for select to authenticated
  using (status = 'published' or private.wrote_feedback(id) or (select private.has_platform_role('moderator')));

create policy "open, own organisation, applicant or moderator" on public.support_programmes for select to authenticated
  using ((status in ('published', 'closed') and private.is_org_verified(org_id)) or private.has_org_role(org_id, array['owner', 'admin'])
    or (select private.has_platform_role('moderator')));
create policy "applicant, guardian or sponsor" on public.support_applications for select to authenticated
  using (private.support_side(org_id, applicant_id) is not null or (select private.is_admin()));
create policy "follows the application" on public.support_records for select to authenticated
  using (exists (select 1 from public.support_applications a where a.id = application_id));
create policy "follows the record" on public.support_record_documents for select to authenticated
  using (exists (select 1 from public.support_records r where r.id = record_id));

-- ---------------------------------------------------------------------------
-- Services: listings and credentials
-- ---------------------------------------------------------------------------
create function public.save_service(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_old public.service_listings; v_new public.service_listings; v_name text; v_slot jsonb; v_count int := 0;
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if not private.is_service_provider(v_user) then
    raise exception 'Register as a coach, sports expert, manager or media professional before you list a service' using errcode = '42501';
  end if;
  if p_id is not null then
    select * into v_old from public.service_listings where id = p_id and provider_id = v_user for update;
    if not found then raise exception 'Service not found' using errcode = 'P0002'; end if;
    if v_old.status = 'in_review' then
      raise exception 'This service is being reviewed. Withdraw it from review to make changes.' using errcode = 'P0001';
    end if;
    if v_old.status = 'archived' then raise exception 'Restore this service before you edit it' using errcode = 'P0001'; end if;
  end if;
  v_new := jsonb_populate_record(v_old, p - array['id', 'slug', 'provider_id', 'provider_name', 'status', 'review_note', 'published_at', 'created_at', 'updated_at', 'availability']);
  if v_new.mode = 'online' then v_new.city := null; v_new.state := null; end if;
  select display_name into v_name from public.get_member_cards(array[v_user]);

  if p_id is null then
    insert into public.service_listings (slug, provider_id, provider_name, title, category, scope, description, sports, age_groups, mode,
      city, state, price_inr, price_unit, duration_minutes, cancellation_terms, refund_terms)
    values (private.unique_slug('public.service_listings', v_new.title), v_user, coalesce(v_name, 'SportFo member'), v_new.title, v_new.category,
      v_new.scope, v_new.description, coalesce(v_new.sports, '{}'), v_new.age_groups, v_new.mode, v_new.city, v_new.state, v_new.price_inr,
      v_new.price_unit, v_new.duration_minutes, v_new.cancellation_terms, v_new.refund_terms)
    returning * into v_new;
  else
    -- Price, length and hours are the provider's to change. New wording or a
    -- different kind of service goes back through review.
    if v_old.status in ('published', 'paused') and (v_old.title, v_old.category, v_old.scope, v_old.description, v_old.sports, v_old.age_groups,
        v_old.mode, v_old.city, v_old.state, v_old.cancellation_terms, v_old.refund_terms)
      is distinct from (v_new.title, v_new.category, v_new.scope, v_new.description, v_new.sports, v_new.age_groups,
        v_new.mode, v_new.city, v_new.state, v_new.cancellation_terms, v_new.refund_terms) then
      v_new.status := 'in_review';
    end if;
    update public.service_listings set title = v_new.title, category = v_new.category, scope = v_new.scope, description = v_new.description,
      sports = coalesce(v_new.sports, '{}'), age_groups = v_new.age_groups, mode = v_new.mode, city = v_new.city, state = v_new.state,
      price_inr = v_new.price_inr, price_unit = v_new.price_unit, duration_minutes = v_new.duration_minutes,
      cancellation_terms = v_new.cancellation_terms, refund_terms = v_new.refund_terms, status = v_new.status,
      provider_name = coalesce(v_name, provider_name)
    where id = p_id;
    if v_new.status = 'in_review' then
      perform private.enqueue_review('service', p_id, v_new.title, '/services/' || v_old.slug);
    end if;
  end if;

  if p ? 'availability' then
    delete from public.service_availability where listing_id = v_new.id;
    for v_slot in select * from jsonb_array_elements(p -> 'availability') loop
      v_count := v_count + 1;
      if v_count > 28 then raise exception 'Add up to 28 time ranges a week' using errcode = 'P0001'; end if;
      if (v_slot ->> 'end')::time - (v_slot ->> 'start')::time < make_interval(mins => v_new.duration_minutes) then
        raise exception 'Each time range must be long enough for one session' using errcode = 'P0001';
      end if;
      insert into public.service_availability (listing_id, weekday, start_time, end_time)
      values (v_new.id, (v_slot ->> 'weekday')::smallint, (v_slot ->> 'start')::time, (v_slot ->> 'end')::time);
    end loop;
  end if;
  perform private.log_audit(case when p_id is null then 'service.created' else 'service.updated' end, 'service', v_new.id::text);
  return v_new.id;
end $$;

create function public.set_service_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.service_listings;
begin
  select * into v from public.service_listings where id = p_id and provider_id = auth.uid() for update;
  if not found then raise exception 'Service not found' using errcode = 'P0002'; end if;
  if not ((v.status in ('draft', 'rejected') and p_status = 'in_review') or (v.status = 'in_review' and p_status = 'draft')
    or (v.status = 'published' and p_status = 'paused') or (v.status = 'paused' and p_status = 'published')
    or (v.status <> 'archived' and p_status = 'archived') or (v.status = 'archived' and p_status = 'draft')) then
    raise exception 'That change is not allowed from the current status' using errcode = 'P0001';
  end if;
  if p_status = 'in_review' then
    if not private.is_service_provider(auth.uid()) then raise exception 'Not permitted' using errcode = '42501'; end if;
    if not exists (select 1 from public.service_availability where listing_id = p_id) then
      raise exception 'Add at least one weekly time range before you send this for review' using errcode = 'P0001';
    end if;
    perform private.enqueue_review('service', p_id, v.title, '/services/' || v.slug);
  end if;
  update public.service_listings set status = p_status where id = p_id;
  perform private.log_audit('service.' || p_status, 'service', p_id::text);
end $$;

-- p_id null adds a credential; otherwise it resubmits one that was turned down.
create function public.submit_service_credential(p_id uuid, p_qualification text, p_issuer text, p_issued_year integer, p_years integer,
  p_scope text, p_documents uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_id; v_status text; v_paths text[];
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if not private.is_service_provider(auth.uid()) then
    raise exception 'Register as a coach, sports expert, manager or media professional first' using errcode = '42501';
  end if;
  select array_agg(path) into v_paths from public.member_documents where id = any (p_documents) and user_id = auth.uid();
  if v_paths is null or cardinality(v_paths) <> cardinality(p_documents) then
    raise exception 'Attach at least one of your own documents as evidence' using errcode = 'P0001';
  end if;
  if p_issued_year > extract(year from now()) then raise exception 'The year cannot be in the future' using errcode = 'P0001'; end if;
  if v_id is null then
    if (select count(*) from public.service_credentials where user_id = auth.uid()) >= 20 then
      raise exception 'You can add up to 20 credentials' using errcode = 'P0001';
    end if;
    insert into public.service_credentials (user_id, qualification, issuer, issued_year, years_experience, scope)
    values (auth.uid(), trim(p_qualification), trim(p_issuer), p_issued_year, p_years, nullif(trim(p_scope), '')) returning id into v_id;
  else
    select status into v_status from public.service_credentials where id = v_id and user_id = auth.uid() for update;
    if not found then raise exception 'Credential not found' using errcode = 'P0002'; end if;
    if v_status not in ('rejected', 'expired', 'withdrawn') and not (v_status = 'verified'
      and exists (select 1 from public.service_credentials where id = v_id and verified_until < current_date)) then
      raise exception 'This credential cannot be sent again right now' using errcode = 'P0001';
    end if;
    update public.service_credentials set qualification = trim(p_qualification), issuer = trim(p_issuer), issued_year = p_issued_year,
      years_experience = p_years, scope = nullif(trim(p_scope), ''), status = 'submitted', verified_until = null where id = v_id;
  end if;
  perform private.submit_verification('service_credential', v_id::text, trim(p_qualification) || ', ' || trim(p_issuer), nullif(trim(p_scope), ''), v_paths);
  return v_id;
end $$;

create function private.on_service_credential_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.service_credentials set status = new.status, verified_until = case when new.status = 'verified' then new.expires_at end
  where id::text = new.subject_id;
  return null;
end $$;
revoke all on function private.on_service_credential_decision() from public, anon, authenticated;
create trigger service_credential_decision after update of status on public.verification_requests
  for each row when (new.subject_type = 'service_credential' and old.status is distinct from new.status)
  execute function private.on_service_credential_decision();

create function private.on_services_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.entity_type = 'service' then
    update public.service_listings set
      status = case new.status when 'approved' then 'published' when 'rejected' then 'rejected' else 'archived' end,
      review_note = case when new.status = 'approved' then null else new.reason end,
      published_at = case when new.status = 'approved' then coalesce(published_at, now()) else published_at end
    where id = new.entity_id and (status = 'in_review' or (new.status <> 'approved' and status in ('published', 'paused')));
  elsif new.entity_type = 'feedback' then
    update public.service_feedback set status = case new.status when 'approved' then 'published' else new.status end where id = new.entity_id;
  else
    if new.status = 'approved' and not exists (select 1 from public.support_programmes p where p.id = new.entity_id and private.is_org_verified(p.org_id)) then
      raise exception 'The organisation is not verified, so this programme cannot be published' using errcode = 'P0001';
    end if;
    update public.support_programmes set
      status = case new.status when 'approved' then 'published' when 'rejected' then 'rejected' else 'archived' end,
      review_note = case when new.status = 'approved' then null else new.reason end,
      published_at = case when new.status = 'approved' then coalesce(published_at, now()) else published_at end
    where id = new.entity_id and (status = 'in_review' or (new.status <> 'approved' and status in ('published', 'closed')));
  end if;
  return null;
end $$;
revoke all on function private.on_services_review() from public, anon, authenticated;
create trigger services_review_decision after update of status on public.review_queue
  for each row when (new.entity_type in ('service', 'feedback', 'support_programme') and new.status <> 'pending' and old.status is distinct from new.status)
  execute function private.on_services_review();

-- ---------------------------------------------------------------------------
-- Services: discovery
-- ---------------------------------------------------------------------------
-- Newest first, always. Nothing about payment or popularity changes order.
create function public.search_services(p_q text default null, p_category text default null, p_sport text default null, p_state text default null,
  p_city text default null, p_mode text default null, p_verified boolean default false, p_limit integer default 20, p_offset integer default 0)
returns table (id uuid, slug text, title text, category text, provider_name text, sports text[], age_groups text[], mode text, city text, state text,
  price_inr integer, price_unit text, duration_minutes integer, verified_credentials text[], rating numeric, rating_count bigint, total_count bigint)
language sql stable security definer set search_path = '' as $$
  select l.id, l.slug, l.title, l.category, l.provider_name, l.sports, l.age_groups, l.mode, l.city, l.state, l.price_inr, l.price_unit,
    l.duration_minutes, coalesce(c.names, '{}'), f.rating, coalesce(f.n, 0), count(*) over ()
  from public.service_listings l
  left join lateral (select array_agg(k.qualification order by k.created_at) as names from public.service_credentials k
    where k.user_id = l.provider_id and k.status = 'verified' and (k.verified_until is null or k.verified_until >= current_date)) c on true
  left join lateral (select round(avg(b.rating), 1) as rating, count(*) as n from public.service_feedback b
    where b.provider_id = l.provider_id and b.status = 'published') f on true
  where l.status = 'published'
    and (p_q is null or l.title || ' ' || l.provider_name || ' ' || l.scope ilike '%' || replace(replace(replace(p_q, '\', '\\'), '%', '\%'), '_', '\_') || '%')
    and (p_category is null or l.category = p_category)
    and (p_sport is null or p_sport = any (l.sports) or cardinality(l.sports) = 0)
    and (p_state is null or l.state = p_state)
    and (p_city is null or l.city ilike replace(replace(replace(p_city, '\', '\\'), '%', '\%'), '_', '\_') || '%')
    and (p_mode is null or l.mode = p_mode or l.mode = 'both')
    and (not coalesce(p_verified, false) or c.names is not null)
  order by l.published_at desc, l.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50) offset greatest(coalesce(p_offset, 0), 0);
$$;

-- Start times in the next four weeks that fit the weekly hours and are not
-- already booked with this provider on any of their services.
create function public.service_open_slots(p_listing uuid) returns table (starts_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select distinct s.at from public.service_listings l
  join public.service_availability a on a.listing_id = l.id
  cross join generate_series(0, 27) as d
  cross join lateral (select (now() at time zone 'Asia/Kolkata')::date + d as day) dd
  cross join lateral generate_series(dd.day + a.start_time, dd.day + a.end_time - make_interval(mins => l.duration_minutes),
    make_interval(mins => l.duration_minutes)) as g (local_at)
  cross join lateral (select g.local_at at time zone 'Asia/Kolkata' as at) s
  where l.id = p_listing and l.status = 'published' and extract(dow from dd.day) = a.weekday and s.at > now() + interval '2 hours'
    and private.service_is_free(l.provider_id, s.at, s.at + make_interval(mins => l.duration_minutes))
  order by 1;
$$;

-- ---------------------------------------------------------------------------
-- Services: requests
-- ---------------------------------------------------------------------------
create function public.request_service(p_listing uuid, p_kind text, p_message text, p_preferred_start timestamptz default null,
  p_sport text default null, p_for uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_client uuid := coalesce(p_for, auth.uid()); l public.service_listings; v_id uuid; v_group text;
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if v_client <> v_user and not (private.is_guardian_of(v_client) and private.is_minor(v_client)) then
    raise exception 'You can only send a request for yourself or a child you are the verified guardian of' using errcode = '42501';
  end if;
  select * into l from public.service_listings where id = p_listing and status = 'published';
  if not found then raise exception 'This service is not taking requests' using errcode = 'P0002'; end if;
  if l.provider_id in (v_user, v_client) then raise exception 'This is your own service' using errcode = 'P0001'; end if;
  if not private.has_consent(v_client, 'services') then
    raise exception 'A parent or guardian needs to give consent for services first. They can do this under Family and consent.' using errcode = '42501';
  end if;
  v_group := coalesce(private.age_group_of(v_client), '18_plus');
  if not v_group = any (l.age_groups) then raise exception 'This service is not offered for this age group' using errcode = 'P0001'; end if;
  if (select count(*) from public.service_requests where created_by = v_user and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You have sent a lot of requests today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  if p_kind = 'slot' and not exists (select 1 from public.service_open_slots(p_listing) o where o.starts_at = p_preferred_start) then
    raise exception 'That time is no longer available. Choose another one.' using errcode = 'P0001';
  end if;
  begin
    insert into public.service_requests (listing_id, listing_title, provider_id, client_id, created_by, kind, preferred_start, sport, message)
    values (l.id, l.title, l.provider_id, v_client, v_user, p_kind, case when p_kind = 'slot' then p_preferred_start end, nullif(trim(p_sport), ''), trim(p_message))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'There is already an open request for this service' using errcode = 'P0001';
  end;
  perform private.log_service_event(v_id, case when v_client = v_user then 'client' else 'guardian' end, 'requested', p_message);
  perform private.notify(l.provider_id, 'services', 'New request: ' || l.title, null, '/workspace/services/requests/' || v_id);
  perform private.notify_member_and_guardians(v_client, 'services', 'Service request sent: ' || l.title,
    'Nothing is booked until the final terms are accepted.', '/workspace/services/requests/' || v_id);
  return v_id;
end $$;

create function public.message_service_request(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_side text;
begin
  select * into r from public.service_requests where id = p_id for update;
  v_side := private.service_side(r.provider_id, r.client_id);
  if v_side is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Write a message first' using errcode = 'P0001'; end if;
  if r.status not in ('new', 'clarification', 'pending', 'disputed') then
    raise exception 'This request is no longer open for questions' using errcode = 'P0001';
  end if;
  if v_side = 'client' and not private.has_consent(r.client_id, 'services') then
    raise exception 'A parent or guardian needs to give consent for services first' using errcode = '42501';
  end if;
  -- 'clarification' means the client owes an answer; 'new' means the provider does.
  update public.service_requests set status = case when status in ('new', 'clarification')
    then case when v_side = 'provider' then 'clarification' else 'new' end else status end where id = p_id;
  perform private.log_service_event(p_id, v_side, 'message', p_note);
  if v_side = 'provider' then
    perform private.notify_member_and_guardians(r.client_id, 'services', 'New message about ' || r.listing_title, null, '/workspace/services/requests/' || p_id);
  else
    perform private.notify(r.provider_id, 'services', 'New message about ' || r.listing_title, null, '/workspace/services/requests/' || p_id);
  end if;
end $$;

create function public.propose_service_terms(p_id uuid, p_starts_at timestamptz, p_duration integer, p_fee integer, p_scope text, p_mode text,
  p_venue text, p_cancellation text, p_refund text) returns integer
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_version int;
begin
  select * into r from public.service_requests where id = p_id and provider_id = auth.uid() for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if r.status not in ('new', 'clarification', 'pending', 'confirmed') then
    raise exception 'Terms cannot be changed at this stage' using errcode = 'P0001';
  end if;
  if r.status = 'confirmed' and r.starts_at <= now() then raise exception 'This session has already started' using errcode = 'P0001'; end if;
  if p_starts_at is null or p_starts_at <= now() then raise exception 'Choose a date and time in the future' using errcode = 'P0001'; end if;
  if not private.service_is_free(r.provider_id, p_starts_at, p_starts_at + make_interval(mins => p_duration), p_id) then
    raise exception 'You already have a confirmed session at that time' using errcode = 'P0001';
  end if;
  v_version := r.terms_version + 1;
  update public.service_terms set status = 'superseded', decided_at = now() where request_id = p_id and status = 'proposed';
  insert into public.service_terms (request_id, version, starts_at, duration_minutes, fee_inr, scope, mode, venue, cancellation_terms, refund_terms)
  values (p_id, v_version, p_starts_at, p_duration, p_fee, trim(p_scope), p_mode, nullif(trim(p_venue), ''), trim(p_cancellation), trim(p_refund));
  -- A confirmed booking keeps its accepted terms until the client agrees to
  -- the new ones.
  update public.service_requests set terms_version = v_version, status = case when status = 'confirmed' then status else 'pending' end where id = p_id;
  perform private.log_service_event(p_id, 'provider', 'terms_proposed', null, v_version);
  perform private.notify_member_and_guardians(r.client_id, 'services', 'Terms to review: ' || r.listing_title,
    'Check the date, fee and cancellation terms. Nothing is booked until they are accepted.', '/workspace/services/requests/' || p_id);
  return v_version;
end $$;

create function public.respond_service_terms(p_id uuid, p_version integer, p_accept boolean, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v public.service_terms; v_side text; v_end timestamptz; v_person uuid; v_href text := '/workspace/services/requests/' || p_id;
begin
  select * into r from public.service_requests where id = p_id for update;
  v_side := private.service_side(r.provider_id, r.client_id);
  if v_side is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if v_side = 'provider' then raise exception 'Only the client can accept these terms' using errcode = '42501'; end if;
  if v_side = 'client' and private.is_minor(r.client_id) then
    raise exception 'A parent or guardian needs to accept these terms' using errcode = '42501';
  end if;
  if v_side = 'guardian' and not private.is_minor(r.client_id) then
    raise exception 'This member is now an adult and decides for themselves' using errcode = '42501';
  end if;
  select * into v from public.service_terms where request_id = p_id and version = r.terms_version;
  if r.status not in ('pending', 'confirmed') or v.version is null or v.status <> 'proposed' then
    raise exception 'There are no terms waiting for a decision' using errcode = 'P0001';
  end if;
  if p_version is distinct from r.terms_version then
    raise exception 'The provider has changed these terms. Review the latest version.' using errcode = 'P0001';
  end if;
  if p_accept is not true then
    update public.service_terms set status = 'declined', accepted_by = null, decided_at = now() where request_id = p_id and version = p_version;
    update public.service_requests set status = case when status = 'confirmed' then status else 'new' end where id = p_id;
    perform private.log_service_event(p_id, v_side, 'terms_declined', p_note, p_version);
    perform private.notify(r.provider_id, 'services', 'Terms not accepted: ' || r.listing_title, nullif(trim(p_note), ''), v_href);
    return;
  end if;
  if not private.has_consent(r.client_id, 'services') then
    raise exception 'Give consent for services under Family and consent first' using errcode = '42501';
  end if;
  if v.starts_at <= now() then raise exception 'That time has passed. Ask the provider for a new one.' using errcode = 'P0001'; end if;
  v_end := v.starts_at + make_interval(mins => v.duration_minutes);
  begin
    update public.service_requests set status = 'confirmed', accepted_version = p_version, starts_at = v.starts_at, ends_at = v_end, contact_user_id = auth.uid()
    where id = p_id;
  exception when exclusion_violation then
    raise exception 'The provider has just been booked at that time. Ask them for a new one.' using errcode = 'P0001';
  end;
  update public.service_terms set status = 'superseded' where request_id = p_id and status = 'accepted';
  update public.service_terms set status = 'accepted', accepted_by = auth.uid(), decided_at = now() where request_id = p_id and version = p_version;
  foreach v_person in array array(select distinct unnest(array[r.provider_id, r.client_id, auth.uid()])) loop
    perform private.set_calendar_entry(v_person, 'service', p_id, r.listing_title, v.starts_at, v_end, false,
      case when v.mode = 'online' then 'Online' else v.venue end, v_href);
  end loop;
  -- For a minor, the provider's contact is the guardian, not the child.
  perform private.grant_contact(r.provider_id, auth.uid(), 'service', p_id, r.listing_title);
  perform private.log_service_event(p_id, v_side, 'terms_accepted', p_note, p_version);
  perform private.notify(r.provider_id, 'services', 'Confirmed: ' || r.listing_title, null, v_href);
  perform private.notify_member_and_guardians(r.client_id, 'services', 'Confirmed: ' || r.listing_title, null, v_href);
end $$;

create function private.clear_service_calendar(p_request uuid) returns void
language sql security definer set search_path = '' as $$
  select private.remove_calendar_entry(user_id, 'service', p_request) from public.calendar_entries where source_type = 'service' and source_id = p_request;
$$;
revoke all on function private.clear_service_calendar(uuid) from public, anon, authenticated;

-- start | complete | dispute | close
create function public.advance_service_request(p_id uuid, p_action text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_side text; v_href text := '/workspace/services/requests/' || p_id; v_note text := nullif(trim(p_note), '');
  v_outcome text; v_title text;
begin
  select * into r from public.service_requests where id = p_id for update;
  v_side := private.service_side(r.provider_id, r.client_id);
  if v_side is null then raise exception 'Request not found' using errcode = 'P0002'; end if;

  if p_action = 'start' then
    if v_side <> 'provider' then raise exception 'Only the provider can start the session' using errcode = '42501'; end if;
    if r.status <> 'confirmed' then raise exception 'Only a confirmed request can start' using errcode = 'P0001'; end if;
    if r.starts_at > now() + interval '1 hour' then raise exception 'You can start this from one hour before the agreed time' using errcode = 'P0001'; end if;
    update public.service_requests set status = 'in_progress' where id = p_id;
    v_title := 'In progress: ';
    perform private.log_service_event(p_id, v_side, 'started', v_note);
  elsif p_action = 'complete' then
    if v_side <> 'provider' then raise exception 'Only the provider can mark this complete' using errcode = '42501'; end if;
    if r.status <> 'in_progress' then raise exception 'Start the session before you complete it' using errcode = 'P0001'; end if;
    update public.service_requests set status = 'completed', completed_at = now() where id = p_id;
    v_title := 'Completed: ';
    perform private.log_service_event(p_id, v_side, 'completed', v_note);
  elsif p_action = 'dispute' then
    if not ((r.status = 'confirmed' and r.starts_at <= now()) or r.status = 'in_progress'
      or (r.status = 'completed' and r.completed_at > now() - interval '14 days')) then
      raise exception 'A problem can be raised from the start of the session until 14 days after it is completed' using errcode = 'P0001';
    end if;
    if v_note is null then raise exception 'Tell us what went wrong' using errcode = 'P0001'; end if;
    update public.service_requests set status = 'disputed', disputed_at = now() where id = p_id;
    insert into public.content_reports (reporter_id, entity_type, entity_id, category, details, priority)
    values (auth.uid(), 'service', r.listing_id::text, 'other', left('Service request dispute: ' || v_href || E'\n\n' || v_note, 4000),
      case when private.is_minor(r.client_id) then 'urgent' else 'normal' end);
    v_title := 'Problem raised: ';
    perform private.log_service_event(p_id, v_side, 'disputed', v_note);
  elsif p_action = 'close' then
    if r.status in ('new', 'clarification', 'pending') then
      v_outcome := case when v_side = 'provider' then 'declined' else 'withdrawn' end;
    elsif r.status = 'confirmed' and r.starts_at > now() then
      if v_side = 'client' and private.is_minor(r.client_id) then
        raise exception 'A parent or guardian needs to cancel a confirmed session' using errcode = '42501';
      end if;
      v_outcome := 'cancelled';
    else
      raise exception 'This request can no longer be cancelled. Raise a problem instead.' using errcode = 'P0001';
    end if;
    if v_note is null and v_outcome <> 'withdrawn' then raise exception 'Give a short reason so the other person knows why' using errcode = 'P0001'; end if;
    update public.service_requests set status = 'closed', outcome = v_outcome where id = p_id;
    update public.service_terms set status = 'superseded', decided_at = now() where request_id = p_id and status = 'proposed';
    perform private.clear_service_calendar(p_id);
    v_title := case v_outcome when 'declined' then 'Request declined: ' when 'withdrawn' then 'Request withdrawn: ' else 'Cancelled: ' end;
    perform private.log_service_event(p_id, v_side, 'closed', v_note);
  else
    raise exception 'Unknown action' using errcode = 'P0001';
  end if;
  if v_side <> 'provider' then perform private.notify(r.provider_id, 'services', v_title || r.listing_title, v_note, v_href); end if;
  perform private.notify_member_and_guardians(r.client_id, 'services', v_title || r.listing_title, v_note, v_href);
end $$;

create function public.resolve_service_dispute(p_id uuid, p_outcome text, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_href text := '/workspace/services/requests/' || p_id;
begin
  if not (private.has_platform_role('moderator') or private.has_platform_role('support')) then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into r from public.service_requests where id = p_id for update;
  if not found or r.status <> 'disputed' then raise exception 'This request is not in dispute' using errcode = 'P0001'; end if;
  if private.service_side(r.provider_id, r.client_id) is not null then
    raise exception 'You cannot decide on your own request' using errcode = '42501';
  end if;
  if p_outcome not in ('completed', 'closed') then raise exception 'Choose an outcome' using errcode = 'P0001'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Explain the decision to both sides' using errcode = 'P0001'; end if;
  update public.service_requests set status = p_outcome, outcome = 'resolved', completed_at = case when p_outcome = 'completed' then coalesce(completed_at, now()) end where id = p_id;
  if p_outcome = 'closed' then perform private.clear_service_calendar(p_id); end if;
  perform private.log_service_event(p_id, 'staff', 'resolved', p_note);
  perform private.notify(r.provider_id, 'services', 'Decision on ' || r.listing_title, trim(p_note), v_href);
  perform private.notify_member_and_guardians(r.client_id, 'services', 'Decision on ' || r.listing_title, trim(p_note), v_href);
end $$;

create function public.submit_service_feedback(p_request uuid, p_rating integer, p_comment text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.service_requests; v_side text; f public.service_feedback; v_slug text;
begin
  select * into r from public.service_requests where id = p_request for update;
  v_side := private.service_side(r.provider_id, r.client_id);
  if v_side is null then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if v_side = 'provider' then raise exception 'Only the client can leave feedback' using errcode = '42501'; end if;
  if r.status <> 'completed' then raise exception 'You can leave feedback once the service is completed' using errcode = 'P0001'; end if;
  if v_side = 'client' and not private.has_consent(r.client_id, 'services') then
    raise exception 'A parent or guardian needs to give consent for services first' using errcode = '42501';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5' using errcode = 'P0001'; end if;
  select * into f from public.service_feedback where request_id = p_request;
  if found and f.status <> 'rejected' then raise exception 'Feedback has already been given for this request' using errcode = 'P0001'; end if;
  insert into public.service_feedback (request_id, listing_id, provider_id, author_id, rating, comment)
  values (p_request, r.listing_id, r.provider_id, auth.uid(), p_rating, nullif(trim(p_comment), ''))
  on conflict (request_id) do update set rating = excluded.rating, comment = excluded.comment, author_id = excluded.author_id, status = 'in_review'
  returning * into f;
  select slug into v_slug from public.service_listings where id = r.listing_id;
  perform private.enqueue_review('feedback', f.id, left(p_rating || ' out of 5 for ' || r.listing_title || coalesce(': ' || f.comment, ''), 300), '/services/' || v_slug);
  return f.id;
end $$;

-- Rejected feedback is invisible to the other side, so the request page
-- asks for its state here instead of reading the table.
create function public.service_feedback_state(p_request uuid) returns text
language sql stable security definer set search_path = '' as $$
  select f.status from public.service_feedback f join public.service_requests r on r.id = f.request_id
  where f.request_id = p_request and private.service_side(r.provider_id, r.client_id) in ('client', 'guardian');
$$;

-- ---------------------------------------------------------------------------
-- Support: programmes
-- ---------------------------------------------------------------------------
create function public.save_support_programme(p_id uuid, p_org uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_old public.support_programmes; v_new public.support_programmes; v_org uuid := p_org; v_committed bigint;
begin
  if p_id is not null then
    select * into v_old from public.support_programmes where id = p_id for update;
    if not found then raise exception 'Programme not found' using errcode = 'P0002'; end if;
    v_org := v_old.org_id;
  end if;
  if not private.has_org_role(v_org, array['owner', 'admin']) then raise exception 'Only an owner or admin of the organisation can do this' using errcode = '42501'; end if;
  if not private.is_org_verified(v_org) then raise exception 'Your organisation needs to be verified before it can offer support' using errcode = '42501'; end if;
  if v_old.status = 'in_review' then raise exception 'This programme is being reviewed. Withdraw it from review to make changes.' using errcode = 'P0001'; end if;
  if v_old.status = 'archived' then raise exception 'This programme is archived' using errcode = 'P0001'; end if;
  v_new := jsonb_populate_record(v_old, p - array['id', 'slug', 'org_id', 'status', 'review_note', 'created_by', 'published_at', 'created_at', 'updated_at']);
  if p_id is null then
    insert into public.support_programmes (slug, org_id, title, description, other_criteria, need_categories, sports, states, min_age, max_age,
      budget_inr, per_person_cap_inr, terms, deadline, created_by)
    values (private.unique_slug('public.support_programmes', v_new.title), v_org, v_new.title, v_new.description, v_new.other_criteria, v_new.need_categories,
      coalesce(v_new.sports, '{}'), coalesce(v_new.states, '{}'), v_new.min_age, v_new.max_age, v_new.budget_inr, v_new.per_person_cap_inr, v_new.terms,
      v_new.deadline, auth.uid()) returning * into v_new;
  else
    select coalesce(sum(committed_inr), 0) into v_committed from public.support_applications where programme_id = p_id;
    if v_new.budget_inr < v_committed then
      raise exception 'The budget cannot be lower than the amount already committed' using errcode = 'P0001';
    end if;
    -- More money or more time needs no second review; different rules do.
    if v_old.status in ('published', 'closed') and (v_old.title, v_old.description, v_old.other_criteria, v_old.need_categories, v_old.sports, v_old.states,
        v_old.min_age, v_old.max_age, v_old.terms) is distinct from (v_new.title, v_new.description, v_new.other_criteria, v_new.need_categories, v_new.sports,
        v_new.states, v_new.min_age, v_new.max_age, v_new.terms) then
      v_new.status := 'in_review';
    end if;
    update public.support_programmes set title = v_new.title, description = v_new.description, other_criteria = v_new.other_criteria,
      need_categories = v_new.need_categories, sports = coalesce(v_new.sports, '{}'), states = coalesce(v_new.states, '{}'), min_age = v_new.min_age,
      max_age = v_new.max_age, budget_inr = v_new.budget_inr, per_person_cap_inr = v_new.per_person_cap_inr, terms = v_new.terms,
      deadline = v_new.deadline, status = v_new.status where id = p_id;
    if v_new.status = 'in_review' then
      perform private.enqueue_review('support_programme', p_id, v_new.title, '/workspace/support/programmes/' || v_old.slug, v_org);
    end if;
  end if;
  perform private.log_audit(case when p_id is null then 'support_programme.created' else 'support_programme.updated' end, 'support_programme', v_new.id::text, v_org);
  return v_new.id;
end $$;

create function public.set_support_programme_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.support_programmes;
begin
  select * into v from public.support_programmes where id = p_id for update;
  if not found or not private.has_org_role(v.org_id, array['owner', 'admin']) then raise exception 'Programme not found' using errcode = 'P0002'; end if;
  if not ((v.status in ('draft', 'rejected') and p_status = 'in_review') or (v.status = 'in_review' and p_status = 'draft')
    or (v.status = 'published' and p_status = 'closed') or (v.status = 'closed' and p_status = 'published')
    or (v.status in ('draft', 'rejected', 'closed') and p_status = 'archived')) then
    raise exception 'That change is not allowed from the current status' using errcode = 'P0001';
  end if;
  if p_status in ('in_review', 'published') then
    if not private.is_org_verified(v.org_id) then raise exception 'Your organisation needs to be verified before it can offer support' using errcode = '42501'; end if;
    if v.deadline < (now() at time zone 'Asia/Kolkata')::date then raise exception 'Move the deadline to a future date first' using errcode = 'P0001'; end if;
  end if;
  if p_status = 'archived' and exists (select 1 from public.support_applications where programme_id = p_id
    and status in ('submitted', 'under_review', 'clarification', 'committed', 'received', 'allocated')) then
    raise exception 'Decide on every application and finish the support you committed before you archive this' using errcode = 'P0001';
  end if;
  if p_status = 'in_review' then
    perform private.enqueue_review('support_programme', p_id, v.title, '/workspace/support/programmes/' || v.slug, v.org_id);
  end if;
  update public.support_programmes set status = p_status where id = p_id;
  perform private.log_audit('support_programme.' || p_status, 'support_programme', p_id::text, v.org_id);
end $$;

-- ---------------------------------------------------------------------------
-- Support: matching and applications
-- ---------------------------------------------------------------------------
create function private.support_person(p_user uuid) returns table (sports text[], state text, age integer)
language sql stable security definer set search_path = '' as $$
  select coalesce((select array_agg(distinct s) from public.athlete_sports x, unnest(array_append(x.secondary_sports, x.primary_sport)) s
      where x.athlete_profile_id = a.id and s is not null), '{}'),
    a.state, extract(year from age((now() at time zone 'Asia/Kolkata')::date, a.date_of_birth))::int
  from (select 1) one left join public.athlete_profiles a on a.user_id = p_user limit 1;
$$;

-- The table belongs to the profile module and may not exist yet, so it is
-- looked up at run time and its categories are mapped to ours.
create function private.support_needs_of(p_user uuid) returns table (id uuid, category text, title text, details text, amount_inr integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if to_regclass('public.support_needs') is null then return; end if;
  return query execute $q$
    select n.id, case when n.category::text in ('fees', 'travel', 'equipment', 'coaching', 'nutrition', 'medical', 'education') then n.category::text else 'other' end,
      left(n.title::text, 160), left(n.details::text, 2000), n.amount_inr::integer
    from public.support_needs n where n.user_id = $1
      and n.status::text not in ('closed', 'met', 'fulfilled', 'archived', 'withdrawn', 'cancelled', 'removed')
    order by n.created_at desc limit 50 $q$ using p_user;
exception when undefined_column then return;
end $$;
revoke all on function private.support_person(uuid), private.support_needs_of(uuid) from public, anon, authenticated;

create function private.support_subject(p_for uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_for is null or p_for = auth.uid() then return auth.uid(); end if;
  if private.is_guardian_of(p_for) and private.is_minor(p_for) then return p_for; end if;
  raise exception 'You can only do this for yourself or a child you are the verified guardian of' using errcode = '42501';
end $$;
revoke all on function private.support_subject(uuid) from public, anon, authenticated;

-- met: true, false, or null when the member has not recorded it.
create function private.support_reasons(p_programme public.support_programmes, p_user uuid, p_categories text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('criterion', c.criterion, 'met', c.met, 'wanted', c.wanted) order by c.pos), '[]'::jsonb)
  from private.support_person(p_user) me cross join lateral (values
    (1, 'sport', cardinality(p_programme.sports) > 0, case when cardinality(me.sports) > 0 then me.sports && p_programme.sports end, array_to_string(p_programme.sports, ', ')),
    (2, 'state', cardinality(p_programme.states) > 0, me.state = any (p_programme.states), array_to_string(p_programme.states, ', ')),
    (3, 'age', num_nonnulls(p_programme.min_age, p_programme.max_age) > 0,
      case when me.age is not null then me.age >= coalesce(p_programme.min_age, 0) and me.age <= coalesce(p_programme.max_age, 200) end,
      concat_ws('-', p_programme.min_age, p_programme.max_age)),
    (4, 'need', true, case when cardinality(p_categories) > 0 then p_categories && p_programme.need_categories end, array_to_string(p_programme.need_categories, ', '))
  ) as c (pos, criterion, applies, met, wanted) where c.applies;
$$;
revoke all on function private.support_reasons(public.support_programmes, uuid, text[]) from public, anon, authenticated;

create function public.my_support_needs(p_for uuid default null) returns table (id uuid, category text, title text, details text, amount_inr integer)
language sql stable security definer set search_path = '' as $$
  select n.* from private.support_needs_of(private.support_subject(p_for)) n;
$$;

-- Compares the member's own record with each programme's published criteria
-- and nothing else. The answer goes to the member only; a sponsor learns
-- about someone when they apply.
create function public.support_matches(p_for uuid default null) returns table (programme_id uuid, reasons jsonb, is_match boolean)
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := private.support_subject(p_for); v_categories text[];
begin
  select array_agg(distinct n.category) into v_categories from private.support_needs_of(v_user) n;
  return query
    select p.id, r.reasons, not r.reasons @> '[{"met": false}]' and r.reasons @> '[{"met": true}]'
    from public.support_programmes p cross join lateral (select private.support_reasons(p, v_user, coalesce(v_categories, '{}')) as reasons) r
    where p.status = 'published' and p.deadline >= (now() at time zone 'Asia/Kolkata')::date and private.is_org_verified(p.org_id);
end $$;

create function public.apply_for_support(p_programme uuid, p_need_id uuid, p_category text, p_title text, p_details text, p_amount integer,
  p_accept_terms boolean, p_share_consent boolean, p_for uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := private.support_subject(p_for); p public.support_programmes; v_id uuid; v_reasons jsonb; me record; v_sport text;
begin
  select * into p from public.support_programmes where id = p_programme and status = 'published' for share;
  if not found or not private.is_org_verified(p.org_id) then raise exception 'This programme is not open' using errcode = 'P0002'; end if;
  if p.deadline < (now() at time zone 'Asia/Kolkata')::date then raise exception 'The deadline for this programme has passed' using errcode = 'P0001'; end if;
  if private.has_org_role(p.org_id) then raise exception 'You are on this organisation''s team, so you cannot apply' using errcode = 'P0001'; end if;
  if p_accept_terms is not true or p_share_consent is not true then
    raise exception 'Agree to the terms and to sharing your details with the sponsor' using errcode = 'P0001';
  end if;
  if not private.has_consent(v_user, 'applications') then
    raise exception 'A parent or guardian needs to give consent for applications first. They can do this under Family and consent.' using errcode = '42501';
  end if;
  if p_need_id is not null and not exists (select 1 from private.support_needs_of(v_user) n where n.id = p_need_id) then
    raise exception 'Choose one of your own support needs' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the amount you need' using errcode = 'P0001'; end if;
  if p_amount > p.per_person_cap_inr then raise exception 'The amount is above this programme''s limit for one person' using errcode = 'P0001'; end if;
  v_reasons := private.support_reasons(p, v_user, array[p_category]);
  if v_reasons @> '[{"met": false}]' then
    raise exception 'This does not meet the programme''s published criteria' using errcode = 'P0001';
  end if;
  select * into me from private.support_person(v_user);
  v_sport := coalesce((select s from unnest(me.sports) s where s = any (p.sports) limit 1), me.sports[1]);
  begin
    insert into public.support_applications (programme_id, org_id, applicant_id, submitted_by, need_id, need_category, need_title, need_details,
      amount_requested_inr, shared_sport, shared_state, shared_age_group)
    values (p.id, p.org_id, v_user, auth.uid(), p_need_id, p_category, trim(p_title), nullif(trim(p_details), ''), p_amount, v_sport, me.state, private.age_group_of(v_user))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'There is already an active application to this programme' using errcode = 'P0001';
  end;
  insert into public.support_records (application_id, side, stage) values (v_id, case when v_user = auth.uid() then 'applicant' else 'guardian' end, 'submitted');
  perform private.log_audit('support_application.submitted', 'support_application', v_id::text, p.org_id);
  perform private.notify_org(p.org_id, array['owner', 'admin'], 'support', 'New application: ' || p.title, null, '/workspace/support/applications/' || v_id);
  perform private.notify_member_and_guardians(v_user, 'support', 'Applied for support: ' || p.title, null, '/workspace/support/applications/' || v_id);
  return v_id;
end $$;

create function private.tell_support_sides(p_app public.support_applications, p_side text, p_title text, p_body text) returns void
language sql security definer set search_path = '' as $$
  select private.notify_org(p_app.org_id, array['owner', 'admin'], 'support', p_title, p_body, '/workspace/support/applications/' || p_app.id) where p_side <> 'sponsor';
  select private.notify_member_and_guardians(p_app.applicant_id, 'support', p_title, p_body, '/workspace/support/applications/' || p_app.id);
$$;
revoke all on function private.tell_support_sides(public.support_applications, text, text, text) from public, anon, authenticated;

-- under_review | clarification | declined (sponsor) · note (either side) · withdrawn (applicant)
create function public.update_support_application(p_id uuid, p_action text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.support_applications; v_side text; v_note text := nullif(trim(p_note), ''); v_status text; v_title text;
begin
  select * into a from public.support_applications where id = p_id for update;
  v_side := private.support_side(a.org_id, a.applicant_id);
  if v_side is null then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if v_side = 'applicant' and not private.has_consent(a.applicant_id, 'applications') then
    raise exception 'A parent or guardian needs to give consent for applications first' using errcode = '42501';
  end if;
  v_status := a.status;
  if p_action in ('under_review', 'clarification', 'declined') then
    if v_side <> 'sponsor' then raise exception 'Only the sponsor can do this' using errcode = '42501'; end if;
    if a.status not in ('submitted', 'under_review', 'clarification') or a.status = p_action then
      raise exception 'That change is not allowed from the current status' using errcode = 'P0001';
    end if;
    if p_action <> 'under_review' and v_note is null then raise exception 'Write a short message to the applicant' using errcode = 'P0001'; end if;
    v_status := p_action;
    v_title := case p_action when 'under_review' then 'Your application is being reviewed' when 'clarification' then 'The sponsor has a question' else 'Decision on your application' end;
  elsif p_action = 'note' then
    if a.status in ('declined', 'withdrawn', 'cancelled') then raise exception 'This application is closed' using errcode = 'P0001'; end if;
    if v_note is null then raise exception 'Write a message first' using errcode = 'P0001'; end if;
    -- An answer from the applicant puts the ball back with the sponsor.
    if a.status = 'clarification' and v_side <> 'sponsor' then v_status := 'under_review'; end if;
    v_title := 'New message about your support application';
  elsif p_action = 'withdrawn' then
    if v_side = 'sponsor' then raise exception 'Only the applicant can withdraw' using errcode = '42501'; end if;
    if a.status not in ('submitted', 'under_review', 'clarification', 'committed') then
      raise exception 'Support has already been received, so this can no longer be withdrawn' using errcode = 'P0001';
    end if;
    v_status := 'withdrawn'; v_title := 'Application withdrawn';
  else
    raise exception 'Unknown action' using errcode = 'P0001';
  end if;
  update public.support_applications set status = v_status, committed_inr = case when v_status = 'withdrawn' then 0 else committed_inr end where id = p_id;
  insert into public.support_records (application_id, side, stage, note) values (p_id, v_side, p_action, v_note);
  if v_status in ('withdrawn', 'declined') then
    update public.document_shares s set revoked_at = now() from public.support_record_documents d join public.support_records r on r.id = d.record_id
    where r.application_id = p_id and s.document_id = d.document_id and s.grantee_org_id = a.org_id and s.context = 'support:' || p_id and s.revoked_at is null;
  end if;
  perform private.log_audit('support_application.' || p_action, 'support_application', p_id::text, a.org_id);
  perform private.tell_support_sides(a, v_side, v_title, v_note);
end $$;

create function public.commit_support(p_id uuid, p_amount integer, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.support_applications; p public.support_programmes; v_used bigint; v_contact uuid;
begin
  select * into a from public.support_applications where id = p_id;
  if not found or not private.has_org_role(a.org_id, array['owner', 'admin']) then raise exception 'Application not found' using errcode = 'P0002'; end if;
  -- Locking the programme first makes two commitments queue up, so they
  -- cannot both spend the last of the budget.
  select * into p from public.support_programmes where id = a.programme_id for update;
  select * into a from public.support_applications where id = p_id for update;
  if not private.is_org_verified(a.org_id) then raise exception 'Your organisation needs to be verified first' using errcode = '42501'; end if;
  if private.support_side(a.org_id, a.applicant_id) <> 'sponsor' then raise exception 'You cannot decide on your own application' using errcode = '42501'; end if;
  if a.status not in ('submitted', 'under_review', 'clarification') then raise exception 'A decision has already been made on this application' using errcode = 'P0001'; end if;
  if p.status not in ('published', 'closed', 'in_review') then raise exception 'This programme is not active' using errcode = 'P0001'; end if;
  if not private.has_consent(a.applicant_id, 'applications') then
    raise exception 'Guardian consent for this applicant is no longer in force' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount' using errcode = 'P0001'; end if;
  if p_amount > p.per_person_cap_inr then raise exception 'The amount is above the limit for one person' using errcode = 'P0001'; end if;
  select coalesce(sum(committed_inr), 0) into v_used from public.support_applications where programme_id = p.id;
  if v_used + p_amount > p.budget_inr then
    raise exception 'Only ₹% of the budget is left', p.budget_inr - v_used using errcode = 'P0001';
  end if;
  update public.support_applications set status = 'committed', committed_inr = p_amount where id = p_id;
  insert into public.support_records (application_id, side, stage, amount_inr, note) values (p_id, 'sponsor', 'committed', p_amount, nullif(trim(p_note), ''));
  -- For a minor the sponsor talks to the guardian, never directly to the child.
  for v_contact in select guardian_user_id from public.guardian_links where child_user_id = a.applicant_id and status = 'verified' and private.is_minor(a.applicant_id)
    union all select a.applicant_id where not private.is_minor(a.applicant_id) loop
    perform private.grant_contact(auth.uid(), v_contact, 'support', p_id, p.title);
  end loop;
  perform private.log_audit('support_application.committed', 'support_application', p_id::text, a.org_id, null, jsonb_build_object('amount_inr', p_amount));
  perform private.tell_support_sides(a, 'sponsor', 'Support committed: ' || p.title, nullif(trim(p_note), ''));
end $$;

-- Gives back whatever has not been received yet.
create function public.release_support(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.support_applications; v_received int; v_used int;
begin
  select * into a from public.support_applications where id = p_id for update;
  if not found or not private.has_org_role(a.org_id, array['owner', 'admin']) or private.support_side(a.org_id, a.applicant_id) <> 'sponsor' then
    raise exception 'Application not found' using errcode = 'P0002';
  end if;
  if a.status not in ('committed', 'received', 'allocated') then raise exception 'There is no open commitment to reduce' using errcode = 'P0001'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Give a short reason so the applicant knows why' using errcode = 'P0001'; end if;
  select coalesce(sum(amount_inr) filter (where stage = 'received'), 0), coalesce(sum(amount_inr) filter (where stage = 'utilised'), 0)
    into v_received, v_used from public.support_records where application_id = p_id;
  if v_received >= a.committed_inr then raise exception 'The full amount has already been received' using errcode = 'P0001'; end if;
  update public.support_applications set committed_inr = v_received,
    status = case when v_received = 0 then 'cancelled' when v_used = v_received then 'utilised' else status end where id = p_id;
  insert into public.support_records (application_id, side, stage, amount_inr, note) values (p_id, 'sponsor', 'released', a.committed_inr - v_received, trim(p_reason));
  perform private.log_audit('support_application.released', 'support_application', p_id::text, a.org_id, p_reason, jsonb_build_object('amount_inr', a.committed_inr - v_received));
  perform private.tell_support_sides(a, 'sponsor', 'Your support commitment was reduced', trim(p_reason));
end $$;

-- The recipient (or guardian) records money received, what it is set aside
-- for, and what it was spent on. Either side can add a dated note with
-- evidence, for example the sponsor's proof of transfer.
create function public.record_support(p_id uuid, p_stage text, p_amount integer, p_date date, p_note text, p_documents uuid[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare a public.support_applications; v_side text; v_record uuid; v_note text := nullif(trim(p_note), ''); v_received int := 0; v_allocated int := 0; v_utilised int := 0; v_docs int; v_person uuid;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  select * into a from public.support_applications where id = p_id for update;
  v_side := private.support_side(a.org_id, a.applicant_id);
  if v_side is null then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if a.status not in ('committed', 'received', 'allocated') and not (p_stage = 'note' and a.status = 'utilised') then
    raise exception 'Records can be added once support has been committed' using errcode = 'P0001';
  end if;
  if p_stage not in ('received', 'allocated', 'utilised', 'note') then raise exception 'Unknown record type' using errcode = 'P0001'; end if;
  if p_date is null or p_date > v_today or p_date < (a.created_at at time zone 'Asia/Kolkata')::date then
    raise exception 'Choose a date between the application and today' using errcode = 'P0001';
  end if;
  if v_side = 'applicant' and not private.has_consent(a.applicant_id, 'applications') then
    raise exception 'A parent or guardian needs to give consent for applications first' using errcode = '42501';
  end if;
  if p_stage <> 'note' then
    if v_side = 'sponsor' then raise exception 'Only the person receiving support can record this' using errcode = '42501'; end if;
    if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount' using errcode = 'P0001'; end if;
    select coalesce(sum(amount_inr) filter (where stage = 'received'), 0), coalesce(sum(amount_inr) filter (where stage = 'allocated'), 0),
      coalesce(sum(amount_inr) filter (where stage = 'utilised'), 0) into v_received, v_allocated, v_utilised
    from public.support_records where application_id = p_id;
    if p_stage = 'received' and v_received + p_amount > a.committed_inr then raise exception 'That is more than the amount committed' using errcode = 'P0001'; end if;
    if p_stage = 'allocated' and v_allocated + p_amount > v_received then raise exception 'That is more than the amount received' using errcode = 'P0001'; end if;
    if p_stage = 'utilised' and v_utilised + p_amount > v_allocated then raise exception 'That is more than the amount set aside' using errcode = 'P0001'; end if;
    if p_stage in ('allocated', 'utilised') and v_note is null then raise exception 'Say what this amount is for' using errcode = 'P0001'; end if;
  elsif v_note is null then
    raise exception 'Write a note first' using errcode = 'P0001';
  end if;
  select count(*) into v_docs from public.member_documents where id = any (coalesce(p_documents, '{}')) and user_id = auth.uid();
  if v_docs <> cardinality(coalesce(p_documents, '{}')) then raise exception 'Attach only your own documents' using errcode = '42501'; end if;
  if p_stage = 'utilised' and v_docs = 0 then raise exception 'Attach a bill, receipt or other proof of spending' using errcode = 'P0001'; end if;

  insert into public.support_records (application_id, side, stage, amount_inr, occurred_on, note)
  values (p_id, v_side, p_stage, case when p_stage <> 'note' then p_amount end, p_date, v_note) returning id into v_record;
  insert into public.support_record_documents (record_id, document_id, title) select v_record, d.id, d.title from public.member_documents d where d.id = any (p_documents);
  if v_side = 'sponsor' then
    for v_person in select a.applicant_id union select guardian_user_id from public.guardian_links
      where child_user_id = a.applicant_id and status = 'verified' and private.is_minor(a.applicant_id) loop
      insert into public.document_shares (document_id, grantee_user_id, context) select unnest(p_documents), v_person, 'support:' || p_id;
    end loop;
  else
    insert into public.document_shares (document_id, grantee_org_id, context) select unnest(p_documents), a.org_id, 'support:' || p_id;
    -- Child and guardian both keep sight of what the other one attached.
    for v_person in select u from (select a.applicant_id as u union select guardian_user_id from public.guardian_links
      where child_user_id = a.applicant_id and status = 'verified' and private.is_minor(a.applicant_id)) x where u <> auth.uid() loop
      insert into public.document_shares (document_id, grantee_user_id, context) select unnest(p_documents), v_person, 'support:' || p_id;
    end loop;
  end if;
  update public.support_applications set status = case
    when p_stage = 'utilised' and v_utilised + p_amount = a.committed_inr then 'utilised'
    when p_stage in ('allocated', 'utilised') then 'allocated'
    when p_stage = 'received' and a.status = 'committed' then 'received'
    else status end where id = p_id;
  perform private.log_audit('support_application.' || p_stage, 'support_application', p_id::text, a.org_id, null, jsonb_build_object('amount_inr', p_amount, 'record_id', v_record));
  perform private.tell_support_sides(a, v_side, case p_stage when 'received' then 'Support received' when 'allocated' then 'Support set aside'
    when 'utilised' then 'Support spent' else 'New update on support' end, v_note);
end $$;

-- ---------------------------------------------------------------------------
-- Support: impact. Aggregates only. Below five people every figure that
-- could point at someone is withheld, and small groups are merged until the
-- merged group is five or more, so subtraction reveals nothing either.
-- ---------------------------------------------------------------------------
create function private.suppress_small_groups(p_counts jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare g record; v_shown jsonb := '[]'; v_small int := 0;
begin
  for g in select key, value::int as n from jsonb_each_text(coalesce(p_counts, '{}'::jsonb)) order by value::int, key loop
    if g.n < 5 or (v_small > 0 and v_small < 5) then v_small := v_small + g.n;
    else v_shown := jsonb_build_array(jsonb_build_object('group', g.key, 'people', g.n)) || v_shown; end if;
  end loop;
  return jsonb_build_object('groups', v_shown, 'other', case when v_small >= 5 then v_small end);
end $$;
revoke all on function private.suppress_small_groups(jsonb) from public, anon, authenticated;

create function public.support_impact(p_programme uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare p public.support_programmes; n int; v_applied int; v jsonb;
begin
  select * into p from public.support_programmes where id = p_programme;
  if not found or not (private.has_org_role(p.org_id, array['owner', 'admin']) or private.has_platform_role('moderator')) then
    raise exception 'Programme not found' using errcode = 'P0002';
  end if;
  select count(distinct applicant_id), count(distinct applicant_id) filter (where committed_inr > 0) into v_applied, n
  from public.support_applications where programme_id = p_programme;
  v := jsonb_build_object('budget_inr', p.budget_inr, 'applicants', case when v_applied >= 5 or v_applied = 0 then v_applied end,
    'supported', case when n >= 5 or n = 0 then n end, 'suppressed', n between 1 and 4);
  if n < 5 then return v; end if;
  return v || (
    with s as (select id, committed_inr, need_category, coalesce(shared_sport, 'Not stated') as sport, coalesce(shared_state, 'Not stated') as state,
        case when shared_age_group = '18_plus' then 'adults' when shared_age_group is null then 'not_stated' else 'juniors' end as age
      from public.support_applications where programme_id = p_programme and committed_inr > 0),
    money as (select coalesce(sum(r.amount_inr) filter (where r.stage = 'received'), 0) as received, coalesce(sum(r.amount_inr) filter (where r.stage = 'allocated'), 0) as allocated,
      coalesce(sum(r.amount_inr) filter (where r.stage = 'utilised'), 0) as utilised from public.support_records r join s on s.id = r.application_id)
    select jsonb_build_object('committed_inr', (select sum(committed_inr) from s), 'received_inr', money.received, 'allocated_inr', money.allocated, 'utilised_inr', money.utilised,
      'by_need', private.suppress_small_groups((select jsonb_object_agg(k, c) from (select need_category k, count(*) c from s group by 1) x)),
      'by_sport', private.suppress_small_groups((select jsonb_object_agg(k, c) from (select sport k, count(*) c from s group by 1) x)),
      'by_state', private.suppress_small_groups((select jsonb_object_agg(k, c) from (select state k, count(*) c from s group by 1) x)),
      'by_age', private.suppress_small_groups((select jsonb_object_agg(k, c) from (select age k, count(*) c from s group by 1) x)))
    from money);
end $$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array['save_service(uuid, jsonb)', 'set_service_status(uuid, text)',
    'submit_service_credential(uuid, text, text, integer, integer, text, uuid[])',
    'search_services(text, text, text, text, text, text, boolean, integer, integer)', 'service_open_slots(uuid)',
    'request_service(uuid, text, text, timestamptz, text, uuid)', 'message_service_request(uuid, text)',
    'propose_service_terms(uuid, timestamptz, integer, integer, text, text, text, text, text)',
    'respond_service_terms(uuid, integer, boolean, text)', 'advance_service_request(uuid, text, text)',
    'resolve_service_dispute(uuid, text, text)', 'submit_service_feedback(uuid, integer, text)', 'service_feedback_state(uuid)',
    'save_support_programme(uuid, uuid, jsonb)', 'set_support_programme_status(uuid, text)', 'my_support_needs(uuid)', 'support_matches(uuid)',
    'apply_for_support(uuid, uuid, text, text, text, integer, boolean, boolean, uuid)', 'update_support_application(uuid, text, text)',
    'commit_support(uuid, integer, text)', 'release_support(uuid, text)', 'record_support(uuid, text, integer, date, text, uuid[])', 'support_impact(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.search_services(text, text, text, text, text, text, boolean, integer, integer), public.service_open_slots(uuid) to anon;
