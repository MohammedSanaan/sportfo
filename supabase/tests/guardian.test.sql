-- Guardian links, consent, minor protections and institution onboarding.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.uid(p text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000000000' || p)::uuid $$;
create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_db() returns void language sql as $$ select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true) $$;
create temp table v (k text primary key, val text);
grant all on v to authenticated, anon;
create function pg_temp.keep(p_k text, p_v text) returns void language sql as $$ insert into v values (p_k, p_v) on conflict (k) do update set val = excluded.val $$;
create function pg_temp.got(p_k text) returns text language sql as $$ select val from v where k = p_k $$;

-- The shared local database may hold rows from manual testing; start clean.
delete from guardian_consents where child_user_id = pg_temp.uid('03');
delete from org_cohorts where org_id = '00000000-0000-4000-9000-000000000001' and not exists (select 1 from provisional_members m where m.cohort_id = org_cohorts.id);
update guardian_links set status = 'verified' where id = '00000000-0000-4000-a000-000000000001';
delete from guardian_links where id <> '00000000-0000-4000-a000-000000000001';
delete from guardian_invites;
delete from private.code_attempts;
delete from date_of_birth_corrections;
insert into private.date_of_birth_locks values (pg_temp.uid('03')) on conflict do nothing;

-- ---- Public profile needs consent ----------------------------------------
select pg_temp.act_as('03');
select throws_ok($$select * from set_athlete_profile_visibility(true)$$, 'P0001', null, 'a junior cannot go public without consent');
select throws_ok($$update athlete_profiles set is_public = true, public_slug = 'diya-test-x'$$, 'P0001', null, 'nor by writing the table directly');
select throws_ok($$insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values ('00000000-0000-4000-a000-000000000001', auth.uid(), 'events', 'x')$$, '42501', null, 'a child cannot write consent');
select throws_ok($$select grant_guardian_consent('00000000-0000-4000-a000-000000000001', array['events'], '2026-12')$$, 'P0002', null, 'a child cannot grant their own consent');
select throws_ok($$select withdraw_guardian_consent(auth.uid(), 'events')$$, '42501', null, 'nor withdraw it');

select pg_temp.act_as('04');
select throws_ok($$select grant_guardian_consent('00000000-0000-4000-a000-000000000001', array['events'], '2026-12')$$, 'P0001', null, 'platform participation comes first');
select throws_ok($$select grant_guardian_consent('00000000-0000-4000-a000-000000000001', array['platform_participation'], '2020-01')$$, 'P0001', null, 'an out of date notice is refused');
select lives_ok($$select grant_guardian_consent('00000000-0000-4000-a000-000000000001', array['platform_participation', 'profile_visibility', 'events', 'applications', 'messaging'], '2026-12', 'hi')$$, 'a verified guardian can grant');
select is((select language || ' ' || notice_version || ' ' || method from guardian_consents where child_user_id = pg_temp.uid('03') and purpose = 'events' and status = 'granted'), 'en 2026-12 in_app', 'records the notice actually shown');
select lives_ok($$select grant_guardian_consent('00000000-0000-4000-a000-000000000001', array['events'], '2026-12')$$, 'granting twice is harmless');

select pg_temp.act_as('12');
select throws_ok($$select grant_guardian_consent('00000000-0000-4000-a000-000000000001', array['events'], '2026-12')$$, 'P0002', null, 'a stranger cannot grant');
select is((select count(*)::int from guardian_consents), 0, 'or read consents');

select pg_temp.act_as('03');
select is((select is_public from set_athlete_profile_visibility(true)), true, 'with consent the profile can go public');
select pg_temp.keep('slug', (select public_slug from athlete_profiles where user_id = auth.uid()));

-- ---- Withdrawal takes effect at once -------------------------------------
select pg_temp.as_db();
insert into member_documents (id, user_id, title, path, mime_type, size_bytes) values
  ('00000000-0000-4000-b000-000000000001', pg_temp.uid('03'), 'Card', pg_temp.uid('03') || '/test-card.pdf', 'application/pdf', 10);
