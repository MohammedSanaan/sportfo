-- Member profile module. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_owner() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '{}', true);
$$;
-- psql-free variables
create temp table v (k text primary key, id uuid);
grant all on v to authenticated;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select id from v where k = p_key $$;

-- Fixtures: documents for 02, 11 and the minor 03
update verification_requests set status = 'withdrawn' where status in ('submitted', 'under_review', 'clarification');
update guardian_links set evidence_path = null;
delete from member_documents where user_id::text like '00000000-0000-4000-8000-%';
delete from support_needs; delete from sporting_records; delete from goals; delete from account_requests;
with d as (insert into member_documents (user_id, title, category, path, mime_type, size_bytes)
  select ('00000000-0000-4000-8000-0000000000' || s)::uuid, 'Certificate ' || s, 'certificate',
    '00000000-0000-4000-8000-0000000000' || s || '/cert.pdf', 'application/pdf', 1000 from unnest(array['02', '11', '03']) s returning id, title)
insert into v select 'doc' || right(title, 2), id from d;
with a as (insert into athlete_achievements (athlete_profile_id, title, achievement_type)
  select id, 'State finalist', 'merit-rank' from athlete_profiles where user_id = '00000000-0000-4000-8000-000000000002' returning id)
insert into v select 'ach', id from a;

-- Sporting records and verification ----------------------------------------
select pg_temp.act_as('02');
with r as (insert into sporting_records (user_id, kind, title, started_on, visibility)
  values (auth.uid(), 'selection', 'District squad 2025', '2025-06-01', 'profile') returning id)
insert into v select 'rec', id from r;
select throws_ok($$insert into sporting_records (user_id, kind, title, started_on, verification_status) values (auth.uid(), 'milestone', 'Fake', '2025-01-01', 'verified')$$,
  '42501', null, 'cannot insert a record as already verified');
select throws_ok($$update sporting_records set verification_status = 'verified'$$, '42501', null, 'cannot verify your own record');
select throws_ok($$update athlete_achievements set verification_status = 'verified'$$, '42501', null, 'cannot verify your own achievement');
select throws_ok($$insert into sporting_records (user_id, kind, title, started_on, visibility) values (auth.uid(), 'injury', 'Knee sprain', '2025-01-01', 'profile')$$,
  '23514', null, 'an injury can never be public');
select throws_ok($$insert into sporting_records (user_id, kind, title, started_on) values ('00000000-0000-4000-8000-000000000011', 'milestone', 'Not mine', '2025-01-01')$$,
  '42501', null, 'cannot write into another member''s journey');
with r as (insert into sporting_records (user_id, kind, title, started_on) values (auth.uid(), 'injury', 'Knee sprain', '2025-01-01') returning id)
insert into v select 'injury', id from r;
select throws_ok($$select request_record_verification('sporting_record', pg_temp.id('injury'), array[pg_temp.id('doc02')])$$, 'P0001', null, 'injuries are never sent for review');
select throws_ok($$select request_record_verification('sporting_record', pg_temp.id('rec'), '{}')$$, 'P0001', null, 'evidence is required');
select throws_ok($$select request_record_verification('sporting_record', pg_temp.id('rec'), array[pg_temp.id('doc11')])$$, 'P0001', null, 'someone else''s document is not evidence');
insert into v select 'req', request_record_verification('sporting_record', pg_temp.id('rec'), array[pg_temp.id('doc02')], 'Selection letter attached');
insert into v select 'areq', request_record_verification('achievement', pg_temp.id('ach'), array[pg_temp.id('doc02')]);
select is((select verification_status from sporting_records where id = pg_temp.id('rec')), 'submitted', 'the record follows its request');
select throws_ok($$select request_record_verification('sporting_record', pg_temp.id('rec'), array[pg_temp.id('doc02')])$$, 'P0001', null, 'one open review per record');
select throws_ok($$delete from member_documents where id = pg_temp.id('doc02')$$, 'P0001', null, 'evidence under review cannot be deleted');

