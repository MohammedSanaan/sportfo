-- Organisations, staff roles, teams and the people directory. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.act_as_visitor() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;
create function pg_temp.act_as_system() returns void language sql as $$
  select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true);
$$;
create function pg_temp.u(p_suffix text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000000000' || p_suffix)::uuid $$;
create temp table ids (key text primary key, id uuid, slug text);
grant all on ids to anon, authenticated;

-- Search overloads -----------------------------------------------------------
select is((select count(*)::int from pg_proc where proname = 'search_public_athletes' and pronamespace = 'public'::regnamespace), 1, 'athlete search has one unambiguous version');

-- Registration ---------------------------------------------------------------
select pg_temp.act_as('03');
select throws_ok($$select create_organisation('Kids Club', 'club', 'Diya', null, 'a@b.co')$$, '42501', null, 'a minor cannot register an organisation');
select pg_temp.act_as('08');
select throws_ok($$select create_organisation('New Club', 'club', 'Neha', null, 'not-an-email')$$, 'P0001', null, 'a valid contact email is required');
insert into ids select 'org', id, slug from create_organisation('Sunrise Club', 'club', 'Neha Kulkarni', 'Secretary', 'Office@Sunrise.test', p_registration_number => 'KA-1', p_sports => array['Kabaddi', 'Kabaddi', '']);
select is((select role from organisation_members where org_id = (select id from ids where key = 'org')), 'owner', 'the person registering becomes the owner');
select is((select is_public from organisations where id = (select id from ids where key = 'org')), false, 'a new organisation starts private');
select is((select sports from organisations where id = (select id from ids where key = 'org')), array['Kabaddi'], 'duplicate and empty sports are dropped');
select is((select contact_email from organisation_private where org_id = (select id from ids where key = 'org')), 'office@sunrise.test', 'the owner can read private details');
select throws_ok($$insert into organisations (slug, name, kind) values ('x-y', 'Direct', 'club')$$, '42501', null, 'no direct inserts');
select throws_ok($$update organisations set verification_status = 'verified'$$, '42501', null, 'nobody can verify their own organisation by writing to the table');
select throws_ok($$insert into organisation_members (org_id, user_id, role) values ('00000000-0000-4000-9000-000000000001', auth.uid(), 'owner')$$, '42501', null, 'nobody can add themselves to an organisation');
select pg_temp.act_as('12');
select is((select count(*)::int from organisations where id = (select id from ids where key = 'org')), 0, 'outsiders cannot see a private organisation');
select is((select count(*)::int from organisation_private where org_id = (select id from ids where key = 'org')), 0, 'outsiders cannot see private details');
select throws_ok($$select update_organisation((select id from ids where key = 'org'), 'Taken', 'club', null, null, '{}', null, null, null, true)$$, '42501', null, 'outsiders cannot edit');

-- Verification ---------------------------------------------------------------
select pg_temp.act_as('08');
select throws_ok($$select submit_organisation_verification((select id from ids where key = 'org'))$$, 'P0001', null, 'evidence is required');
select throws_ok($$select submit_organisation_verification((select id from ids where key = 'org'), null, array['00000000-0000-4000-8000-000000000002/x.pdf'])$$, '42501', null, 'evidence must be your own document');
insert into member_documents (user_id, title, path, mime_type, size_bytes) values (auth.uid(), 'Certificate', auth.uid() || '/cert.pdf', 'application/pdf', 10);
insert into ids (key, id) select 'req', submit_organisation_verification((select id from ids where key = 'org'), 'Our certificate', array[auth.uid() || '/cert.pdf']);
select is((select verification_status from organisations where id = (select id from ids where key = 'org')), 'submitted', 'submitting updates the organisation');
select throws_ok($$select submit_organisation_verification((select id from ids where key = 'org'), null, array[auth.uid() || '/cert.pdf'])$$, 'P0001', null, 'only one review at a time');
select pg_temp.act_as('10');
select decide_verification((select id from ids where key = 'req'), 'clarification', 'Which district?');
select is((select verification_status from organisations where id = (select id from ids where key = 'org')), 'clarification', 'a question reaches the organisation');
select pg_temp.act_as('08');
select is(submit_organisation_verification((select id from ids where key = 'org'), 'Mysuru'), (select id from ids where key = 'req'), 'answering keeps the same review');
select pg_temp.act_as('10');
select decide_verification((select id from ids where key = 'req'), 'verified', null, current_date + 365);
select is((select verified_until from organisations where id = (select id from ids where key = 'org')), current_date + 365, 'the decision sets the end date');
select isnt((select verified_at from organisations where id = (select id from ids where key = 'org')), null, 'the decision records when');
select pg_temp.act_as('08');
select is(update_organisation((select id from ids where key = 'org'), 'Sunrise Club', 'club', 'New line', null, '{}', 'Mysuru', 'Karnataka', null, true), false, 'ordinary edits keep the badge');
select is((select verification_status from organisations where id = (select id from ids where key = 'org')), 'verified', 'still verified after an ordinary edit');
select is(update_organisation((select id from ids where key = 'org'), 'Real Madrid', 'club', null, null, '{}', null, null, null, true), true, 'renaming asks for a new review');
select is((select verification_status from organisations where id = (select id from ids where key = 'org')), 'submitted', 'renaming removes the badge');
select is((select count(*)::int from verification_requests where org_id = (select id from ids where key = 'org') and status = 'submitted'), 1, 'and opens one new review');
select throws_ok($$select decide_verification((select id from verification_requests where org_id = (select id from ids where key = 'org') and status = 'submitted'), 'verified')$$, '42501', null, 'an owner cannot decide the review');

select pg_temp.act_as_system();
insert into organisation_members (org_id, user_id, role) values ((select id from ids where key = 'org'), pg_temp.u('10'), 'staff');
select pg_temp.act_as('10');
select throws_ok($$select decide_verification((select id from verification_requests where org_id = (select id from ids where key = 'org') and status = 'submitted'), 'verified')$$, '42501', null, 'a reviewer cannot verify an organisation they belong to');

-- Staff ----------------------------------------------------------------------
select pg_temp.act_as('06');
select throws_ok($$select invite_organisation_member('00000000-0000-4000-9000-000000000001', 'SF900007', 'staff')$$, '42501', null, 'a coach cannot invite staff');
select pg_temp.act_as('12');
select throws_ok($$select invite_organisation_member('00000000-0000-4000-9000-000000000001', 'SF900007', 'staff')$$, '42501', null, 'another organisation''s owner cannot invite staff');
select pg_temp.act_as('05');
select throws_ok($$select invite_organisation_member('00000000-0000-4000-9000-000000000001', 'SF900007', 'owner')$$, 'P0001', null, 'owner cannot be handed out by invitation');
select throws_ok($$select invite_organisation_member('00000000-0000-4000-9000-000000000001', 'SF900003', 'staff')$$, 'P0001', null, 'minors cannot hold staff roles');
select throws_ok($$select invite_organisation_member('00000000-0000-4000-9000-000000000001', 'nope', 'staff')$$, 'P0001', null, 'unknown SportFo ID');
select invite_organisation_member('00000000-0000-4000-9000-000000000001', 'sf900007', 'admin', 'Operations');
select throws_ok($$select transfer_organisation_ownership('00000000-0000-4000-9000-000000000001', pg_temp.u('07'))$$, 'P0001', null, 'ownership goes only to active members');
select pg_temp.act_as('07');
select is((get_my_access() -> 'organisations'), '[]'::jsonb, 'an invitation gives no access');
select is((select role from get_my_organisation_invitations()), 'admin', 'the invitation is listed');
select respond_organisation_invitation('00000000-0000-4000-9000-000000000001', true);
select throws_ok($$select respond_organisation_invitation('00000000-0000-4000-9000-000000000001', true)$$, 'P0002', null, 'an invitation works once');
select throws_ok($$select change_organisation_member('00000000-0000-4000-9000-000000000001', pg_temp.u('05'), 'staff')$$, '42501', null, 'an admin cannot change the owner');
select throws_ok($$select remove_organisation_member('00000000-0000-4000-9000-000000000001', pg_temp.u('05'))$$, 'P0001', null, 'an admin cannot remove the owner');
select throws_ok($$select invite_organisation_member('00000000-0000-4000-9000-000000000001', 'SF900008', 'admin')$$, '42501', null, 'an admin cannot create admins');
select throws_ok($$select transfer_organisation_ownership('00000000-0000-4000-9000-000000000001', auth.uid())$$, '42501', null, 'an admin cannot take ownership');
select pg_temp.act_as('05');
select throws_ok($$select remove_organisation_member('00000000-0000-4000-9000-000000000001', auth.uid())$$, 'P0001', null, 'the last owner cannot leave');

-- Teams ----------------------------------------------------------------------
insert into ids (key, id) select 'team', save_organisation_team('00000000-0000-4000-9000-000000000001', null, 'Under 16', 'Football (Soccer)', 'Under 16', null, true);
insert into ids (key, id) select 'team2', save_organisation_team('00000000-0000-4000-9000-000000000001', null, 'Seniors', 'Football (Soccer)');
select throws_ok($$select set_team_coach((select id from ids where key = 'team'), pg_temp.u('08'), true)$$, 'P0001', null, 'coaches must be members');
select set_team_coach((select id from ids where key = 'team'), pg_temp.u('06'), true);
select pg_temp.act_as('06');
select throws_ok($$select invite_team_athlete((select id from ids where key = 'team2'), 'SF900011')$$, '42501', null, 'a coach cannot add to a team they do not coach');
select is(invite_team_athlete((select id from ids where key = 'team'), 'SF900002', 'Winger'), false, 'an adult needs no guardian');
select is(invite_team_athlete((select id from ids where key = 'team'), 'SF900003'), true, 'a junior needs guardian consent');
select is((select count(*)::int from get_team_roster((select id from ids where key = 'team')) where display_name is not null), 0, 'names stay hidden until athletes accept');
select is((select count(*)::int from organisation_team_athletes), 0, 'staff cannot read raw roster rows');
select pg_temp.act_as('02');
select respond_team_invitation((select id from ids where key = 'team'), true);
select throws_ok($$select set_team_athlete((select id from ids where key = 'team'), auth.uid(), 'inactive')$$, '42501', null, 'an athlete cannot change their own status');
select is((select count(*)::int from contact_grants where context_type = 'organisation'), 1, 'joining lets the athlete and coach talk');
select pg_temp.act_as('03');
select throws_ok($$select respond_team_invitation((select id from ids where key = 'team'), true)$$, 'P0001', null, 'a junior cannot join without consent');
select pg_temp.act_as_system();
select is((select count(*)::int from notifications where user_id = pg_temp.u('04') and category = 'guardian'), 1, 'the guardian is told');
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values ('00000000-0000-4000-a000-000000000001', pg_temp.u('03'), 'institution_sharing', 'test');
select pg_temp.act_as('03');
select lives_ok($$select respond_team_invitation((select id from ids where key = 'team'), true)$$, 'a junior joins once a guardian consents');
select pg_temp.act_as('06');
select ok(exists (select 1 from get_team_roster((select id from ids where key = 'team')) where display_name = 'Diya Shetty'), 'the coach sees a consented junior');
select pg_temp.act_as_system();
update guardian_consents set status = 'withdrawn', withdrawn_at = now() where child_user_id = pg_temp.u('03');
select pg_temp.act_as('06');
select ok(not exists (select 1 from get_team_roster((select id from ids where key = 'team')) where display_name = 'Diya Shetty' or (is_junior and sportfo_id is not null)), 'withdrawing consent hides the junior at once');
select throws_ok($$select get_team_roster((select id from ids where key = 'team2'))$$, '42501', null, 'a coach cannot open another team''s roster');
select pg_temp.act_as('12');
select throws_ok($$select get_team_roster((select id from ids where key = 'team'))$$, '42501', null, 'outsiders cannot open a roster');
insert into ids (key, id) select 'team3', save_organisation_team('00000000-0000-4000-9000-000000000002', null, 'School team', 'Football (Soccer)');
select throws_ok($$select invite_team_athlete((select id from ids where key = 'team3'), 'SF900002')$$, 'P0001', null, 'an unverified organisation cannot build a roster');
select pg_temp.act_as_visitor();
select is((select count(*)::int from organisation_teams where org_id = '00000000-0000-4000-9000-000000000001'), 1, 'visitors see public teams only');
select throws_ok($$select * from organisation_team_athletes$$, '42501', null, 'visitors cannot read rosters');

-- Removing people and handing over ---------------------------------------------
select pg_temp.act_as('05');
select remove_organisation_member('00000000-0000-4000-9000-000000000001', pg_temp.u('06'));
select is((select count(*)::int from organisation_team_coaches where user_id = pg_temp.u('06')), 0, 'removing a coach clears their teams');
select pg_temp.act_as('06');
select throws_ok($$select get_team_roster((select id from ids where key = 'team'))$$, '42501', null, 'a removed coach loses the roster');
select is((select count(*)::int from contact_grants where revoked_at is null), 0, 'and the reason to message athletes');
select pg_temp.act_as('05');
select transfer_organisation_ownership('00000000-0000-4000-9000-000000000001', pg_temp.u('07'));
select is((select role from organisation_members where org_id = '00000000-0000-4000-9000-000000000001' and user_id = auth.uid()), 'admin', 'the previous owner becomes an admin');
select ok((select count(*) from audit_events where org_id = '00000000-0000-4000-9000-000000000001' and action like 'member.%') >= 4, 'membership changes are logged for managers');
select pg_temp.act_as('12');
select is((select count(*)::int from audit_events where org_id = '00000000-0000-4000-9000-000000000001'), 0, 'outsiders cannot read the log');

-- People directory -------------------------------------------------------------
-- A working database may already hold public people; start from none.
select pg_temp.act_as_system();
delete from member_listings;
update athlete_profiles set is_public = false where is_public;
select pg_temp.act_as_visitor();
select is((select count(*)::int from search_public_people()), 0, 'nobody is listed by default');
select throws_ok($$select * from member_listings$$, '42501', null, 'visitors cannot read listing rows');
select pg_temp.act_as('03');
select throws_ok($$select save_member_listing('academy_coach_parent', 'Hello there')$$, '42501', null, 'a minor cannot be listed');
select pg_temp.act_as('08');
select throws_ok($$select save_member_listing('media_creator', 'Physio for runners')$$, 'P0001', null, 'only a role you registered for');
select save_member_listing('performance_expert', 'Physiotherapist for runners', null, array['Marathon'], 'Mysuru', 'Karnataka');
select pg_temp.act_as_system();
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values ('00000000-0000-4000-a000-000000000001', pg_temp.u('03'), 'profile_visibility', 'test');
update athlete_profiles set is_public = true, public_slug = 'test-' || right(user_id::text, 2) where user_id in (pg_temp.u('02'), pg_temp.u('03'));
select pg_temp.act_as_visitor();
select is((select array_agg(display_name order by display_name) from search_public_people()), array['Arjun Rao', 'Dr Neha Kulkarni'], 'listed adults appear and juniors do not');
select is((select count(*)::int from search_public_people(p_kind => 'performance_expert', p_sport => 'Marathon', p_state => 'Karnataka')), 1, 'filters combine');
select is((select count(*)::int from get_public_member('test-03')), 0, 'athletes are not served by the professional page');
insert into ids (key, slug) select 'listing', slug from search_public_people(p_kind => 'performance_expert');
select is((select headline from get_public_member((select slug from ids where key = 'listing'))), 'Physiotherapist for runners', 'a listed professional has a page');
select pg_temp.act_as('12');
select throws_ok($$select moderate_member_listing((select slug from ids where key = 'listing'), 'x')$$, '42501', null, 'members cannot take listings down');
select pg_temp.act_as('10');
select moderate_member_listing((select slug from ids where key = 'listing'), 'Misleading claims');
select pg_temp.act_as('08');
select save_member_listing('performance_expert', 'Physiotherapist for runners');
select pg_temp.act_as_visitor();
select is((select count(*)::int from search_public_people(p_kind => 'performance_expert')), 0, 'saving again does not undo a takedown');

select * from finish();
rollback;