insert into document_shares (document_id, grantee_org_id, context) values ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-9000-000000000003', 'application');
select private.set_calendar_entry(pg_temp.uid('03'), 'event', '00000000-0000-4000-b000-000000000002', 'Camp', now() + interval '3 days');
select private.set_calendar_entry(pg_temp.uid('03'), 'job', '00000000-0000-4000-b000-000000000003', 'Interview', now() + interval '3 days');
select private.grant_contact(pg_temp.uid('03'), pg_temp.uid('05'), 'event', '00000000-0000-4000-b000-000000000002', 'Camp');

select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from get_public_athlete_profile(pg_temp.got('slug'))), 1, 'visitors see a consented junior profile');

select pg_temp.act_as('04');
select lives_ok($$select withdraw_guardian_consent(pg_temp.uid('03'), 'events')$$, 'guardian withdraws events');
select is((select array_agg(title) from calendar_entries where user_id = pg_temp.uid('03') and source_id::text like '00000000-0000-4000-b000%'), array['Interview'], 'only event entries go');
select lives_ok($$select withdraw_guardian_consent(pg_temp.uid('03'), 'platform_participation')$$, 'guardian withdraws participation');
select is((select count(*)::int from guardian_consents where child_user_id = pg_temp.uid('03') and status = 'granted'), 0, 'which withdraws everything');
select throws_ok($$select withdraw_guardian_consent(pg_temp.uid('03'), 'events')$$, 'P0001', null, 'withdrawing twice is refused');
select pg_temp.as_db();
select is((select is_public from athlete_profiles where user_id = pg_temp.uid('03')), false, 'the profile is private again');
select is((select count(*)::int from document_shares where document_id = '00000000-0000-4000-b000-000000000001' and revoked_at is null), 0, 'documents are no longer shared');
select is((select count(*)::int from contact_grants where pg_temp.uid('03') in (user_low, user_high) and revoked_at is null), 0, 'contacts are closed');
select is((select count(*)::int from calendar_entries where source_id = '00000000-0000-4000-b000-000000000003'), 0, 'future entries are removed');

-- Even if a row were wrongly public, readers re-check consent.
alter table athlete_profiles disable trigger user;
update athlete_profiles set is_public = true where user_id = pg_temp.uid('03');
alter table athlete_profiles enable trigger user;
select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::int from get_public_athlete_profile(pg_temp.got('slug'))), 0, 'public profile RPC hides non-consented juniors');
select is((select count(*)::int from get_public_athlete_achievements(pg_temp.got('slug'))), 0, 'so do achievements');
select is((search_public_athletes(p_query => 'Diya', p_page => 1, p_page_size => 12, p_sport => null, p_country => null, p_city => null, p_skill_level => null, p_competition_level => null, p_parallel_track => null) ->> 'total_count')::int, 0, 'and search');
select pg_temp.as_db();
update athlete_profiles set is_public = false where user_id = pg_temp.uid('03');

-- ---- Date of birth --------------------------------------------------------
select pg_temp.act_as('03');
select throws_ok($$update athlete_profiles set date_of_birth = '2001-01-01'$$, 'P0001', null, 'a junior cannot become an adult by editing');
select throws_ok($$update athlete_profiles set date_of_birth = null$$, 'P0001', null, 'or by clearing the date');
select throws_ok($$update athlete_profiles set profile_status = 'draft', date_of_birth = '2001-01-01'$$, 'P0001', null, 'or by going back to draft');
select lives_ok($$select save_athlete_registration(p_profile_status => 'submitted', p_full_name => 'Diya Shetty', p_date_of_birth => '2012-08-20', p_gender => 'female', p_nationality => 'Indian', p_country => 'India', p_city => 'Mysuru', p_mobile_number => '+919000000003', p_email => null, p_school_college => 'Test School', p_club_academy => null, p_coach_mentor => null, p_awards_recognition => null, p_scholarship_recipient => false, p_primary_sport => 'Football', p_sport_category => null, p_sport_discipline => null, p_position_role => null, p_skill_level => null)$$, 'normal profile edits still save');
select is((select city from athlete_profiles where user_id = auth.uid()), 'Mysuru', 'and are stored');
select throws_ok($$select request_dob_correction(auth.uid(), '2008-08-20', 'Typed the wrong year', array[pg_temp.uid('04') || '/x.pdf'])$$, '42501', null, 'evidence must be your own');
select lives_ok($$select request_dob_correction(auth.uid(), '2008-08-20', 'Typed the wrong year', array[auth.uid() || '/test-card.pdf'])$$, 'a correction can be requested');
select throws_ok($$select request_dob_correction(auth.uid(), '2008-08-21', 'Typed the wrong year', array[auth.uid() || '/test-card.pdf'])$$, 'P0001', null, 'one at a time');
select pg_temp.act_as('11');
select throws_ok($$select request_dob_correction(pg_temp.uid('03'), '2000-01-01', 'Typed the wrong year', array['x'])$$, '42501', null, 'strangers cannot request one');
select pg_temp.act_as('10');
select lives_ok($$select decide_verification((select id from verification_requests where subject_id like 'dob:%' and requester_id = pg_temp.uid('03') and status = 'submitted'), 'verified')$$, 'a reviewer approves it');
select pg_temp.as_db();
select is((select date_of_birth from athlete_profiles where user_id = pg_temp.uid('03')), '2008-08-20'::date, 'the date of birth changes');
alter table athlete_profiles disable trigger user;
update athlete_profiles set date_of_birth = '2012-08-20' where user_id = pg_temp.uid('03');
alter table athlete_profiles enable trigger user;