select pg_temp.act_as('11');
select throws_ok($$select request_record_verification('sporting_record', pg_temp.id('rec'), array[pg_temp.id('doc11')])$$, 'P0002', null, 'cannot ask for review of another member''s record');
select is((select count(*)::int from sporting_records), 0, 'other members cannot read a journey');
update sporting_records set title = 'Hacked' where id = pg_temp.id('rec');
delete from sporting_records where id = pg_temp.id('rec');

select pg_temp.act_as('10');
select lives_ok($$select decide_verification(pg_temp.id('req'), 'verified')$$, 'reviewer verifies the record');
select lives_ok($$select decide_verification(pg_temp.id('areq'), 'verified')$$, 'reviewer verifies the achievement');

select pg_temp.act_as('02');
select is((select title || '/' || verification_status from sporting_records where id = pg_temp.id('rec')), 'District squad 2025/verified', 'verified, and untouched by outsiders');
select is((select verification_status from athlete_achievements where id = pg_temp.id('ach')), 'verified', 'the achievement is verified');
update sporting_records set visibility = 'private' where id = pg_temp.id('rec');
select is((select verification_status from sporting_records where id = pg_temp.id('rec')), 'verified', 'changing visibility keeps verification');
update athlete_achievements set title = title, description = null where id = pg_temp.id('ach');
select is((select verification_status from athlete_achievements where id = pg_temp.id('ach')), 'verified', 'saving without changes keeps verification');
update sporting_records set title = 'National squad 2025', visibility = 'profile' where id = pg_temp.id('rec');
select is((select verification_status from sporting_records where id = pg_temp.id('rec')), 'unverified', 'editing a verified record drops verification');
select is((select status from verification_requests where id = pg_temp.id('req')), 'withdrawn', 'and ends its request');
update athlete_achievements set title = 'National champion' where id = pg_temp.id('ach');
select is((select verification_status from athlete_achievements where id = pg_temp.id('ach')), 'pending', 'editing a verified achievement drops verification');
insert into v select 'req2', request_record_verification('sporting_record', pg_temp.id('rec'), array[pg_temp.id('doc02')]);
select isnt(pg_temp.id('req2'), null, 'an edited record can be sent again');
delete from sporting_records where id = pg_temp.id('rec');
select is((select status from verification_requests where id = pg_temp.id('req2')), 'withdrawn', 'deleting a record ends its review');

-- Public profile -------------------------------------------------------------
select isnt((select public_slug from set_athlete_profile_visibility(true)), null, 'an adult can publish their profile');
insert into sporting_records (user_id, kind, title, started_on, visibility) values (auth.uid(), 'competition', 'Shown', '2025-03-01', 'profile'), (auth.uid(), 'competition', 'Hidden', '2025-03-01', 'private');
select set_config('test.slug', (select public_slug from athlete_profiles where user_id = auth.uid()), true);
select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select results_eq($$select title from get_public_sporting_records(current_setting('test.slug'))$$, array['Shown'], 'visitors see only the records a member chose to show');
select throws_ok($$select * from sporting_records$$, '42501', null, 'visitors cannot read the table');
select throws_ok($$select export_my_data()$$, '42501', null, 'visitors cannot export');

