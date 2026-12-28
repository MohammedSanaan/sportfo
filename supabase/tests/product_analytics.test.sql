-- Run with `npm run test:db -- product_analytics`. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
delete from private.product_event_totals;

select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select lives_ok($$select track_product_event('event_viewed', 'web')$$, 'a visitor can be counted');
select lives_ok($$select track_product_event('event_viewed', 'web')$$, 'and counted again');
select throws_ok($$select track_product_event('anything_else', 'web')$$, '23514', null, 'unknown events are refused');
select throws_ok($$select track_product_event('event_viewed', 'toaster')$$, '23514', null, 'unknown platforms are refused');
select throws_ok($$select track_product_event(null, 'web')$$, '23502', null, 'a name is required');
select throws_ok($$select * from private.product_event_totals$$, '42501', null, 'visitors cannot read totals');
select throws_ok($$select * from get_product_event_totals(current_date, current_date)$$, '42501', null, 'visitors cannot ask for totals');
select ok(health_check(), 'the health check answers');

select pg_temp.act_as('02');
select lives_ok($$select track_product_event('event_viewed', 'android')$$, 'a member can be counted');
select throws_ok($$select * from get_product_event_totals(current_date, current_date)$$, '42501', 'Only administrators can see product totals', 'members cannot see totals');

select pg_temp.act_as('01');
select results_eq(
  $$select platform, signed_in, total from get_product_event_totals(current_date - 2, current_date + 2)$$,
  $$values ('android'::text, true, 1::bigint), ('web', false, 2::bigint)$$, 'administrators see daily totals');
select throws_ok($$select * from get_product_event_totals(current_date - 900, current_date)$$, 'P0001', null, 'very long periods are refused');

select * from finish();
rollback;
