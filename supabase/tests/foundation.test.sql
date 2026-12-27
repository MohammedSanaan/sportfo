-- Run with `npm run test:db`. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;

select pg_temp.act_as('02');
select is((select count(*)::int from platform_roles), 0, 'a member cannot list platform roles');
select is((select count(*)::int from audit_events), 0, 'a member cannot read the audit log');
select is((select count(*)::int from organisation_private), 0, 'private organisation details stay private');
select throws_ok($$insert into platform_roles (user_id, role) values (auth.uid(), 'moderator')$$, '42501', null, 'nobody can grant themselves a role');
update sportfo_users set is_admin = true;
select is((get_my_access() ->> 'is_admin')::boolean, false, 'nobody can make themselves admin');
select throws_ok($$select private.notify(auth.uid(), 'account', 'x')$$, '42501', null, 'internal writers are not callable');
select throws_ok($$select decide_verification(gen_random_uuid(), 'verified')$$, '42501', 'Not permitted', 'members cannot verify');
select is((select display_name from get_member_cards(array['00000000-0000-4000-8000-000000000003'::uuid])), 'Junior member', 'juniors are masked to strangers');
select is((select public_slug from get_member_cards(array['00000000-0000-4000-8000-000000000003'::uuid])), null, 'masked cards carry no profile link');

select pg_temp.act_as('04');
select is((select display_name from get_member_cards(array['00000000-0000-4000-8000-000000000003'::uuid])), 'Diya Shetty', 'a verified guardian sees their child');

select pg_temp.act_as('03');
select throws_ok($$insert into document_shares (document_id, grantee_user_id, context) values (gen_random_uuid(), auth.uid(), 'x')$$, '42501', null, 'cannot share a document you do not own');

select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select ok((select count(*) from organisations) >= 3, 'visitors can browse public organisations');
select throws_ok($$select * from notifications$$, '42501', null, 'visitors cannot read notifications');
select throws_ok($$select get_my_access()$$, '42501', null, 'visitors have no access record');

select * from finish();
rollback;