-- Minors ---------------------------------------------------------------------
select pg_temp.as_owner();
delete from guardian_consents where child_user_id = '00000000-0000-4000-8000-000000000003';
update athlete_profiles set is_public = false where user_id = '00000000-0000-4000-8000-000000000003';
select pg_temp.act_as('03');
select throws_ok($$select set_athlete_profile_visibility(true)$$, 'P0001', null, 'a junior cannot publish without consent');
select throws_ok($$update athlete_profiles set is_public = true, public_slug = 'junior-direct'$$, 'P0001', null, 'nor by writing the column directly');
select throws_ok($$insert into support_needs (user_id, category, title, visibility) values (auth.uid(), 'fees', 'Coaching fees', 'sponsors')$$, 'P0001', null, 'nor show a need to sponsors');
select lives_ok($$insert into support_needs (user_id, category, title) values (auth.uid(), 'fees', 'Coaching fees')$$, 'but can keep it private');
insert into sporting_records (user_id, kind, title, started_on) values (auth.uid(), 'milestone', 'First match', '2025-01-01');
select throws_ok($$update sporting_records set visibility = 'profile'$$, 'P0001', null, 'nor show a record');
select throws_ok($$select request_record_verification('sporting_record', (select id from sporting_records), array[pg_temp.id('doc03')])$$, 'P0001', null, 'review needs participation consent');
select throws_ok($$select share_document(pg_temp.id('doc03'), 'For trial', 'SF900011')$$, 'P0001', null, 'sharing needs consent');
select pg_temp.as_owner();
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000003', 'profile_visibility', 't');
select pg_temp.act_as('03');
select lives_ok($$select set_athlete_profile_visibility(true)$$, 'with consent the junior can publish');
update support_needs set visibility = 'sponsors';
select pg_temp.act_as('09');
select is((select count(*)::int from support_needs), 1, 'a verified funder sees a consented need');
select pg_temp.act_as('04');
select is((select count(*)::int from sporting_records), 1, 'a guardian sees their child''s journey');
select pg_temp.as_owner();
update guardian_consents set status = 'withdrawn', withdrawn_at = now() where child_user_id = '00000000-0000-4000-8000-000000000003';
select is((select is_public from athlete_profiles where user_id = '00000000-0000-4000-8000-000000000003'), false, 'withdrawing consent hides the profile');
select is((select visibility from support_needs), 'private', 'and the support need');

-- Support needs ----------------------------------------------------------------
select pg_temp.act_as('02');
insert into support_needs (user_id, category, title, amount_inr, visibility) values (auth.uid(), 'travel', 'Trip to nationals', 12000, 'sponsors'), (auth.uid(), 'medical', 'Physio', null, 'private');
select pg_temp.act_as('09');
select results_eq($$select title from support_needs$$, array['Trip to nationals'], 'funders see shared needs only');
update support_needs set status = 'closed';
select pg_temp.act_as('12');
select is((select count(*)::int from support_needs), 0, 'an unverified school owner sees none');
select pg_temp.act_as('11');
select is((select count(*)::int from support_needs), 0, 'nor does another member');

-- Goals ------------------------------------------------------------------------
select pg_temp.act_as('02');
with g as (insert into goals (user_id, title, target_date) values (auth.uid(), 'Run 100 m in 11 s', current_date + 30) returning id) insert into v select 'goal', id from g;
select is((select count(*)::int from calendar_entries where source_type = 'goal' and source_id = pg_temp.id('goal')), 1, 'a goal date lands in the calendar');
update goals set status = 'completed' where id = pg_temp.id('goal');
select is((select progress from goals where id = pg_temp.id('goal')), 100::smallint, 'completing sets progress');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('goal')), 0, 'and clears the calendar');
update goals set status = 'active', progress = 50 where id = pg_temp.id('goal');
delete from goals where id = pg_temp.id('goal');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('goal')), 0, 'deleting clears the calendar');

-- Vault --------------------------------------------------------------------------
select throws_ok($$select share_document(pg_temp.id('doc11'), 'Not mine', 'SF900004')$$, 'P0002', null, 'cannot share another member''s document');
select throws_ok($$select share_document(pg_temp.id('doc02'), 'Trial', 'SF111111')$$, 'P0001', null, 'an unknown ID is refused');
select throws_ok($$select share_document(pg_temp.id('doc02'), 'Trial', 'SF900011', null, current_date - 2)$$, 'P0001', null, 'an end date must be ahead');
insert into v select 'share', share_document(pg_temp.id('doc02'), 'For trial', 'sf900011', null, current_date + 7);
select is(share_document(pg_temp.id('doc02'), 'For trial again', 'SF900011'), pg_temp.id('share'), 'sharing twice updates the same access');
insert into v select 'oshare', share_document(pg_temp.id('doc02'), 'For admission', null, '00000000-0000-4000-9000-000000000001');
select pg_temp.act_as('11');
select is((select count(*)::int from member_documents where id = pg_temp.id('doc02')), 1, 'the grantee can see the document');
select throws_ok($$select revoke_document_share(pg_temp.id('oshare'))$$, 'P0002', null, 'a grantee cannot change access');
update member_documents set title = 'Mine now' where id = pg_temp.id('doc02');
select pg_temp.act_as('05');
select is((select title from member_documents where id = pg_temp.id('doc02')), 'Certificate 02', 'an organisation owner can see it too');
select pg_temp.act_as('12');
select is((select count(*)::int from member_documents where id = pg_temp.id('doc02')), 0, 'another organisation cannot');
select pg_temp.act_as('02');
select lives_ok($$select revoke_document_share(pg_temp.id('share'))$$, 'the owner can end access');
select pg_temp.act_as('11');
select is((select count(*)::int from member_documents where id = pg_temp.id('doc02')), 0, 'and it ends at once');
select throws_ok($$insert into member_documents (user_id, title, path, mime_type, size_bytes) values (auth.uid(), 'Huge', auth.uid()::text || '/huge.pdf', 'application/pdf', 300 * 1048576)$$, 'P0001', null, 'storage is capped');

