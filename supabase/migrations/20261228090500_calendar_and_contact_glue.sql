-- Two small shared tables that let modules connect without depending on
-- each other's schema: calendar entries (events, interviews, deadlines and
-- appointments all land here) and contact grants (the reason two members
-- are allowed to message each other).

create table public.calendar_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_type text not null check (source_type in ('personal', 'training', 'event', 'opportunity', 'job', 'service', 'talent', 'goal')),
  source_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 200),
  notes text check (char_length(notes) <= 2000),
  location text check (char_length(location) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  href text check (href is null or href ~ '^/[^/]'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at),
  unique (user_id, source_type, source_id)
);
create index calendar_entries_user_idx on public.calendar_entries (user_id, starts_at);
create trigger calendar_entries_set_updated_at before update on public.calendar_entries
  for each row execute function public.set_updated_at();

create table public.contact_grants (
  user_low uuid not null references auth.users (id) on delete cascade,
  user_high uuid not null references auth.users (id) on delete cascade,
  context_type text not null check (context_type in ('job', 'opportunity', 'event', 'service', 'support', 'talent', 'organisation')),
  context_id uuid not null,
  title text not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high, context_type, context_id),
  check (user_low < user_high)
);
create index contact_grants_high_idx on public.contact_grants (user_high);

alter table public.calendar_entries enable row level security;
alter table public.contact_grants enable row level security;
revoke all on public.calendar_entries, public.contact_grants from anon, authenticated;
grant select, insert, update, delete on public.calendar_entries to authenticated;
grant select on public.contact_grants to authenticated;

create policy "own or child calendar" on public.calendar_entries for select to authenticated
  using (user_id = (select auth.uid()) or private.is_guardian_of(user_id));
-- Members write only their own personal and training entries; everything
-- else is maintained by the module that owns the source record.
create policy "add personal entries" on public.calendar_entries for insert to authenticated
  with check (user_id = (select auth.uid()) and source_type in ('personal', 'training') and source_id is null);
create policy "edit personal entries" on public.calendar_entries for update to authenticated
  using (user_id = (select auth.uid()) and source_type in ('personal', 'training'))
  with check (user_id = (select auth.uid()) and source_type in ('personal', 'training') and source_id is null);
create policy "delete personal entries" on public.calendar_entries for delete to authenticated
  using (user_id = (select auth.uid()) and source_type in ('personal', 'training'));
create policy "own contacts" on public.contact_grants for select to authenticated
  using ((select auth.uid()) in (user_low, user_high));

create function private.set_calendar_entry(p_user uuid, p_source_type text, p_source_id uuid, p_title text,
  p_starts_at timestamptz, p_ends_at timestamptz default null, p_all_day boolean default false,
  p_location text default null, p_href text default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.calendar_entries (user_id, source_type, source_id, title, starts_at, ends_at, all_day, location, href)
  values (p_user, p_source_type, p_source_id, left(p_title, 200), p_starts_at, p_ends_at, p_all_day, p_location, p_href)
  on conflict (user_id, source_type, source_id) do update
    set title = excluded.title, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
        all_day = excluded.all_day, location = excluded.location, href = excluded.href;
$$;

create function private.remove_calendar_entry(p_user uuid, p_source_type text, p_source_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.calendar_entries where user_id = p_user and source_type = p_source_type and source_id = p_source_id;
$$;

create function private.grant_contact(p_a uuid, p_b uuid, p_context_type text, p_context_id uuid, p_title text) returns void
language sql security definer set search_path = '' as $$
  insert into public.contact_grants (user_low, user_high, context_type, context_id, title)
  select least(p_a, p_b), greatest(p_a, p_b), p_context_type, p_context_id, p_title
  where p_a is not null and p_b is not null and p_a <> p_b
  on conflict (user_low, user_high, context_type, context_id) do update set revoked_at = null, title = excluded.title;
$$;

create function private.revoke_contact(p_a uuid, p_b uuid, p_context_type text, p_context_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.contact_grants set revoked_at = now()
  where user_low = least(p_a, p_b) and user_high = greatest(p_a, p_b) and context_type = p_context_type and context_id = p_context_id;
$$;

revoke all on function private.set_calendar_entry(uuid, text, uuid, text, timestamptz, timestamptz, boolean, text, text),
  private.remove_calendar_entry(uuid, text, uuid), private.grant_contact(uuid, uuid, text, uuid, text),
  private.revoke_contact(uuid, uuid, text, uuid) from public, anon, authenticated;