-- ---- Linking a second guardian -------------------------------------------
select pg_temp.act_as('03');
select pg_temp.keep('code', create_guardian_invite() ->> 'code');
select is((select direction from guardian_invites), 'invite_guardian', 'a junior invites a guardian');
select throws_ok($$select code_hash from guardian_invites$$, '42501', null, 'the hash is not readable');
select pg_temp.act_as('05');
select is((redeem_guardian_code('WRONG-CODE1', 'father') ->> 'ok')::boolean, false, 'a wrong code is refused');
select is(redeem_guardian_code(pg_temp.got('code')) ->> 'field', 'relationship', 'a relationship is needed');
select pg_temp.keep('link', redeem_guardian_code(lower(pg_temp.got('code')), 'father') ->> 'link_id');
select is((select status from guardian_links where id = pg_temp.got('link')::uuid), 'pending', 'the code alone only makes a pending link');
select is((redeem_guardian_code(pg_temp.got('code'), 'father') ->> 'ok')::boolean, false, 'a code works once');
select is(get_guardian_children() -> 0 ->> 'name', 'D.', 'a pending guardian does not see the child''s name');
select throws_ok($$select grant_guardian_consent(pg_temp.got('link')::uuid, array['platform_participation'], '2026-12')$$, 'P0001', null, 'a pending guardian cannot consent');
select throws_ok($$select submit_guardian_evidence(pg_temp.got('link')::uuid, '{}')$$, 'P0001', null, 'evidence is required');
insert into member_documents (user_id, title, path, mime_type, size_bytes) values (auth.uid(), 'Birth certificate', auth.uid() || '/bc.pdf', 'application/pdf', 10);
select lives_ok($$select submit_guardian_evidence(pg_temp.got('link')::uuid, array[auth.uid() || '/bc.pdf'], 'Her father')$$, 'evidence is sent');
select throws_ok($$select submit_guardian_evidence(pg_temp.got('link')::uuid, array[auth.uid() || '/bc.pdf'])$$, 'P0001', null, 'not twice');
select pg_temp.act_as('10');
select pg_temp.keep('req', (select id::text from verification_requests where subject_type = 'guardian' and subject_id = pg_temp.got('link')));
select lives_ok($$select decide_verification(pg_temp.got('req')::uuid, 'clarification', 'Photo is blurred')$$, 'reviewer asks for more');
select pg_temp.act_as('05');
select lives_ok($$select submit_guardian_evidence(pg_temp.got('link')::uuid, array[auth.uid() || '/bc.pdf'])$$, 'the guardian answers');
select pg_temp.act_as('10');
select lives_ok($$select decide_verification(pg_temp.got('req')::uuid, 'verified')$$, 'reviewer verifies');
select pg_temp.act_as('05');
select is((select status from guardian_links where id = pg_temp.got('link')::uuid), 'verified', 'the link is verified');
select lives_ok($$select grant_guardian_consent(pg_temp.got('link')::uuid, array['platform_participation', 'profile_visibility'], '2026-12')$$, 'the new guardian can consent');
select pg_temp.act_as('03');
select is((select is_public from set_athlete_profile_visibility(true)), true, 'and the profile goes public');
select pg_temp.act_as('11');
select throws_ok($$select end_guardian_link(pg_temp.got('link')::uuid)$$, 'P0002', null, 'strangers cannot end a link');
select pg_temp.act_as('05');
select lives_ok($$select end_guardian_link(pg_temp.got('link')::uuid)$$, 'a guardian can step down');
select pg_temp.as_db();
select is((select is_public from athlete_profiles where user_id = pg_temp.uid('03')), false, 'their consent stops with the link');
select is((select status from verification_requests where id = pg_temp.got('req')::uuid), 'revoked', 'and the check is marked revoked');