-- Settings --------------------------------------------------------------------------
select throws_ok($$select set_default_context('role:sponsor_csr')$$, '42501', null, 'cannot switch into a role you do not hold');
select throws_ok($$select set_default_context('org:00000000-0000-4000-9000-000000000001')$$, '42501', null, 'nor an organisation');
select set_default_context('role:athlete');
select is(get_default_context(), 'role:athlete', 'the default is saved');
select pg_temp.act_as('06');
select set_default_context('org:00000000-0000-4000-9000-000000000001');
select pg_temp.as_owner();
update organisation_members set status = 'revoked' where user_id = '00000000-0000-4000-8000-000000000006';
select pg_temp.act_as('06');
select is(get_default_context(), null, 'a lost membership is never returned as a context');

select pg_temp.act_as('02');
select make_everything_private();
select is((select count(*)::int from support_needs where visibility <> 'private') + (select count(*)::int from document_shares where revoked_at is null)
  + (select count(*)::int from athlete_profiles where is_public), 0, 'everything can be hidden at once');
select ok(export_my_data() ?& array['athlete_profiles', 'athlete_achievements', 'support_needs', 'sporting_records'], 'the export holds the member''s records');
select is((select count(*)::int from jsonb_array_elements(export_my_data() -> 'sportfo_users')), 1, 'and only their own');

-- Account requests --------------------------------------------------------------------
insert into v select 'ar', create_account_request('deletion', null);
select throws_ok($$select create_account_request('deletion')$$, 'P0001', null, 'one open request per kind');
select throws_ok($$select create_account_request('correction', 'hm')$$, 'P0001', null, 'a correction needs details');
select throws_ok($$insert into account_requests (user_id, kind) values (auth.uid(), 'data_export')$$, '42501', null, 'requests only go through the function');
select throws_ok($$select resolve_account_request(pg_temp.id('ar'), 'completed')$$, '42501', null, 'members cannot resolve requests');
select pg_temp.act_as('11');
select is((select count(*)::int from account_requests), 0, 'requests are private');
select throws_ok($$select cancel_account_request(pg_temp.id('ar'))$$, 'P0001', null, 'cannot cancel another member''s request');
select pg_temp.act_as('10');
select is((select count(*)::int from account_requests), 1, 'support staff see requests');
select throws_ok($$select resolve_account_request(pg_temp.id('ar'), 'declined')$$, 'P0001', null, 'declining needs a reason');
select lives_ok($$select resolve_account_request(pg_temp.id('ar'), 'in_progress')$$, 'staff can start work');
select pg_temp.act_as('02');
select throws_ok($$select cancel_account_request(pg_temp.id('ar'))$$, 'P0001', null, 'a request in progress cannot be cancelled');

-- Account deletion cascades cleanly even with evidence under review
insert into v select 'req3', request_record_verification('achievement', pg_temp.id('ach'), array[pg_temp.id('doc02')]);
select pg_temp.as_owner();
select lives_ok($$delete from auth.users where id = '00000000-0000-4000-8000-000000000002'$$, 'an account with open reviews can be deleted');
select is((select count(*)::int from account_requests where id = pg_temp.id('ar') and user_id is null), 1, 'the request record outlives the account');

select * from finish();
rollback;
