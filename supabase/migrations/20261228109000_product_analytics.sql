-- Product analytics as daily totals, plus the database check used by
-- /api/health. Nothing here can identify a person: a visit adds one to
-- today's count for an event name, and no visitor, session, IP address or
-- page address is stored. Counts from signed-out visitors can be inflated by
-- anyone, so treat them as trends, never as billing or eligibility data.

create table private.product_event_totals (
  day date not null,
  name text not null check (name in ('session_started', 'registration_started', 'opportunity_viewed', 'job_viewed', 'event_viewed', 'service_viewed', 'organisation_viewed', 'help_viewed', 'deep_link_opened', 'deep_link_refused', 'push_opened', 'push_turned_on', 'push_turned_off', 'client_error')),
  platform text not null check (platform in ('web', 'pwa', 'android', 'ios')),
  signed_in boolean not null,
  total bigint not null default 0,
  primary key (day, name, platform, signed_in)
);
alter table private.product_event_totals enable row level security;
revoke all on private.product_event_totals from public, anon, authenticated;

-- Unknown names and platforms fail the table's checks.
create function public.track_product_event(p_name text, p_platform text) returns void
language sql volatile security definer set search_path = '' as $$
  insert into private.product_event_totals as t (day, name, platform, signed_in, total)
  values ((now() at time zone 'Asia/Kolkata')::date, p_name, p_platform, (select auth.uid()) is not null, 1)
  on conflict (day, name, platform, signed_in) do update set total = t.total + 1;
$$;
revoke all on function public.track_product_event(text, text) from public;
grant execute on function public.track_product_event(text, text) to anon, authenticated;

create function public.get_product_event_totals(p_from date, p_to date)
returns table (day date, name text, platform text, signed_in boolean, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only administrators can see product totals' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'Choose a period of up to one year' using errcode = 'P0001';
  end if;
  return query
    select t.day, t.name, t.platform, t.signed_in, t.total
    from private.product_event_totals t
    where t.day between p_from and p_to
    order by t.day, t.name, t.platform, t.signed_in;
end $$;
revoke all on function public.get_product_event_totals(date, date) from public, anon;
grant execute on function public.get_product_event_totals(date, date) to authenticated;

-- Proves the API can reach the database without revealing anything about it.
create function public.health_check() returns boolean
language sql stable set search_path = '' as 'select true';
revoke all on function public.health_check() from public;
grant execute on function public.health_check() to anon, authenticated;