select pg_temp.act_as('02');
select pg_temp.keep('ccode', create_guardian_invite('mother') ->> 'code');
select pg_temp.act_as('11');
select is((redeem_guardian_code(pg_temp.got('ccode')) ->> 'ok')::boolean, false, 'an adult cannot be linked as a child');
select pg_temp.as_db();
insert into private.code_attempts (user_id) select pg_temp.uid('11') from generate_series(1, 10);
select pg_temp.act_as('11');
select ok(redeem_guardian_code('ABCDE-FGHJK') ->> 'message' like 'Too many%', 'guessing is rate limited');

-- A guardian deleting their account ends the consent they gave.
select pg_temp.act_as('04');
select grant_guardian_consent('00000000-0000-4000-a000-000000000001', array['platform_participation', 'profile_visibility'], '2026-12');
select pg_temp.act_as('03');
select * from set_athlete_profile_visibility(true);
select pg_temp.as_db();
savepoint before_delete;
select lives_ok($$delete from auth.users where id = pg_temp.uid('04')$$, 'a guardian account can be deleted');
select is((select is_public from athlete_profiles where user_id = pg_temp.uid('03')), false, 'and the child goes private');
rollback to before_delete;
select lives_ok($$delete from auth.users where id = pg_temp.uid('03')$$, 'a child account can be deleted');
rollback to before_delete;

-- ---- Institution onboarding ----------------------------------------------
select pg_temp.keep('org', '00000000-0000-4000-9000-000000000001');
select pg_temp.act_as('05');
select pg_temp.keep('u15', save_cohort(pg_temp.got('org')::uuid, null, 'Test U15')::text);
select pg_temp.keep('u17', save_cohort(pg_temp.got('org')::uuid, null, 'Test U17')::text);
select throws_ok($$select save_cohort(pg_temp.got('org')::uuid, null, 'test u15')$$, 'P0001', null, 'cohort names are unique');
select throws_ok($$select set_cohort_staff(pg_temp.got('u15')::uuid, pg_temp.uid('11'), true)$$, 'P0001', null, 'only this institution''s staff can be assigned');
select lives_ok($$select set_cohort_staff(pg_temp.got('u15')::uuid, pg_temp.uid('06'), true)$$, 'the coach is assigned');
select pg_temp.act_as('12');
select throws_ok($$select save_cohort('00000000-0000-4000-9000-000000000002', null, 'X')$$, '42501', null, 'an unverified institution cannot onboard');
select throws_ok($$select import_roster(pg_temp.got('org')::uuid, pg_temp.got('u15')::uuid, 'f.csv', repeat('a', 64), '[{}]', 1)$$, '42501', null, 'an outsider cannot import');
select is((get_institution_roster(pg_temp.got('org')::uuid) ->> 'total')::int, 0, 'or see the roster');
select throws_ok($$select * from provisional_members$$, '42501', null, 'or read the table');

