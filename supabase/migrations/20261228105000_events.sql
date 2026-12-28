-- Events: organiser-run competitions, trials and camps with categories,
-- registration (eligibility, guardian consent, capacity, waitlist),
-- check-in, announcements and results.
--
-- Nothing here is written directly by clients. Every change goes through an
-- RPC below. Lock order is always event -> category -> registration, so
-- concurrent registrations, decisions and cancellations can't deadlock.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  org_id uuid not null references public.organisations (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 160),
  sport text not null check (char_length(sport) between 2 and 80),
  summary text check (char_length(summary) <= 240),
  description text check (char_length(description) <= 8000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  registration_opens_at timestamptz,
  registration_closes_at timestamptz not null,
  is_online boolean not null default false,
  venue_name text check (char_length(venue_name) <= 160),
  address text check (char_length(address) <= 300),
  city text check (char_length(city) <= 80),
  state text check (char_length(state) <= 80),
  eligibility text check (char_length(eligibility) <= 2000),
  rules text check (char_length(rules) <= 8000),
  terms text check (char_length(terms) <= 8000),
  terms_version integer not null default 1,
  approval_mode text not null default 'auto' check (approval_mode in ('auto', 'manual')),
  waitlist_enabled boolean not null default true,
  status text not null default 'draft'
    check (status in ('draft', 'in_review', 'published', 'rejected', 'cancelled', 'completed', 'removed')),
  cancel_reason text check (char_length(cancel_reason) <= 1000),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at >= starts_at),
  check (registration_closes_at <= ends_at),
  check (registration_opens_at is null or registration_opens_at < registration_closes_at)
);
create index events_discovery_idx on public.events (status, starts_at);
create index events_org_idx on public.events (org_id, starts_at desc);
create index events_sport_idx on public.events (sport) where status = 'published';
create index events_state_idx on public.events (state) where status = 'published';

-- Never shown on the public page: who runs it, the joining link (confirmed
-- registrants only, through get_event_joining_details) and review feedback.
create table public.event_private (
  event_id uuid primary key references public.events (id) on delete cascade,
  created_by uuid references auth.users (id) on delete set null,
  contact_user_id uuid references auth.users (id) on delete set null,
  joining_details text check (char_length(joining_details) <= 2000),
  review_note text,
  updated_at timestamptz not null default now()
);
create index event_private_created_by_idx on public.event_private (created_by);
create index event_private_contact_idx on public.event_private (contact_user_id);

create table public.event_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  discipline text check (char_length(discipline) <= 120),
  gender text not null default 'open' check (gender in ('open', 'female', 'male')),
  min_age smallint check (min_age between 3 and 100),
  max_age smallint check (max_age between 3 and 100),
  capacity integer check (capacity between 1 and 100000),
  fee_inr integer not null default 0 check (fee_inr between 0 and 1000000),
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  check (min_age is null or max_age is null or min_age <= max_age)
);
create index event_categories_event_idx on public.event_categories (event_id, position);