select pg_temp.act_as('06');
select throws_ok($$select import_roster(pg_temp.got('org')::uuid, pg_temp.got('u17')::uuid, 'f.csv', repeat('a', 64), '[{"row":2}]', 1)$$, '42501', null, 'a coach cannot import into another cohort');
select throws_ok($$select import_roster(pg_temp.got('org')::uuid, pg_temp.got('u15')::uuid, 'f.csv', repeat('a', 64), '[{"row":2,"full_name":"Zed Kid","date_of_birth":"2014-02-03"}]', 1)$$, 'P0001', null, 'a junior needs a guardian contact');
select pg_temp.keep('imp', import_roster(pg_temp.got('org')::uuid, pg_temp.got('u15')::uuid, 'f.csv', repeat('a', 64),
  '[{"row":2,"full_name":"Zed Kid","date_of_birth":"2014-02-03","guardian_name":"Zed Parent","guardian_phone":"+919800000001","phone":"+919800000002","roll_number":"T-1"},
    {"row":3,"full_name":"zed  kid","date_of_birth":"2014-02-03","guardian_name":"Zed Parent","guardian_phone":"+919800000001"},
    {"row":4,"full_name":"Zed Adult","date_of_birth":"2001-02-03"}]', 4, '[{"row":5,"codes":["dob_invalid"]}]') ->> 'import_id');
select is((select row(total_rows, imported_rows, duplicate_rows, invalid_rows)::text from member_imports where id = pg_temp.got('imp')::uuid), '(4,2,1,1)', 'the import log counts every row');
select is(find_roster_duplicates(pg_temp.got('org')::uuid, pg_temp.got('u15')::uuid, '[{"row":7,"full_name":"ZED KID","date_of_birth":"2014-02-03"},{"row":8,"full_name":"New","date_of_birth":"2014-02-03"}]'), array[7], 'existing people are spotted');
select throws_ok($$select export_roster(pg_temp.got('org')::uuid)$$, '42501', null, 'a coach cannot export');
select throws_ok($$select create_cohort_claim_codes(pg_temp.got('u15')::uuid)$$, '42501', null, 'or print codes');
select throws_ok($$select rollback_import(pg_temp.got('imp')::uuid)$$, '42501', null, 'or undo an import');
select throws_ok($$select save_provisional_member(pg_temp.got('u15')::uuid, null, '{"full_name":"No Reason","date_of_birth":"2000-01-01"}')$$, 'P0001', null, 'assisted registration needs a reason');
select lives_ok($$select save_provisional_member(pg_temp.got('u15')::uuid, null, '{"full_name":"Zed Assisted","date_of_birth":"2000-01-01","assisted_reason":"No phone","agreement_method":"in_person"}')$$, 'assisted registration works');
select pg_temp.act_as('05');
select save_provisional_member(pg_temp.got('u17')::uuid, null, '{"full_name":"Zed Other","date_of_birth":"2000-01-01","assisted_reason":"No phone","agreement_method":"in_person"}');
select pg_temp.act_as('06');
select is((get_institution_roster(pg_temp.got('org')::uuid, null, null, 'zed') ->> 'total')::int, 3, 'a coach sees only the assigned cohort');
select pg_temp.keep('kid', (get_institution_roster(pg_temp.got('org')::uuid, null, null, 'T-1') -> 'rows' -> 0 ->> 'id'));
select pg_temp.keep('adult', (get_institution_roster(pg_temp.got('org')::uuid, null, null, 'zed adult') -> 'rows' -> 0 ->> 'id'));
select pg_temp.act_as('05');
select ok(jsonb_array_length(export_roster(pg_temp.got('org')::uuid)) >= 4, 'an owner can export');
select ok(exists (select 1 from audit_events where action = 'roster.exported' and actor_id = auth.uid()), 'and it is audited');

-- Claims
select pg_temp.act_as('06');
select pg_temp.keep('claim', create_claim_code(pg_temp.got('kid')::uuid));
select pg_temp.keep('aclaim', create_claim_code(pg_temp.got('adult')::uuid));
select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(get_claim_preview(pg_temp.got('claim')) ->> 'initial', 'Z', 'a visitor sees only an initial');
select is(get_claim_preview('nope'), null, 'and nothing for a bad code');
select throws_ok($$select claim_provisional_record('x', 'member', '2000-01-01')$$, '42501', null, 'claiming needs an account');
select pg_temp.act_as('04');
select is(claim_provisional_record(pg_temp.got('claim'), 'guardian', '2014-02-04', 'mother') ->> 'field', 'dateOfBirth', 'the wrong date of birth is refused');
select is((claim_provisional_record(pg_temp.got('claim'), 'guardian', '2014-02-03', 'mother') ->> 'ok')::boolean, true, 'the guardian claims first');
select is((claim_provisional_record(pg_temp.got('claim'), 'member', '2014-02-03') ->> 'ok')::boolean, false, 'and cannot also be the child');
select pg_temp.act_as('02');
select ok(claim_provisional_record(pg_temp.got('claim'), 'member', '2014-02-03') ->> 'message' like '%different date of birth%', 'an account with another date of birth cannot claim');
select pg_temp.act_as('12');
select is((claim_provisional_record(pg_temp.got('claim'), 'member', '2014-02-03') ->> 'is_minor')::boolean, true, 'the child claims with the same link');
select is((select row(full_name, profile_status, is_public)::text from athlete_profiles), '("Zed Kid",draft,f)', 'a private draft profile is made');
select throws_ok($$update athlete_profiles set date_of_birth = '2000-01-01'$$, 'P0001', null, 'whose date of birth is locked');
select is((select status from guardian_links where child_user_id = auth.uid()), 'pending', 'and the guardian link waits for evidence');
select pg_temp.act_as('06');
select is(get_provisional_member(pg_temp.got('kid')::uuid) ->> 'status', 'consent_pending', 'the institution sees consent is pending');
select is(get_provisional_member(pg_temp.got('kid')::uuid) ->> 'guardian_phone', null, 'and no contact details without sharing consent');
select pg_temp.as_db();
update guardian_links set status = 'verified' where child_user_id = pg_temp.uid('12');
select pg_temp.act_as('04');
select grant_guardian_consent((select id from guardian_links where child_user_id = pg_temp.uid('12')), array['platform_participation', 'institution_sharing'], '2026-12');
select pg_temp.act_as('06');
select is(get_provisional_member(pg_temp.got('kid')::uuid) ->> 'status', 'active', 'consent activates the record');
select is(get_provisional_member(pg_temp.got('kid')::uuid) -> 'consents', '["institution_sharing", "platform_participation"]'::jsonb, 'with sharing consent, permissions are reported');
select pg_temp.act_as('05');
select throws_ok($$select rollback_import(pg_temp.got('imp')::uuid)$$, 'P0001', null, 'a claimed import cannot be undone');
select throws_ok($$select save_provisional_member(pg_temp.got('u15')::uuid, pg_temp.got('kid')::uuid, '{"full_name":"Changed","date_of_birth":"2014-02-03"}')$$, 'P0001', null, 'a claimed record cannot be edited');
select pg_temp.act_as('04');
select lives_ok($$select leave_institution_record(pg_temp.got('kid')::uuid)$$, 'the guardian can take the child off the roster');
select pg_temp.act_as('05');
select is(get_provisional_member(pg_temp.got('kid')::uuid) ->> 'status', 'left', 'the institution sees they left');

-- Five wrong dates of birth cancel the link.
select pg_temp.act_as('09');
do $$ begin for i in 1..5 loop perform claim_provisional_record((select val from v where k = 'aclaim'), 'member', '1999-01-01'); end loop; end $$;
select ok(claim_provisional_record(pg_temp.got('aclaim'), 'member', '2001-02-03') ->> 'message' like '%expired or been replaced%', 'five wrong tries cancel the link');

-- Rollback before any claim, and staff access ends with the role.
select pg_temp.act_as('05');
select pg_temp.keep('imp2', import_roster(pg_temp.got('org')::uuid, pg_temp.got('u17')::uuid, 'g.csv', repeat('b', 64), '[{"row":2,"full_name":"Yan Undo","date_of_birth":"2001-02-03"}]', 1) ->> 'import_id');
select is(rollback_import(pg_temp.got('imp2')::uuid), 1, 'an unclaimed import can be undone');
select throws_ok($$select rollback_import(pg_temp.got('imp2')::uuid)$$, 'P0001', null, 'once');
select pg_temp.as_db();
update organisation_members set status = 'revoked' where user_id = pg_temp.uid('06');
select is((select count(*)::int from org_cohort_staff where user_id = pg_temp.uid('06')), 0, 'losing the role ends cohort access');
update organisations set verification_status = 'revoked' where id = pg_temp.got('org')::uuid;
select pg_temp.act_as('05');
select is((get_institution_roster(pg_temp.got('org')::uuid) ->> 'total')::int, 0, 'losing verification closes the roster');

select * from finish();
rollback;