create table public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default 'EV-' || upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  event_id uuid not null references public.events (id) on delete cascade,
  category_id uuid not null references public.event_categories (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  registered_by uuid references auth.users (id) on delete set null,
  status text not null check (status in ('pending', 'confirmed', 'waitlisted', 'rejected', 'withdrawn', 'cancelled')),
  note text check (char_length(note) <= 500),
  decision_note text check (char_length(decision_note) <= 1000),
  terms_version integer not null,
  terms_accepted_at timestamptz not null default now(),
  fee_inr integer not null default 0,
  payment_status text not null default 'not_required'
    check (payment_status in ('not_required', 'pending', 'paid', 'refund_due', 'refunded')),
  payment_method text check (payment_method in ('cash', 'upi', 'bank_transfer', 'other')),
  payment_note text check (char_length(payment_note) <= 500),
  payment_recorded_by uuid references auth.users (id) on delete set null,
  payment_recorded_at timestamptz,
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users (id) on delete set null,
  queued_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index event_registrations_active_idx on public.event_registrations (category_id, user_id)
  where status in ('pending', 'confirmed', 'waitlisted');
create index event_registrations_event_idx on public.event_registrations (event_id, status);
create index event_registrations_category_idx on public.event_registrations (category_id, status, queued_at);
create index event_registrations_user_idx on public.event_registrations (user_id, created_at desc);
create index event_registrations_by_idx on public.event_registrations (registered_by);

create table public.event_announcements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  category_id uuid references public.event_categories (id) on delete set null,
  audience text not null default 'confirmed' check (audience in ('confirmed', 'all')),
  title text not null check (char_length(trim(title)) between 3 and 120),
  body text not null check (char_length(trim(body)) between 3 and 2000),
  recipients integer not null default 0,
  sent_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index event_announcements_event_idx on public.event_announcements (event_id, created_at desc);

-- One result sheet per category. It carries where the results came from,
-- so provenance and verification apply to the whole sheet.
create table public.event_result_sheets (
  category_id uuid primary key references public.event_categories (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  source text not null check (source in ('electronic_timing', 'official_scoresheet', 'referee_report', 'federation_record', 'manual_entry')),
  source_detail text check (char_length(source_detail) <= 300),
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  corrected_at timestamptz,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'submitted', 'under_review', 'clarification', 'verified', 'rejected', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index event_result_sheets_event_idx on public.event_result_sheets (event_id);

create table public.event_results (
  registration_id uuid primary key references public.event_registrations (id) on delete cascade,
  category_id uuid not null references public.event_result_sheets (category_id) on delete cascade,
  outcome text not null default 'finished' check (outcome in ('finished', 'did_not_start', 'did_not_finish', 'disqualified')),
  placement integer check (placement between 1 and 100000),
  mark text check (char_length(mark) <= 60),
  note text check (char_length(note) <= 300),
  recorded_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (outcome <> 'finished' or placement is not null or mark is not null),
  check (outcome = 'finished' or placement is null)
);
create index event_results_category_idx on public.event_results (category_id, placement);

create table public.event_result_changes (
  id bigint generated always as identity primary key,
  category_id uuid not null references public.event_categories (id) on delete cascade,
  registration_id uuid not null references public.event_registrations (id) on delete cascade,
  before jsonb,
  after jsonb,
  reason text not null,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index event_result_changes_category_idx on public.event_result_changes (category_id, changed_at desc);
create index event_result_changes_registration_idx on public.event_result_changes (registration_id);

do $$
declare t text;
begin
  foreach t in array array['events', 'event_private', 'event_registrations', 'event_result_sheets', 'event_results'] loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
  foreach t in array array['events', 'event_private', 'event_categories', 'event_registrations', 'event_announcements',
    'event_result_sheets', 'event_results', 'event_result_changes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant select on public.events, public.event_categories, public.event_result_sheets to anon;

-- ---------------------------------------------------------------------------
-- Read predicates
-- ---------------------------------------------------------------------------
create function private.can_manage_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e where e.id = p_event
    and private.has_org_role(e.org_id, array['owner', 'admin', 'organiser']));
$$;

-- The caller, or a child they are a verified guardian of, has registered.
create function private.is_event_registrant(p_event uuid, p_category uuid default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_registrations r where r.event_id = p_event
    and (p_category is null or r.category_id = p_category)
    and (r.user_id = (select auth.uid()) or private.is_guardian_of(r.user_id)));
$$;

create function private.can_view_event(p_event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e join public.organisations o on o.id = e.org_id
      where e.id = p_event and e.status in ('published', 'cancelled', 'completed') and o.status = 'active' and o.is_public)
    or private.can_manage_event(p_event) or private.is_event_registrant(p_event) or private.has_platform_role('moderator');
$$;
revoke all on function private.can_manage_event(uuid), private.is_event_registrant(uuid, uuid), private.can_view_event(uuid) from public;
grant execute on function private.can_manage_event(uuid), private.is_event_registrant(uuid, uuid) to anon, authenticated;

create policy "public, team, registrants and moderators" on public.events for select to anon, authenticated
  using ((status in ('published', 'cancelled', 'completed')
      and exists (select 1 from public.organisations o where o.id = org_id and o.status = 'active' and o.is_public))
    or private.has_org_role(org_id, array['owner', 'admin', 'organiser'])
    or (select private.has_platform_role('moderator'))
    or private.is_event_registrant(id));
create policy "team" on public.event_private for select to authenticated using (private.can_manage_event(event_id));
create policy "follows the event" on public.event_categories for select to anon, authenticated
  using (exists (select 1 from public.events e where e.id = event_id));
create policy "participant, guardian or team" on public.event_registrations for select to authenticated
  using (user_id = (select auth.uid()) or private.is_guardian_of(user_id) or private.can_manage_event(event_id));
create policy "team or registrants" on public.event_announcements for select to authenticated
  using (private.can_manage_event(event_id) or private.is_event_registrant(event_id, category_id));
create policy "published or team" on public.event_result_sheets for select to anon, authenticated
  using ((status = 'published' and exists (select 1 from public.events e where e.id = event_id)) or private.can_manage_event(event_id));
-- Published results reach everyone else through get_event_results, which
-- masks juniors.
create policy "own published or team" on public.event_results for select to authenticated
  using (exists (select 1 from public.event_result_sheets s join public.event_registrations r on r.id = registration_id
    where s.category_id = event_results.category_id
      and (private.can_manage_event(s.event_id)
        or (s.status = 'published' and (r.user_id = (select auth.uid()) or private.is_guardian_of(r.user_id))))));
create policy "own or team" on public.event_result_changes for select to authenticated
  using (exists (select 1 from public.event_registrations r where r.id = registration_id));

-- ---------------------------------------------------------------------------
-- Internal writers
-- ---------------------------------------------------------------------------

-- Locks the event for its organiser, or raises.
create function private.lock_managed_event(p_event uuid) returns public.events
language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if not private.can_manage_event(p_event) then raise exception 'You don''t have permission to manage this event' using errcode = '42501'; end if;
  select * into e from public.events where id = p_event for update;
  return e;
end $$;

-- Tells the participant and, for a minor, every verified guardian.
create function private.notify_registration(p_registration uuid, p_title text, p_body text default null) returns void
language sql security definer set search_path = '' as $$
  select private.notify(person, 'events', p_title, p_body, '/workspace/events/' || p_registration)
  from (
    select r.user_id as person from public.event_registrations r where r.id = p_registration
    union
    select l.guardian_user_id from public.event_registrations r join public.guardian_links l on l.child_user_id = r.user_id
    where r.id = p_registration and l.status = 'verified' and private.is_minor(r.user_id)
  ) people;
$$;

-- A confirmed place in a live event is on the calendar; anything else isn't.
create function private.sync_registration_calendar(p_registration uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.event_registrations; e public.events; v_category text;
begin
  select * into r from public.event_registrations where id = p_registration;
  select * into e from public.events where id = r.event_id;
  if r.status = 'confirmed' and e.status in ('published', 'completed') then
    select name into v_category from public.event_categories where id = r.category_id;
    perform private.set_calendar_entry(r.user_id, 'event', r.id, e.title || ' (' || v_category || ')', e.starts_at, e.ends_at, false,
      left(case when e.is_online then 'Online' else concat_ws(', ', e.venue_name, e.city) end, 200), '/workspace/events/' || r.id);
  else
    perform private.remove_calendar_entry(r.user_id, 'event', r.id);
  end if;
end $$;

-- Registrant and organiser may message each other. For a minor the
-- conversation is with their guardians; the minor is included only when a
-- guardian has consented to messaging.
create function private.grant_event_contact(p_registration uuid) returns void
language sql security definer set search_path = '' as $$
  select private.grant_contact(person, p.contact_user_id, 'event', e.id, e.title)
  from public.event_registrations r join public.events e on e.id = r.event_id join public.event_private p on p.event_id = e.id
  cross join lateral (
    select r.user_id as person where private.has_consent(r.user_id, 'messaging')
    union
    select l.guardian_user_id from public.guardian_links l
    where l.child_user_id = r.user_id and l.status = 'verified' and private.is_minor(r.user_id)
  ) people
  where r.id = p_registration;
$$;

-- Fills free places from the waitlist, first come first served. The caller
-- already holds the category lock.
create function private.promote_waitlist(p_category uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.event_categories; e public.events; v_next uuid;
begin
  select * into c from public.event_categories where id = p_category;
  select * into e from public.events where id = c.event_id;
  if e.status <> 'published' or e.starts_at <= now() then return; end if;
  loop
    exit when c.capacity is not null
      and (select count(*) from public.event_registrations where category_id = p_category and status = 'confirmed') >= c.capacity;
    select id into v_next from public.event_registrations
    where category_id = p_category and status = 'waitlisted' and private.has_consent(user_id, 'events')
    order by queued_at, id limit 1 for update;
    exit when not found;
    update public.event_registrations set status = 'confirmed' where id = v_next;
    perform private.sync_registration_calendar(v_next);
    perform private.log_audit('event.waitlist_promoted', 'event_registration', v_next::text, e.org_id);
    perform private.notify_registration(v_next, 'A place opened up: ' || e.title, 'You''ve moved off the waitlist and your place is confirmed.');
  end loop;
end $$;

create function private.end_registration(p_registration uuid, p_status text, p_note text default null) returns void
language sql security definer set search_path = '' as $$
  update public.event_registrations set status = p_status, decision_note = coalesce(p_note, decision_note),
    payment_status = case payment_status when 'paid' then 'refund_due' when 'pending' then 'not_required' else payment_status end
  where id = p_registration;
  select private.sync_registration_calendar(p_registration);
$$;

-- When consent for events ends, a minor's upcoming places are given up.
create function private.withdraw_unconsented_registrations(p_child uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if private.has_consent(p_child, 'events') then return; end if;
  for r in
    select g.id, g.category_id, g.status, e.title, e.org_id, e.id as event_id
    from public.event_registrations g join public.events e on e.id = g.event_id
    where g.user_id = p_child and g.status in ('pending', 'confirmed', 'waitlisted') and e.starts_at > now()
    order by g.category_id
  loop
    perform 1 from public.event_categories where id = r.category_id for update;
    perform private.end_registration(r.id, 'withdrawn', 'Guardian consent for events was withdrawn');
    perform private.log_audit('event.registration_withdrawn', 'event_registration', r.id::text, r.org_id, 'Guardian consent withdrawn');
    perform private.notify_registration(r.id, 'Registration withdrawn: ' || r.title, 'Guardian consent for events is no longer in place.');
    if r.status = 'confirmed' then perform private.promote_waitlist(r.category_id); end if;
  end loop;
end $$;

create function private.events_on_consent_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.withdraw_unconsented_registrations(new.child_user_id);
  return null;
end $$;
create trigger guardian_consents_withdraw_events after update of status on public.guardian_consents
  for each row when (new.purpose = 'events' and new.status = 'withdrawn') execute function private.events_on_consent_change();
create trigger guardian_links_withdraw_events after update of status on public.guardian_links
  for each row when (old.status = 'verified' and new.status <> 'verified') execute function private.events_on_consent_change();

create function private.events_on_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e public.events; r record;
begin
  select * into e from public.events where id = new.entity_id for update;
  if not found then return null; end if;
  if new.status = 'approved' and e.status in ('in_review', 'published', 'rejected', 'removed') then
    update public.events set status = 'published', published_at = coalesce(published_at, now()) where id = e.id;
  elsif new.status = 'rejected' and e.status in ('in_review', 'published', 'removed') then
    update public.events set status = 'rejected' where id = e.id;
  elsif new.status = 'removed' then
    update public.events set status = 'removed' where id = e.id;
  else
    return null;
  end if;
  update public.event_private set review_note = new.reason where event_id = e.id;
  for r in select id from public.event_registrations where event_id = e.id and status in ('pending', 'confirmed', 'waitlisted') loop
    perform private.sync_registration_calendar(r.id);
    if new.status <> 'approved' and e.status = 'published' then
      perform private.notify_registration(r.id, 'Event on hold: ' || e.title, 'SportFo has taken this event down for now. Please don''t travel until you hear it''s back on.');
    elsif new.status = 'approved' and e.status in ('rejected', 'removed') then
      perform private.notify_registration(r.id, 'Event back on: ' || e.title, 'This event is live again and your registration still stands.');
    end if;
  end loop;
  return null;
end $$;
create trigger review_queue_events after update of status on public.review_queue
  for each row when (new.entity_type = 'event' and new.status <> 'pending') execute function private.events_on_review();

create function private.events_on_verification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.event_result_sheets set verification_status = case new.status when 'withdrawn' then 'unverified' else new.status end
  where category_id::text = new.subject_id;
  return null;
end $$;
create trigger verification_requests_event_results after insert or update of status on public.verification_requests
  for each row when (new.subject_type = 'event_result') execute function private.events_on_verification();

-- ---------------------------------------------------------------------------
-- Organiser: create, edit, submit, cancel, complete
-- ---------------------------------------------------------------------------
create function public.save_event(p_org uuid, p_event uuid, p_details jsonb, p_categories jsonb) returns table (event_id uuid, event_slug text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_user uuid := auth.uid(); old public.events; e public.events; c jsonb; v_cat public.event_categories;
  v_id uuid; v_keep uuid[] := '{}'; v_pos smallint := 0; v_booked int; r record; v_moved boolean; v_reworded boolean; v_contact uuid;
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_event is null then
    if not private.has_org_role(p_org, array['owner', 'admin', 'organiser']) then
      raise exception 'You don''t have permission to create events for this organisation' using errcode = '42501';
    end if;
    if not exists (select 1 from public.organisations where id = p_org and status = 'active') then
      raise exception 'This organisation is suspended' using errcode = 'P0001';
    end if;
  else
    old := private.lock_managed_event(p_event);
    if old.org_id <> p_org then raise exception 'Event not found' using errcode = 'P0002'; end if;
    if old.status = 'in_review' then raise exception 'This event is being reviewed. Take it back to draft to edit it.' using errcode = 'P0001'; end if;
    if old.status not in ('draft', 'rejected', 'published') then raise exception 'This event can no longer be edited' using errcode = 'P0001'; end if;
  end if;

  -- populate_record gives typed values and ignores anything that isn't a column.
  e := jsonb_populate_record(null::public.events, p_details - array['id', 'slug', 'org_id', 'status', 'terms_version', 'published_at', 'created_at', 'updated_at', 'cancel_reason']);
  if e.title is null or e.sport is null or e.starts_at is null or e.ends_at is null or e.registration_closes_at is null then
    raise exception 'Add a name, sport, dates and a registration deadline' using errcode = 'P0001';
  end if;
  if e.ends_at < e.starts_at then raise exception 'The event can''t end before it starts' using errcode = 'P0001'; end if;
  if e.registration_closes_at > e.ends_at then raise exception 'Registration must close before the event ends' using errcode = 'P0001'; end if;
  if e.registration_opens_at >= e.registration_closes_at then raise exception 'Registration must open before it closes' using errcode = 'P0001'; end if;
  if coalesce(jsonb_array_length(p_categories), 0) not between 1 and 60 then raise exception 'Add at least one category' using errcode = 'P0001'; end if;
  v_contact := coalesce((p_details ->> 'contact_user_id')::uuid, v_user);
  if not exists (select 1 from public.organisation_members m where m.org_id = p_org and m.user_id = v_contact and m.status = 'active') then
    raise exception 'The contact person must be on your organisation''s team' using errcode = 'P0001';
  end if;

  if p_event is null then
    insert into public.events (slug, org_id, title, sport, summary, description, starts_at, ends_at, registration_opens_at, registration_closes_at,
      is_online, venue_name, address, city, state, eligibility, rules, terms, approval_mode, waitlist_enabled)
    values (private.unique_slug('public.events', e.title), p_org, trim(e.title), e.sport, e.summary, e.description, e.starts_at, e.ends_at,
      e.registration_opens_at, e.registration_closes_at, coalesce(e.is_online, false), e.venue_name, e.address, e.city, e.state, e.eligibility,
      e.rules, e.terms, coalesce(e.approval_mode, 'auto'), coalesce(e.waitlist_enabled, true))
    returning * into e;
    insert into public.event_private (event_id, created_by, contact_user_id, joining_details)
    values (e.id, v_user, v_contact, nullif(trim(p_details ->> 'joining_details'), ''));
    perform private.log_audit('event.created', 'event', e.id::text, p_org);
  else
    if old.status = 'published' and e.starts_at is distinct from old.starts_at and e.starts_at <= now() then
      raise exception 'Choose a start in the future' using errcode = 'P0001';
    end if;
    update public.events set title = trim(e.title), sport = e.sport, summary = e.summary, description = e.description, starts_at = e.starts_at,
      ends_at = e.ends_at, registration_opens_at = e.registration_opens_at, registration_closes_at = e.registration_closes_at,
      is_online = coalesce(e.is_online, false), venue_name = e.venue_name, address = e.address, city = e.city, state = e.state,
      eligibility = e.eligibility, rules = e.rules, terms = e.terms, approval_mode = coalesce(e.approval_mode, 'auto'),
      waitlist_enabled = coalesce(e.waitlist_enabled, true),
      terms_version = old.terms_version + (case when (e.terms, e.rules) is distinct from (old.terms, old.rules) then 1 else 0 end)
    where id = p_event returning * into e;
    update public.event_private set contact_user_id = v_contact, joining_details = nullif(trim(p_details ->> 'joining_details'), '')
    where event_id = p_event;
    perform private.log_audit('event.updated', 'event', e.id::text, p_org);
  end if;

  for c in select value from jsonb_array_elements(p_categories) loop
    v_id := nullif(c ->> 'id', '')::uuid;
    v_pos := v_pos + 1;
    if v_id is null then
      insert into public.event_categories (event_id, name, discipline, gender, min_age, max_age, capacity, fee_inr, position)
      values (e.id, trim(c ->> 'name'), nullif(trim(c ->> 'discipline'), ''), coalesce(c ->> 'gender', 'open'), (c ->> 'min_age')::smallint,
        (c ->> 'max_age')::smallint, (c ->> 'capacity')::int, coalesce((c ->> 'fee_inr')::int, 0), v_pos)
      returning id into v_id;
    else
      select * into v_cat from public.event_categories where id = v_id and event_categories.event_id = e.id for update;
      if not found then raise exception 'That category is not part of this event' using errcode = 'P0002'; end if;
      select count(*) filter (where status = 'confirmed') into v_booked from public.event_registrations where category_id = v_id;
      if (c ->> 'capacity')::int < v_booked then
        raise exception '% already has % confirmed. Set at least that many places.', v_cat.name, v_booked using errcode = 'P0001';
      end if;
      if (v_cat.gender, v_cat.min_age, v_cat.max_age) is distinct from (coalesce(c ->> 'gender', 'open'), (c ->> 'min_age')::smallint, (c ->> 'max_age')::smallint)
        and exists (select 1 from public.event_registrations where category_id = v_id and status in ('pending', 'confirmed', 'waitlisted')) then
        raise exception 'People have registered for %, so its age and gender rules can''t change', v_cat.name using errcode = 'P0001';
      end if;
      update public.event_categories set name = trim(c ->> 'name'), discipline = nullif(trim(c ->> 'discipline'), ''),
        gender = coalesce(c ->> 'gender', 'open'), min_age = (c ->> 'min_age')::smallint, max_age = (c ->> 'max_age')::smallint,
        capacity = (c ->> 'capacity')::int, fee_inr = coalesce((c ->> 'fee_inr')::int, 0), position = v_pos
      where id = v_id;
      -- A larger capacity frees places for the waitlist.
      perform private.promote_waitlist(v_id);
    end if;
    v_keep := v_keep || v_id;
  end loop;
  if exists (select 1 from public.event_registrations r where r.event_id = e.id and r.category_id <> all (v_keep)) then
    raise exception 'A category with registrations can''t be removed' using errcode = 'P0001';
  end if;
  delete from public.event_categories where event_categories.event_id = e.id and id <> all (v_keep);

  if old.status = 'published' then
    v_moved := (e.starts_at, e.ends_at, e.is_online, e.venue_name, e.address, e.city) is distinct from
      (old.starts_at, old.ends_at, old.is_online, old.venue_name, old.address, old.city);
    v_reworded := (e.title, e.summary, e.description, e.eligibility, e.rules, e.terms, e.sport) is distinct from
      (old.title, old.summary, old.description, old.eligibility, old.rules, old.terms, old.sport);
    for r in select id from public.event_registrations where event_registrations.event_id = e.id and status in ('pending', 'confirmed', 'waitlisted') loop
      perform private.sync_registration_calendar(r.id);
      if v_moved then
        perform private.notify_registration(r.id, 'Date or venue changed: ' || e.title, 'Check the new details before you travel.');
      end if;
    end loop;
    -- The event stays live, but new wording goes back to moderators.
    if v_reworded then perform private.enqueue_review('event', e.id, e.title, '/events/' || e.slug, p_org); end if;
  end if;
  return query select e.id, e.slug;
end $$;

create function public.submit_event(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events; v_missing text;
begin
  e := private.lock_managed_event(p_event);
  if e.status not in ('draft', 'rejected') then raise exception 'This event has already been submitted' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.organisations where id = e.org_id and status = 'active' and is_public) then
    raise exception 'Your organisation''s page must be active and public before you can publish events' using errcode = 'P0001';
  end if;
  if e.starts_at <= now() or e.registration_closes_at <= now() then
    raise exception 'The start and the registration deadline must be in the future' using errcode = 'P0001';
  end if;
  v_missing := case when coalesce(trim(e.description), '') = '' then 'a description'
    when coalesce(trim(e.terms), '') = '' then 'terms for participants'
    when not e.is_online and (coalesce(e.venue_name, '') = '' or coalesce(e.city, '') = '' or coalesce(e.state, '') = '') then 'the venue, city and state' end;
  if v_missing is not null then raise exception 'Add % before you submit', v_missing using errcode = 'P0001'; end if;
  update public.events set status = 'in_review' where id = p_event;
  update public.event_private set review_note = null where event_id = p_event;
  perform private.enqueue_review('event', e.id, e.title, '/events/' || e.slug, e.org_id);
end $$;

create function public.recall_event(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  e := private.lock_managed_event(p_event);
  if e.status <> 'in_review' then raise exception 'This event isn''t in review' using errcode = 'P0001'; end if;
  update public.events set status = 'draft' where id = p_event;
  delete from public.review_queue where entity_type = 'event' and entity_id = p_event and status = 'pending';
  perform private.log_audit('event.recalled', 'event', p_event::text, e.org_id);
end $$;

create function public.delete_event_draft(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  e := private.lock_managed_event(p_event);
  if e.status not in ('draft', 'rejected') or e.published_at is not null then
    raise exception 'Only an event that was never published can be deleted' using errcode = 'P0001';
  end if;
  delete from public.review_queue where entity_type = 'event' and entity_id = p_event;
  delete from public.events where id = p_event;
  perform private.log_audit('event.deleted', 'event', p_event::text, e.org_id, null, jsonb_build_object('title', e.title));
end $$;

create function public.cancel_event(p_event uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events; r record;
begin
  e := private.lock_managed_event(p_event);
  if e.status <> 'published' then raise exception 'Only a published event can be cancelled' using errcode = 'P0001'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Tell registrants why the event is cancelled' using errcode = 'P0001'; end if;
  update public.events set status = 'cancelled', cancel_reason = trim(p_reason) where id = p_event;
  perform 1 from public.event_categories where event_id = p_event order by id for update;
  for r in select id from public.event_registrations where event_id = p_event and status in ('pending', 'confirmed', 'waitlisted') loop
    perform private.end_registration(r.id, 'cancelled');
    perform private.notify_registration(r.id, 'Event cancelled: ' || e.title, trim(p_reason));
  end loop;
  perform private.log_audit('event.cancelled', 'event', p_event::text, e.org_id, trim(p_reason));
end $$;

create function public.complete_event(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events;
begin
  e := private.lock_managed_event(p_event);
  if e.status <> 'published' then raise exception 'Only a published event can be completed' using errcode = 'P0001'; end if;
  if e.starts_at > now() then raise exception 'This event hasn''t started yet' using errcode = 'P0001'; end if;
  update public.events set status = 'completed' where id = p_event;
  perform private.log_audit('event.completed', 'event', p_event::text, e.org_id);
end $$;

-- ---------------------------------------------------------------------------
-- Registration
-- ---------------------------------------------------------------------------
create function public.register_for_event(p_category uuid, p_terms_version integer, p_participant uuid default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); v_person uuid := coalesce(p_participant, auth.uid()); e public.events; c public.event_categories;
  v_event uuid; v_dob date; v_gender text; v_age int; v_status text; v_id uuid; v_self boolean;
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  v_self := v_person = v_user;
  if not v_self and not private.is_guardian_of(v_person) then
    raise exception 'You can only register yourself or a child you are the verified guardian of' using errcode = '42501';
  end if;
  select event_id into v_event from public.event_categories where id = p_category;
  select * into e from public.events where id = v_event for share;
  if not found or not private.can_view_event(e.id) then raise exception 'Event not found' using errcode = 'P0002'; end if;
  select * into c from public.event_categories where id = p_category for update;
  if e.status <> 'published' or e.starts_at <= now() or not exists (select 1 from public.organisations where id = e.org_id and status = 'active') then
    raise exception 'Registration is closed for this event' using errcode = 'P0001';
  end if;
  if e.registration_opens_at > now() then raise exception 'Registration hasn''t opened yet' using errcode = 'P0001'; end if;
  if e.registration_closes_at <= now() then raise exception 'Registration has closed' using errcode = 'P0001'; end if;
  if p_terms_version is distinct from e.terms_version then
    raise exception 'The event''s terms have changed. Read them again and accept to continue.' using errcode = 'P0001';
  end if;
  if not private.has_consent(v_person, 'events') then
    raise exception '%', case when v_self then 'A parent or guardian needs to give consent for events before you can register. They can do this in Family and consent.'
      else 'Give your consent for events in Family and consent, then register your child.' end using errcode = 'P0001';
  end if;

  select date_of_birth, gender into v_dob, v_gender from public.athlete_profiles where user_id = v_person;
  if c.min_age is not null or c.max_age is not null then
    if v_dob is null then raise exception 'This category has an age limit. Add your date of birth to your athlete profile first.' using errcode = 'P0001'; end if;
    v_age := extract(year from age((e.starts_at at time zone 'Asia/Kolkata')::date, v_dob));
    if v_age < c.min_age or v_age > c.max_age then
      raise exception 'Age on the event day will be %, which is outside this category', v_age using errcode = 'P0001';
    end if;
  end if;
  if c.gender <> 'open' and v_gender is distinct from c.gender then
    raise exception '%', case when v_gender is null then 'This category is for one gender. Add your gender to your athlete profile first.'
      else 'This category is for ' || case c.gender when 'female' then 'female' else 'male' end || ' participants' end using errcode = 'P0001';
  end if;
  if exists (select 1 from public.event_registrations where category_id = p_category and user_id = v_person and status in ('pending', 'confirmed', 'waitlisted')) then
    raise exception 'Already registered for this category' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.event_registrations where category_id = p_category and user_id = v_person and status = 'rejected') then
    raise exception 'The organiser did not accept an earlier registration for this category. Message them if you think that''s a mistake.' using errcode = 'P0001';
  end if;

  v_status := case when e.approval_mode = 'manual' then 'pending'
    when c.capacity is null or (select count(*) from public.event_registrations where category_id = p_category and status = 'confirmed') < c.capacity then 'confirmed'
    else 'waitlisted' end;
  if v_status = 'waitlisted' and not e.waitlist_enabled then raise exception 'This category is full' using errcode = 'P0001'; end if;
  insert into public.event_registrations (event_id, category_id, user_id, registered_by, status, note, terms_version, fee_inr, payment_status)
  values (e.id, p_category, v_person, v_user, v_status, nullif(trim(p_note), ''), e.terms_version, c.fee_inr, case when c.fee_inr > 0 then 'pending' else 'not_required' end)
  returning id into v_id;
  perform private.sync_registration_calendar(v_id);
  perform private.grant_event_contact(v_id);
  perform private.log_audit('event.registered', 'event_registration', v_id::text, e.org_id, null, jsonb_build_object('event_id', e.id, 'terms_version', e.terms_version, 'by_guardian', not v_self));
  perform private.notify_registration(v_id,
    case v_status when 'confirmed' then 'Registration confirmed: ' when 'waitlisted' then 'On the waitlist: ' else 'Registration received: ' end || e.title,
    case v_status when 'pending' then 'The organiser will review it and you''ll hear from us.' when 'waitlisted' then 'We''ll tell you if a place opens up.' end);
  if v_status = 'pending' then
    perform private.notify_org(e.org_id, array['owner', 'admin', 'organiser'], 'events', 'New registration to review: ' || e.title, null,
      '/workspace/organisations/' || (select slug from public.organisations where id = e.org_id) || '/events/' || e.id || '/registrations?status=pending');
  end if;
  return v_id;
end $$;

create function public.withdraw_event_registration(p_registration uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.event_registrations; e public.events;
begin
  select * into r from public.event_registrations where id = p_registration;
  if not found or auth.uid() is null or not (r.user_id = auth.uid() or private.is_guardian_of(r.user_id)) then
    raise exception 'Registration not found' using errcode = 'P0002';
  end if;
  select * into e from public.events where id = r.event_id for share;
  perform 1 from public.event_categories where id = r.category_id for update;
  select * into r from public.event_registrations where id = p_registration for update;
  if r.status not in ('pending', 'confirmed', 'waitlisted') then raise exception 'This registration has already ended' using errcode = 'P0001'; end if;
  if e.starts_at <= now() then raise exception 'The event has started, so message the organiser instead' using errcode = 'P0001'; end if;
  perform private.end_registration(r.id, 'withdrawn');
  perform private.log_audit('event.registration_withdrawn', 'event_registration', r.id::text, e.org_id);
  perform private.notify_registration(r.id, 'Registration withdrawn: ' || e.title);
  if r.status = 'confirmed' then perform private.promote_waitlist(r.category_id); end if;
end $$;

-- "Ask the organiser" before registering. Returns who to message.
create function public.request_event_contact(p_event uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_contact uuid; e public.events;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  select * into e from public.events where id = p_event;
  if not found or not private.can_view_event(p_event) then raise exception 'Event not found' using errcode = 'P0002'; end if;
  if not private.has_consent(auth.uid(), 'messaging') then
    raise exception 'A parent or guardian needs to give consent for messaging first. They can also ask the organiser for you.' using errcode = 'P0001';
  end if;
  select contact_user_id into v_contact from public.event_private where event_id = p_event;
  if v_contact is null then
    select m.user_id into v_contact from public.organisation_members m where m.org_id = e.org_id and m.role = 'owner' and m.status = 'active' order by m.created_at limit 1;
  end if;
  if v_contact is null then raise exception 'This organiser can''t receive messages right now' using errcode = 'P0001'; end if;
  if v_contact = auth.uid() then raise exception 'You are the contact for this event' using errcode = 'P0001'; end if;
  perform private.grant_contact(auth.uid(), v_contact, 'event', p_event, e.title);
  return v_contact;
end $$;

-- Joining link or gate details, for confirmed participants and the team only.
create function public.get_event_joining_details(p_event uuid) returns text
language sql stable security definer set search_path = '' as $$
  select p.joining_details from public.event_private p where p.event_id = p_event and (
    private.can_manage_event(p_event) or exists (select 1 from public.event_registrations r where r.event_id = p_event and r.status = 'confirmed'
      and (r.user_id = (select auth.uid()) or private.is_guardian_of(r.user_id))));
$$;

-- ---------------------------------------------------------------------------
-- Organiser: decisions, check-in, payments, announcements
-- ---------------------------------------------------------------------------
create function public.decide_event_registrations(p_event uuid, p_registrations uuid[], p_status text, p_note text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare e public.events; r record; v_free int; v_count int := 0; v_note text := nullif(trim(p_note), ''); v_promote uuid[] := '{}'; v_cat uuid;
begin
  e := private.lock_managed_event(p_event);
  if p_status not in ('confirmed', 'rejected', 'waitlisted') then raise exception 'Unknown decision' using errcode = 'P0001'; end if;
  if e.status not in ('published', 'completed') then raise exception 'This event isn''t open for decisions' using errcode = 'P0001'; end if;
  if coalesce(cardinality(p_registrations), 0) not between 1 and 200 then raise exception 'Choose between 1 and 200 registrations' using errcode = 'P0001'; end if;
  perform 1 from public.event_categories where event_id = p_event order by id for update;
  for r in
    select g.*, c.name as category_name, c.capacity from public.event_registrations g join public.event_categories c on c.id = g.category_id
    where g.id = any (p_registrations) and g.event_id = p_event order by g.queued_at for update of g
  loop
    if r.status = p_status then continue; end if;
    if not ((r.status = 'pending') or (r.status = 'waitlisted' and p_status in ('confirmed', 'rejected')) or (r.status = 'confirmed' and p_status = 'rejected')) then
      raise exception 'Registration % can''t be changed from its current status', r.reference using errcode = 'P0001';
    end if;
    if r.status = 'confirmed' and v_note is null then raise exception 'Give a reason when you remove a confirmed participant' using errcode = 'P0001'; end if;
    if p_status = 'confirmed' then
      if not private.has_consent(r.user_id, 'events') then
        raise exception 'Registration % is for a junior whose guardian consent is no longer in place', r.reference using errcode = 'P0001';
      end if;
      v_free := r.capacity - (select count(*) from public.event_registrations where category_id = r.category_id and status = 'confirmed');
      if v_free <= 0 then
        raise exception '% is full. Add places or move people to the waitlist. Nothing was changed.', r.category_name using errcode = 'P0001';
      end if;
    end if;
    if p_status = 'rejected' then
      perform private.end_registration(r.id, 'rejected', v_note);
      if r.status = 'confirmed' then v_promote := v_promote || r.category_id; end if;
    else
      update public.event_registrations set status = p_status, decision_note = v_note where id = r.id;
      perform private.sync_registration_calendar(r.id);
    end if;
    perform private.log_audit('event.registration_' || p_status, 'event_registration', r.id::text, e.org_id, v_note);
    perform private.notify_registration(r.id, case p_status when 'confirmed' then 'Place confirmed: ' when 'waitlisted' then 'On the waitlist: ' else 'Registration not accepted: ' end || e.title, v_note);
    v_count := v_count + 1;
  end loop;
  for v_cat in select distinct unnest(v_promote) loop perform private.promote_waitlist(v_cat); end loop;
  return v_count;
end $$;

create function public.set_event_check_in(p_registration uuid, p_present boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.event_registrations; e public.events; v_today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  select * into r from public.event_registrations where id = p_registration;
  e := private.lock_managed_event(r.event_id);
  select * into r from public.event_registrations where id = p_registration for update;
  if e.status not in ('published', 'completed') or r.status <> 'confirmed' then raise exception 'Only confirmed participants can be checked in' using errcode = 'P0001'; end if;
  if v_today not between (e.starts_at at time zone 'Asia/Kolkata')::date and (e.ends_at at time zone 'Asia/Kolkata')::date then
    raise exception 'Check-in is open only on the days of the event' using errcode = 'P0001';
  end if;
  update public.event_registrations set checked_in_at = case when p_present then coalesce(checked_in_at, now()) end,
    checked_in_by = case when p_present then auth.uid() end where id = p_registration;
  perform private.log_audit(case when p_present then 'event.checked_in' else 'event.check_in_undone' end, 'event_registration', p_registration::text, e.org_id);
end $$;

-- Payments made outside SportFo. Online payment is never marked here.
create function public.record_event_payment(p_registration uuid, p_status text, p_method text default null, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.event_registrations; e public.events; v_note text := nullif(trim(p_note), '');
begin
  select * into r from public.event_registrations where id = p_registration;
  e := private.lock_managed_event(r.event_id);
  select * into r from public.event_registrations where id = p_registration for update;
  if not ((r.payment_status = 'pending' and p_status = 'paid') or (r.payment_status = 'paid' and p_status in ('pending', 'refunded'))
    or (r.payment_status = 'refund_due' and p_status = 'refunded')) then
    raise exception 'That payment change isn''t possible from the current status' using errcode = 'P0001';
  end if;
  if p_status = 'paid' and (p_method is null or p_method not in ('cash', 'upi', 'bank_transfer', 'other')) then
    raise exception 'Choose how the fee was paid' using errcode = 'P0001';
  end if;
  if p_status = 'pending' and v_note is null then raise exception 'Say why you are undoing this payment' using errcode = 'P0001'; end if;
  update public.event_registrations set payment_status = p_status, payment_method = case when p_status = 'pending' then null else coalesce(p_method, payment_method) end,
    payment_note = v_note, payment_recorded_by = auth.uid(), payment_recorded_at = now() where id = p_registration;
  perform private.log_audit('event.payment_' || p_status, 'event_registration', p_registration::text, e.org_id, v_note,
    jsonb_build_object('from', r.payment_status, 'amount_inr', r.fee_inr, 'method', p_method));
  perform private.notify_registration(p_registration, case p_status when 'paid' then 'Payment recorded: ' when 'refunded' then 'Refund recorded: ' else 'Payment record undone: ' end || e.title);
end $$;

create function public.announce_to_event(p_event uuid, p_title text, p_body text, p_category uuid default null, p_audience text default 'confirmed') returns integer
language plpgsql security definer set search_path = '' as $$
declare e public.events; r record; v_id uuid; v_count int := 0;
begin
  e := private.lock_managed_event(p_event);
  if e.status not in ('published', 'completed', 'cancelled') then raise exception 'Publish the event before you send announcements' using errcode = 'P0001'; end if;
  if coalesce(char_length(trim(p_title)), 0) not between 3 and 120 or coalesce(char_length(trim(p_body)), 0) not between 3 and 2000 then
    raise exception 'Add a short subject and a message' using errcode = 'P0001';
  end if;
  if p_category is not null and not exists (select 1 from public.event_categories where id = p_category and event_id = p_event) then
    raise exception 'That category is not part of this event' using errcode = 'P0002';
  end if;
  if (select count(*) from public.event_announcements where event_id = p_event and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You can send up to 10 announcements a day' using errcode = 'P0001';
  end if;
  insert into public.event_announcements (event_id, category_id, audience, title, body, sent_by)
  values (p_event, p_category, p_audience, trim(p_title), trim(p_body), auth.uid()) returning id into v_id;
  for r in select id from public.event_registrations where event_id = p_event and (p_category is null or category_id = p_category)
    and (status = 'confirmed' or (p_audience = 'all' and status in ('pending', 'waitlisted')) or (e.status = 'cancelled' and status = 'cancelled')) loop
    perform private.notify_registration(r.id, trim(p_title), left(trim(p_body), 300));
    v_count := v_count + 1;
  end loop;
  if v_count = 0 then raise exception 'There is nobody to send this to yet' using errcode = 'P0001'; end if;
  update public.event_announcements set recipients = v_count where id = v_id;
  perform private.log_audit('event.announced', 'event', p_event::text, e.org_id, null, jsonb_build_object('announcement_id', v_id, 'recipients', v_count));
  return v_count;
end $$;

-- The organiser's list. Consent for events covers sharing a junior's name
-- and age with the organiser, so the name is masked if that consent ends.
create function private.event_registrant_rows(p_event uuid) returns table (
  registration_id uuid, reference text, user_id uuid, category_id uuid, category_name text, category_position smallint, status text, display_name text, sportfo_id text,
  is_junior boolean, age_on_day integer, gender text, note text, decision_note text, fee_inr integer, payment_status text, payment_method text,
  payment_note text, checked_in_at timestamptz, by_guardian boolean, terms_version integer, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, r.reference, r.user_id, r.category_id, c.name, c.position, r.status,
    case when v.visible then coalesce(a.full_name, g.display_name, 'SportFo member') else 'Junior member' end,
    case when v.visible then u.sportfo_id end, private.is_minor(r.user_id),
    case when v.visible then extract(year from age((e.starts_at at time zone 'Asia/Kolkata')::date, a.date_of_birth))::int end,
    case when v.visible then a.gender end, r.note, r.decision_note, r.fee_inr, r.payment_status, r.payment_method, r.payment_note, r.checked_in_at,
    r.registered_by is distinct from r.user_id, r.terms_version, r.created_at
  from public.event_registrations r
  join public.events e on e.id = r.event_id
  join public.event_categories c on c.id = r.category_id
  cross join lateral (select private.has_consent(r.user_id, 'events') as visible) v
  left join public.sportfo_users u on u.user_id = r.user_id
  left join public.athlete_profiles a on a.user_id = r.user_id
  left join lateral (select display_name from public.registrations x where x.user_id = r.user_id and x.status in ('submitted', 'verified')
    order by registered_at desc limit 1) g on true
  where r.event_id = p_event;
$$;

create function public.get_event_registrants(p_event uuid, p_category uuid default null, p_status text default null, p_query text default null,
  p_limit integer default 20, p_offset integer default 0) returns table (
  registration_id uuid, reference text, user_id uuid, category_id uuid, category_name text, status text, display_name text, sportfo_id text,
  is_junior boolean, age_on_day integer, gender text, note text, decision_note text, fee_inr integer, payment_status text, payment_method text,
  payment_note text, checked_in_at timestamptz, by_guardian boolean, created_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not private.can_manage_event(p_event) then raise exception 'Not permitted' using errcode = '42501'; end if;
  return query
  select r.registration_id, r.reference, r.user_id, r.category_id, r.category_name, r.status, r.display_name, r.sportfo_id, r.is_junior, r.age_on_day,
    r.gender, r.note, r.decision_note, r.fee_inr, r.payment_status, r.payment_method, r.payment_note, r.checked_in_at, r.by_guardian, r.created_at,
    count(*) over ()
  from private.event_registrant_rows(p_event) r
  where (p_category is null or r.category_id = p_category) and (p_status is null or r.status = p_status)
    and (coalesce(trim(p_query), '') = '' or strpos(lower(concat_ws(' ', r.display_name, r.reference, r.sportfo_id)), lower(trim(p_query))) > 0)
  order by r.category_position, r.created_at, r.registration_id
  limit least(greatest(p_limit, 1), 1000) offset greatest(p_offset, 0);
end $$;

-- Same rows for the CSV download, and every download leaves an audit entry.
create function public.export_event_registrants(p_event uuid) returns table (
  reference text, display_name text, sportfo_id text, category_name text, status text, age_on_day integer, gender text, is_junior boolean,
  by_guardian boolean, fee_inr integer, payment_status text, payment_method text, checked_in_at timestamptz, note text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare e public.events;
begin
  e := private.lock_managed_event(p_event);
  perform private.log_audit('event.registrants_exported', 'event', p_event::text, e.org_id, null,
    jsonb_build_object('rows', (select count(*) from public.event_registrations where event_id = p_event)));
  return query select r.reference, r.display_name, r.sportfo_id, r.category_name, r.status, r.age_on_day, r.gender, r.is_junior, r.by_guardian,
    r.fee_inr, r.payment_status, r.payment_method, r.checked_in_at, r.note, r.created_at
  from private.event_registrant_rows(p_event) r order by r.category_position, r.created_at;
end $$;

-- ---------------------------------------------------------------------------
-- Results
-- ---------------------------------------------------------------------------
create function public.save_event_results(p_category uuid, p_source text, p_source_detail text, p_results jsonb, p_reason text default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  e public.events; s public.event_result_sheets; v_event uuid; x jsonb; v_new public.event_results; v_old public.event_results;
  v_keep uuid[] := '{}'; v_changes int := 0; v_reason text := nullif(trim(p_reason), ''); v_before jsonb; v_after jsonb;
begin
  select event_id into v_event from public.event_categories where id = p_category;
  e := private.lock_managed_event(v_event);
  if e.status not in ('published', 'completed') or e.starts_at > now() then raise exception 'Results can be recorded once the event has started' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_results) is distinct from 'array' then raise exception 'Results are missing' using errcode = 'P0001'; end if;
  insert into public.event_result_sheets (category_id, event_id, source, source_detail)
  values (p_category, e.id, p_source, nullif(trim(p_source_detail), '')) on conflict (category_id) do nothing;
  select * into s from public.event_result_sheets where category_id = p_category for update;
  if s.status = 'published' and v_reason is null then raise exception 'Say what you are correcting and why' using errcode = 'P0001'; end if;

  for x in select value from jsonb_array_elements(p_results) loop
    v_new := jsonb_populate_record(null::public.event_results, x);
    v_new.outcome := coalesce(v_new.outcome, 'finished');
    v_new.mark := nullif(trim(v_new.mark), '');
    v_new.note := nullif(trim(v_new.note), '');
    if v_new.outcome <> 'finished' then v_new.placement := null; end if;
    if v_new.outcome = 'finished' and v_new.placement is null and v_new.mark is null then continue; end if;
    if not exists (select 1 from public.event_registrations where id = v_new.registration_id and category_id = p_category and status = 'confirmed') then
      raise exception 'Results can only be recorded for confirmed participants in this category' using errcode = 'P0001';
    end if;
    select * into v_old from public.event_results where registration_id = v_new.registration_id;
    v_before := case when found then jsonb_build_object('outcome', v_old.outcome, 'placement', v_old.placement, 'mark', v_old.mark, 'note', v_old.note) end;
    v_after := jsonb_build_object('outcome', v_new.outcome, 'placement', v_new.placement, 'mark', v_new.mark, 'note', v_new.note);
    v_keep := v_keep || v_new.registration_id;
    if v_before is not distinct from v_after then continue; end if;
    insert into public.event_results (registration_id, category_id, outcome, placement, mark, note, recorded_by)
    values (v_new.registration_id, p_category, v_new.outcome, v_new.placement, v_new.mark, v_new.note, auth.uid())
    on conflict (registration_id) do update set outcome = excluded.outcome, placement = excluded.placement, mark = excluded.mark, note = excluded.note, recorded_by = excluded.recorded_by;
    v_changes := v_changes + 1;
    if s.status = 'published' then
      insert into public.event_result_changes (category_id, registration_id, before, after, reason, changed_by)
      values (p_category, v_new.registration_id, v_before, v_after, v_reason, auth.uid());
      perform private.notify_registration(v_new.registration_id, 'Result corrected: ' || e.title, v_reason);
    end if;
  end loop;
  for v_old in select * from public.event_results where category_id = p_category and registration_id <> all (v_keep) loop
    delete from public.event_results where registration_id = v_old.registration_id;
    v_changes := v_changes + 1;
    if s.status = 'published' then
      insert into public.event_result_changes (category_id, registration_id, before, reason, changed_by)
      values (p_category, v_old.registration_id, jsonb_build_object('outcome', v_old.outcome, 'placement', v_old.placement, 'mark', v_old.mark, 'note', v_old.note), v_reason, auth.uid());
      perform private.notify_registration(v_old.registration_id, 'Result removed: ' || e.title, v_reason);
    end if;
  end loop;
  if s.status = 'published' and not exists (select 1 from public.event_results where category_id = p_category) then
    raise exception 'Published results can''t be left empty' using errcode = 'P0001';
  end if;
  if (s.source, s.source_detail) is distinct from (p_source, nullif(trim(p_source_detail), '')) then v_changes := v_changes + 1; end if;
  update public.event_result_sheets set source = p_source, source_detail = nullif(trim(p_source_detail), ''),
    corrected_at = case when s.status = 'published' and v_changes > 0 then now() else corrected_at end
  where category_id = p_category;
  -- A check covers the results as they were, so a change ends it.
  if v_changes > 0 and s.verification_status not in ('unverified', 'rejected', 'revoked', 'expired') then
    with ended as (
      update public.verification_requests v set status = case when o.status = 'verified' then 'expired' else 'withdrawn' end
      from public.verification_requests o
      where o.id = v.id and v.subject_type = 'event_result' and v.subject_id = p_category::text and v.status in ('submitted', 'under_review', 'clarification', 'verified')
      returning v.id, o.status as was, v.status)
    insert into public.verification_events (request_id, actor_id, from_status, to_status, note)
    select id, auth.uid(), was, status, 'The results changed after they were submitted' from ended;
  end if;
  if v_changes > 0 then
    perform private.log_audit(case when s.status = 'published' then 'event.results_corrected' else 'event.results_saved' end, 'event_category', p_category::text, e.org_id, v_reason,
      jsonb_build_object('changes', v_changes));
  end if;
  return v_changes;
end $$;

create function public.publish_event_results(p_category uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.events; v_event uuid; r record;
begin
  select event_id into v_event from public.event_categories where id = p_category;
  e := private.lock_managed_event(v_event);
  if not exists (select 1 from public.event_results where category_id = p_category) then raise exception 'Save at least one result first' using errcode = 'P0001'; end if;
  update public.event_result_sheets set status = 'published', published_at = now() where category_id = p_category and status = 'draft';
  if not found then raise exception 'These results are already published' using errcode = 'P0001'; end if;
  perform private.log_audit('event.results_published', 'event_category', p_category::text, e.org_id);
  for r in select registration_id from public.event_results where category_id = p_category loop
    perform private.notify_registration(r.registration_id, 'Results published: ' || e.title);
  end loop;
end $$;

create function public.request_event_results_verification(p_category uuid, p_statement text, p_evidence text[] default '{}') returns uuid
language plpgsql security definer set search_path = '' as $$
declare e public.events; v_event uuid; v_name text;
begin
  select event_id, name into v_event, v_name from public.event_categories where id = p_category;
  e := private.lock_managed_event(v_event);
  if not exists (select 1 from public.event_result_sheets where category_id = p_category and status = 'published') then
    raise exception 'Publish the results before you ask for a check' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.event_result_sheets where category_id = p_category and verification_status = 'verified') then
    raise exception 'These results are already verified' using errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_evidence), 0) = 0 then raise exception 'Attach the official result sheet' using errcode = 'P0001'; end if;
  return private.submit_verification('event_result', p_category::text, left('Results: ' || e.title || ', ' || v_name, 200), nullif(trim(p_statement), ''), p_evidence, e.org_id);
end $$;

-- ---------------------------------------------------------------------------
-- Public reads
-- ---------------------------------------------------------------------------
create function public.get_event_results(p_event uuid) returns table (
  category_id uuid, registration_id uuid, display_name text, public_slug text, is_mine boolean, outcome text, placement integer, mark text, note text,
  corrected_at timestamptz, correction_reason text)
language sql stable security definer set search_path = '' as $$
  select s.category_id, case when p.near then r.id end,
    case when p.masked then 'Junior participant' else coalesce(a.full_name, g.display_name, 'SportFo member') end,
    case when not p.masked and a.is_public then a.public_slug end, p.near, x.outcome, x.placement, x.mark, x.note, h.changed_at, h.reason
  from public.event_result_sheets s
  join public.event_results x on x.category_id = s.category_id
  join public.event_registrations r on r.id = x.registration_id
  cross join lateral (select n.near, private.is_minor(r.user_id) and not n.near and not private.has_consent(r.user_id, 'profile_visibility') as masked
    from (select coalesce(r.user_id = (select auth.uid()) or private.is_guardian_of(r.user_id), false) as near) n) p
  left join public.athlete_profiles a on a.user_id = r.user_id
  left join lateral (select display_name from public.registrations q where q.user_id = r.user_id and q.status in ('submitted', 'verified')
    order by registered_at desc limit 1) g on true
  left join lateral (select changed_at, reason from public.event_result_changes q where q.registration_id = r.id order by q.id desc limit 1) h on true
  where s.event_id = p_event and s.status = 'published' and private.can_view_event(p_event)
  order by s.category_id, x.placement nulls last, x.mark, r.reference;
$$;

create function public.get_event_counts(p_event uuid) returns table (category_id uuid, confirmed integer, waitlisted integer, pending integer)
language sql stable security definer set search_path = '' as $$
  select c.id, count(r.id) filter (where r.status = 'confirmed')::int, count(r.id) filter (where r.status = 'waitlisted')::int,
    case when private.can_manage_event(p_event) then count(r.id) filter (where r.status = 'pending')::int end
  from public.event_categories c left join public.event_registrations r on r.category_id = c.id
  where c.event_id = p_event and private.can_view_event(p_event) group by c.id;
$$;

create function public.get_managed_event_totals(p_events uuid[]) returns table (event_id uuid, confirmed integer, pending integer)
language sql stable security definer set search_path = '' as $$
  select r.event_id, count(*) filter (where r.status = 'confirmed')::int, count(*) filter (where r.status = 'pending')::int
  from public.event_registrations r where r.event_id = any (p_events[1:100]) and private.can_manage_event(r.event_id) group by r.event_id;
$$;

-- "My events": the caller's own registrations and their children's.
create function public.get_my_event_registrations(p_past boolean default false, p_limit integer default 20, p_offset integer default 0) returns table (
  id uuid, user_id uuid, status text, payment_status text, category_name text, title text, starts_at timestamptz, ends_at timestamptz, total_count bigint)
language sql stable security definer set search_path = '' as $$
  select r.id, r.user_id, r.status, r.payment_status, c.name, e.title, e.starts_at, e.ends_at, count(*) over ()
  from public.event_registrations r join public.events e on e.id = r.event_id join public.event_categories c on c.id = r.category_id
  where (r.user_id = (select auth.uid()) or r.user_id in (select l.child_user_id from public.guardian_links l
      where l.guardian_user_id = (select auth.uid()) and l.status = 'verified'))
    and p_past = (r.status in ('withdrawn', 'rejected', 'cancelled') or e.ends_at < now())
  order by case when p_past then null else e.starts_at end, e.starts_at desc, r.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

create function public.search_events(p_query text default null, p_sport text default null, p_state text default null, p_city text default null,
  p_from date default null, p_to date default null, p_age integer default null, p_gender text default null, p_org text default null,
  p_open_only boolean default false, p_past boolean default false, p_limit integer default 20, p_offset integer default 0) returns table (
  id uuid, slug text, title text, sport text, summary text, starts_at timestamptz, ends_at timestamptz, registration_opens_at timestamptz,
  registration_closes_at timestamptz, is_online boolean, venue_name text, city text, state text, status text, org_name text, org_slug text,
  org_verified boolean, min_fee integer, max_fee integer, category_count bigint, total_count bigint)
language sql stable security definer set search_path = '' as $$
  select e.id, e.slug, e.title, e.sport, e.summary, e.starts_at, e.ends_at, e.registration_opens_at, e.registration_closes_at, e.is_online,
    e.venue_name, e.city, e.state, e.status, o.name, o.slug, private.is_org_verified(o.id), c.min_fee, c.max_fee, c.n, count(*) over ()
  from public.events e join public.organisations o on o.id = e.org_id
  cross join lateral (select min(k.fee_inr) as min_fee, max(k.fee_inr) as max_fee, count(*) as n,
      count(*) filter (where (p_age is null or (coalesce(k.min_age, 0) <= p_age and coalesce(k.max_age, 200) >= p_age))
        and (p_gender is null or k.gender in ('open', p_gender))) as matching
    from public.event_categories k where k.event_id = e.id) c
  where o.status = 'active' and o.is_public
    and case when p_past then e.status in ('published', 'completed') and e.ends_at < now() else e.status = 'published' and e.ends_at >= now() end
    and c.matching > 0
    and (coalesce(trim(p_query), '') = '' or strpos(lower(concat_ws(' ', e.title, e.summary, e.sport, e.city, e.venue_name, o.name)), lower(trim(p_query))) > 0)
    and (p_sport is null or e.sport = p_sport) and (p_state is null or e.state = p_state)
    and (coalesce(trim(p_city), '') = '' or lower(e.city) = lower(trim(p_city)))
    and (p_from is null or (e.ends_at at time zone 'Asia/Kolkata')::date >= p_from)
    and (p_to is null or (e.starts_at at time zone 'Asia/Kolkata')::date <= p_to)
    and (p_org is null or o.slug = p_org)
    and (not p_open_only or (coalesce(e.registration_opens_at, now()) <= now() and e.registration_closes_at > now() and e.starts_at > now()))
  order by case when p_past then null else e.starts_at end, e.starts_at desc, e.id
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

-- Internal functions stay uncallable; the RPCs are opened one by one.
revoke all on function private.lock_managed_event(uuid), private.notify_registration(uuid, text, text), private.sync_registration_calendar(uuid),
  private.grant_event_contact(uuid), private.promote_waitlist(uuid), private.end_registration(uuid, text, text),
  private.withdraw_unconsented_registrations(uuid), private.events_on_consent_change(), private.events_on_review(), private.events_on_verification(),
  private.event_registrant_rows(uuid) from public, anon, authenticated;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
    'save_event', 'submit_event', 'recall_event', 'delete_event_draft', 'cancel_event', 'complete_event', 'register_for_event',
    'withdraw_event_registration', 'request_event_contact', 'get_event_joining_details', 'decide_event_registrations', 'set_event_check_in',
    'record_event_payment', 'announce_to_event', 'get_event_registrants', 'export_event_registrants', 'save_event_results',
    'publish_event_results', 'request_event_results_verification', 'get_event_results', 'get_event_counts', 'search_events', 'get_my_event_registrations', 'get_managed_event_totals')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
grant execute on function public.get_event_results(uuid), public.get_event_counts(uuid),
  public.search_events(text, text, text, text, date, date, integer, text, text, boolean, boolean, integer, integer) to anon;
