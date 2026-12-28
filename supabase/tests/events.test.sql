-- Run with `npm run test:db -- events`. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.u(p_suffix text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000000000' || p_suffix)::uuid $$;
create function pg_temp.org(p_suffix text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-9000-0000000000' || p_suffix)::uuid $$;
create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_db() returns void language sql as $$ select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true) $$;
create temp table ids (k text primary key, v uuid);
grant all on ids to anon, authenticated;
create function pg_temp.id(p text) returns uuid language sql stable as $$ select v from ids where k = p $$;
create function pg_temp.details(p_extra jsonb default '{}') returns jsonb language sql stable as $$
  select jsonb_build_object('title', 'Lakeside Open Meet', 'sport', 'Swimming', 'description', 'A one-day meet.', 'terms', 'Be fair.',
    'starts_at', now() + interval '30 days', 'ends_at', now() + interval '30 days 6 hours', 'registration_closes_at', now() + interval '20 days',
    'venue_name', 'Lakeside Pool', 'city', 'Bengaluru', 'state', 'Karnataka', 'joining_details', 'Gate 3') || p_extra $$;
-- Whatever the environment holds, start from a known place.
update athlete_profiles set date_of_birth = '2003-04-12', gender = 'male' where user_id = pg_temp.u('02');
update athlete_profiles set date_of_birth = (current_date - interval '14 years')::date, gender = 'female' where user_id = pg_temp.u('03');
update athlete_profiles set date_of_birth = '2001-11-02', gender = 'female' where user_id = pg_temp.u('11');
delete from guardian_consents where child_user_id = pg_temp.u('03');

-- Creating ------------------------------------------------------------------
select pg_temp.act_as('12');
select throws_ok($$select save_event(pg_temp.org('01'), null, pg_temp.details(), '[{"name":"A"}]')$$, '42501', null, 'outsiders cannot create events for another organisation');
select pg_temp.act_as('06');
select throws_ok($$select save_event(pg_temp.org('01'), null, pg_temp.details(), '[{"name":"A"}]')$$, '42501', null, 'a coach is not an organiser');
select pg_temp.act_as('05');
select throws_ok($$select save_event(pg_temp.org('01'), null, pg_temp.details(), '[]')$$, 'P0001', 'Add at least one category', 'an event needs a category');
select throws_ok($$select save_event(pg_temp.org('01'), null, pg_temp.details(jsonb_build_object('ends_at', now())), '[{"name":"A"}]')$$, 'P0001', 'The event can''t end before it starts', 'dates must be in order');
insert into ids select 'event', event_id from save_event(pg_temp.org('01'), null, pg_temp.details('{"status":"published"}'),
  '[{"name":"Open sprint","capacity":1},{"name":"Girls under 16","gender":"female","max_age":15,"fee_inr":300},{"name":"Senior","min_age":18}]');
select is((select status from events where id = pg_temp.id('event')), 'draft', 'a new event is a draft whatever the client sends');
insert into ids select 'open', id from event_categories where event_id = pg_temp.id('event') and name = 'Open sprint';
insert into ids select 'girls', id from event_categories where event_id = pg_temp.id('event') and name = 'Girls under 16';
insert into ids select 'senior', id from event_categories where event_id = pg_temp.id('event') and name = 'Senior';
select throws_ok($$update events set status = 'published'$$, '42501', null, 'status cannot be written directly');
select throws_ok($$insert into event_registrations (event_id, category_id, user_id, status, terms_version) values (pg_temp.id('event'), pg_temp.id('open'), auth.uid(), 'confirmed', 1)$$, '42501', null, 'registrations cannot be written directly');

select pg_temp.act_as('02');
select is((select count(*)::int from events where id = pg_temp.id('event')), 0, 'a draft is invisible to members');
select throws_ok($$select register_for_event(pg_temp.id('open'), 1)$$, 'P0002', null, 'nobody can register for a draft');
select throws_ok($$select submit_event(pg_temp.id('event'))$$, '42501', null, 'only the team can submit');

-- Review --------------------------------------------------------------------
select pg_temp.act_as('05');
select lives_ok($$select submit_event(pg_temp.id('event'))$$, 'the team submits for review');
select throws_ok($$select save_event(pg_temp.org('01'), pg_temp.id('event'), pg_temp.details(), '[{"name":"A"}]')$$, 'P0001', null, 'an event in review is locked');
select lives_ok($$select recall_event(pg_temp.id('event'))$$, 'the team can take it back');
select lives_ok($$select submit_event(pg_temp.id('event'))$$, 'and submit again');
select pg_temp.act_as('10');
select is((select count(*)::int from events where id = pg_temp.id('event')), 1, 'a moderator can read what they review');
select lives_ok($$select decide_review((select id from review_queue where entity_id = pg_temp.id('event')), 'approved')$$, 'a moderator approves');
select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select status from events where id = pg_temp.id('event')), 'published', 'visitors see the published event');
select is((select count(*)::int from search_events(p_sport => 'Swimming', p_age => 14, p_gender => 'female', p_org => 'lakeside-sports-academy') where id = pg_temp.id('event')), 1, 'discovery filters by age and gender');
select is((select count(*)::int from search_events(p_query => 'lakeside open', p_state => 'Kerala') where id = pg_temp.id('event')), 0, 'and by state');
select throws_ok($$select * from event_private$$, '42501', null, 'private event details are closed to visitors');
select throws_ok($$select * from event_registrations$$, '42501', null, 'registrations are closed to visitors');
select throws_ok($$select register_for_event(pg_temp.id('open'), 1)$$, '42501', null, 'visitors cannot register');

-- Registering ---------------------------------------------------------------
select pg_temp.act_as('02');
select throws_ok($$select register_for_event(pg_temp.id('open'), 9)$$, 'P0001', null, 'the current terms must be accepted');
select throws_ok($$select register_for_event(pg_temp.id('girls'), 1)$$, 'P0001', null, 'age limits are enforced');
select throws_ok($$select register_for_event(pg_temp.id('open'), 1, pg_temp.u('11'))$$, '42501', null, 'you cannot register another adult');
insert into ids select 'r02', register_for_event(pg_temp.id('open'), 1);
select is((select status from event_registrations where id = pg_temp.id('r02')), 'confirmed', 'the first place is confirmed');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('r02')), 1, 'it lands on the calendar');
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('event')), 1, 'registrant and organiser can talk');
select throws_ok($$select register_for_event(pg_temp.id('open'), 1)$$, 'P0001', 'Already registered for this category', 'no double registration');
select is(get_event_joining_details(pg_temp.id('event')), 'Gate 3', 'confirmed participants see joining details');
select throws_ok($$select decide_event_registrations(pg_temp.id('event'), array[pg_temp.id('r02')], 'rejected')$$, '42501', null, 'members cannot decide');
select throws_ok($$select * from get_event_registrants(pg_temp.id('event'))$$, '42501', null, 'members cannot list registrants');
select throws_ok($$select * from export_event_registrants(pg_temp.id('event'))$$, '42501', null, 'members cannot export registrants');

select pg_temp.act_as('11');
insert into ids select 'r11', register_for_event(pg_temp.id('open'), 1);
select is((select status from event_registrations where id = pg_temp.id('r11')), 'waitlisted', 'a full category waitlists');
select is(get_event_joining_details(pg_temp.id('event')), null, 'the waitlist does not see joining details');
select is((select count(*)::int from event_registrations where user_id = pg_temp.u('02')), 0, 'registrants cannot see each other');

-- Minors --------------------------------------------------------------------
select pg_temp.act_as('03');
select throws_ok($$select register_for_event(pg_temp.id('girls'), 1)$$, 'P0001', null, 'a minor needs guardian consent');
select throws_ok($$select request_event_contact(pg_temp.id('event'))$$, 'P0001', null, 'a minor needs consent to message an organiser');
select pg_temp.act_as('04');
select throws_ok($$select register_for_event(pg_temp.id('girls'), 1, pg_temp.u('03'))$$, 'P0001', null, 'so does a guardian registering a child');
select pg_temp.as_db();
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version)
  select id, child_user_id, 'events', 'test' from guardian_links where child_user_id = pg_temp.u('03') and status = 'verified';
select pg_temp.act_as('04');
insert into ids select 'r03', register_for_event(pg_temp.id('girls'), 1, pg_temp.u('03'));
select is((select payment_status from event_registrations where id = pg_temp.id('r03')), 'pending', 'a fee is pending, never assumed paid');
select throws_ok($$select register_for_event(pg_temp.id('senior'), 1, pg_temp.u('03'))$$, 'P0001', null, 'a child cannot enter the senior category');
select is((select count(*)::int from calendar_entries where user_id = pg_temp.u('03') and source_id = pg_temp.id('r03')), 1, 'the guardian sees the child''s calendar');
select pg_temp.as_db();
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('event') and pg_temp.u('03') in (user_low, user_high)), 0, 'the organiser cannot message the child');
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('event') and pg_temp.u('04') in (user_low, user_high)), 1, 'but can message the guardian');

select pg_temp.act_as('04');
select is((select count(*)::int from get_my_event_registrations() where title = 'Lakeside Open Meet'), 1, 'a guardian lists their child''s registrations');
select is((select count(*)::int from get_my_event_registrations(true) where title = 'Lakeside Open Meet'), 0, 'upcoming and past are separate');

-- Payments and decisions ------------------------------------------------------
select pg_temp.act_as('12');
select throws_ok($$select record_event_payment(pg_temp.id('r03'), 'paid', 'cash')$$, '42501', null, 'another organisation cannot record payments');
select pg_temp.act_as('05');
select throws_ok($$select record_event_payment(pg_temp.id('r03'), 'paid')$$, 'P0001', null, 'a payment needs a method');
select lives_ok($$select record_event_payment(pg_temp.id('r03'), 'paid', 'upi', 'UTR 1')$$, 'the organiser records an offline payment');
select is((select count(*)::int from audit_events where action = 'event.payment_paid' and entity_id = pg_temp.id('r03')::text), 1, 'with an audit entry');
select is((select display_name from get_event_registrants(pg_temp.id('event'), pg_temp.id('girls'))), 'Diya Shetty', 'the organiser sees a consented junior''s name');
select is((select count(*)::int from export_event_registrants(pg_temp.id('event'))), 3, 'export returns every registration');
select is((select count(*)::int from audit_events where action = 'event.registrants_exported' and entity_id = pg_temp.id('event')::text), 1, 'export is audited');
select throws_ok($$select decide_event_registrations(pg_temp.id('event'), array[pg_temp.id('r11')], 'confirmed')$$, 'P0001', null, 'a full category cannot be overfilled');
select throws_ok($$select decide_event_registrations(pg_temp.id('event'), array[pg_temp.id('r02')], 'rejected')$$, 'P0001', null, 'removing a confirmed participant needs a reason');
select throws_ok($$select set_event_check_in(pg_temp.id('r02'), true)$$, 'P0001', null, 'check-in waits for the event day');
select throws_ok($$select save_event_results(pg_temp.id('open'), 'manual_entry', null, '[]')$$, 'P0001', null, 'results wait for the event to start');
select is(announce_to_event(pg_temp.id('event'), 'Warm-up times', 'Warm-up starts at 7.'), 2, 'announcements reach confirmed participants');

-- Waitlist promotion ----------------------------------------------------------
select pg_temp.act_as('11');
select throws_ok($$select withdraw_event_registration(pg_temp.id('r02'))$$, 'P0002', null, 'you cannot withdraw someone else');
select pg_temp.act_as('02');
select lives_ok($$select withdraw_event_registration(pg_temp.id('r02'))$$, 'a registrant can withdraw');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('r02')), 0, 'and it leaves the calendar');
select pg_temp.act_as('11');
select is((select status from event_registrations where id = pg_temp.id('r11')), 'confirmed', 'the waitlist moves up');
select ok(exists (select 1 from notifications where title like 'A place opened up%'), 'and is told');

-- Consent withdrawal ----------------------------------------------------------
select pg_temp.as_db();
update guardian_consents set status = 'withdrawn', withdrawn_at = now() where child_user_id = pg_temp.u('03') and purpose = 'events';
select is((select status || '/' || payment_status from event_registrations where id = pg_temp.id('r03')), 'withdrawn/refund_due', 'withdrawing consent ends the place and flags the refund');

-- Editing a live event ----------------------------------------------------------
select pg_temp.act_as('05');
select throws_ok($$select save_event(pg_temp.org('01'), pg_temp.id('event'), pg_temp.details(), '[{"name":"New only"}]')$$, 'P0001', null, 'categories with registrations stay');
select lives_ok($$select save_event(pg_temp.org('01'), pg_temp.id('event'), pg_temp.details('{"terms":"Be very fair.","venue_name":"City Pool"}'),
  jsonb_build_array(jsonb_build_object('id', pg_temp.id('open'), 'name', 'Open sprint', 'capacity', 2), jsonb_build_object('id', pg_temp.id('girls'), 'name', 'Girls under 16', 'gender', 'female', 'max_age', 15, 'fee_inr', 300), jsonb_build_object('id', pg_temp.id('senior'), 'name', 'Senior', 'min_age', 18)))$$, 'a live event can be updated');
select is((select status || terms_version from events where id = pg_temp.id('event')), 'published2', 'it stays live with a new terms version');
select is((select status from review_queue where entity_id = pg_temp.id('event')), 'pending', 'and the new wording is reviewed');
select pg_temp.act_as('11');
select is((select location from calendar_entries where source_id = pg_temp.id('r11')), 'City Pool, Bengaluru', 'calendars follow the change');

-- Event day and results ---------------------------------------------------------
select pg_temp.as_db();
update events set starts_at = now() - interval '1 minute', ends_at = now() + interval '1 minute', registration_closes_at = now() - interval '1 hour' where id = pg_temp.id('event');
update guardian_consents set status = 'granted', withdrawn_at = null where child_user_id = pg_temp.u('03') and purpose = 'events';
update event_registrations set status = 'confirmed' where id = pg_temp.id('r03');
select pg_temp.act_as('02');
select throws_ok($$select register_for_event(pg_temp.id('open'), 2)$$, 'P0001', null, 'registration closes');
select pg_temp.act_as('05');
select lives_ok($$select set_event_check_in(pg_temp.id('r11'), true)$$, 'check-in works on the day');
select throws_ok($$select save_event_results(pg_temp.id('open'), 'manual_entry', null, jsonb_build_array(jsonb_build_object('registration_id', pg_temp.id('r02'), 'placement', 1)))$$, 'P0001', null, 'withdrawn people get no result');
select is(save_event_results(pg_temp.id('open'), 'electronic_timing', 'Lane sensors', jsonb_build_array(jsonb_build_object('registration_id', pg_temp.id('r11'), 'placement', 1, 'mark', '27.10 s'))), 1, 'results are saved');
select is((select count(*)::int from get_event_results(pg_temp.id('event'))), 0, 'but not public yet');
select throws_ok($$select request_event_results_verification(pg_temp.id('open'), null, '{}')$$, 'P0001', null, 'drafts cannot be verified');
select lives_ok($$select publish_event_results(pg_temp.id('open'))$$, 'results are published');
select throws_ok($$select save_event_results(pg_temp.id('open'), 'electronic_timing', 'Lane sensors', jsonb_build_array(jsonb_build_object('registration_id', pg_temp.id('r11'), 'placement', 1, 'mark', '27.01 s')))$$, 'P0001', null, 'a correction needs a reason');
select lives_ok($$select request_event_results_verification(pg_temp.id('open'), 'Official sheet', array[auth.uid() || '/sheet.pdf'])$$, 'the team asks for a check');
select pg_temp.act_as('10');
select lives_ok($$select decide_verification((select id from verification_requests where subject_type = 'event_result' and subject_id = pg_temp.id('open')::text), 'verified')$$, 'a reviewer verifies');
select is((select verification_status from event_result_sheets where category_id = pg_temp.id('open')), 'verified', 'the sheet shows it');
select pg_temp.act_as('05');
select is(save_event_results(pg_temp.id('open'), 'electronic_timing', 'Lane sensors', jsonb_build_array(jsonb_build_object('registration_id', pg_temp.id('r11'), 'placement', 1, 'mark', '27.01 s')), 'Misread display'), 1, 'a correction is saved');
select is((select verification_status from event_result_sheets where category_id = pg_temp.id('open')), 'expired', 'a correction ends the verification');
select is((select before ->> 'mark' from event_result_changes where category_id = pg_temp.id('open')), '27.10 s', 'history keeps the old mark');
select save_event_results(pg_temp.id('girls'), 'official_scoresheet', null, jsonb_build_array(jsonb_build_object('registration_id', pg_temp.id('r03'), 'placement', 1)));
select publish_event_results(pg_temp.id('girls'));
select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select display_name from get_event_results(pg_temp.id('event')) where category_id = pg_temp.id('girls')), 'Junior participant', 'juniors are masked in public results');
select is((select display_name || mark || correction_reason from get_event_results(pg_temp.id('event')) where category_id = pg_temp.id('open')), 'Priya Reddy27.01 sMisread display', 'adults and corrections are shown');
select pg_temp.act_as('04');
select is((select display_name from get_event_results(pg_temp.id('event')) where is_mine), 'Diya Shetty', 'a guardian sees their child''s result');
select pg_temp.act_as('05');
select lives_ok($$select complete_event(pg_temp.id('event'))$$, 'the event is completed');
select throws_ok($$select cancel_event(pg_temp.id('event'), 'x')$$, 'P0001', null, 'a completed event cannot be cancelled');

-- Manual approval, removal and cancellation ---------------------------------------
insert into ids select 'event2', event_id from save_event(pg_temp.org('01'), null, pg_temp.details('{"approval_mode":"manual"}'), '[{"name":"Open","capacity":1}]');
insert into ids select 'c2', id from event_categories where event_id = pg_temp.id('event2');
select submit_event(pg_temp.id('event2'));
select pg_temp.act_as('10');
select decide_review((select id from review_queue where entity_id = pg_temp.id('event2')), 'approved');
select pg_temp.act_as('02');
insert into ids select 'm02', register_for_event(pg_temp.id('c2'), 1);
select pg_temp.act_as('11');
insert into ids select 'm11', register_for_event(pg_temp.id('c2'), 1);
select is((select status from event_registrations where id = pg_temp.id('m11')), 'pending', 'manual approval holds registrations');
select pg_temp.act_as('05');
select throws_ok($$select decide_event_registrations(pg_temp.id('event2'), array[pg_temp.id('m02'), pg_temp.id('m11')], 'confirmed')$$, 'P0001', null, 'bulk accept respects capacity');
select is(decide_event_registrations(pg_temp.id('event2'), array[pg_temp.id('m02')], 'confirmed'), 1, 'one is accepted');
select is(decide_event_registrations(pg_temp.id('event2'), array[pg_temp.id('m11')], 'waitlisted'), 1, 'one is waitlisted');
select is(decide_event_registrations(pg_temp.id('event2'), array[pg_temp.id('m02')], 'rejected', 'Entered the wrong event'), 1, 'a confirmed place can be taken back');
select is((select status from event_registrations where id = pg_temp.id('m11')), 'confirmed', 'and goes to the waitlist');
select pg_temp.act_as('10');
select decide_review((select id from review_queue where entity_id = pg_temp.id('event2')), 'removed', 'Complaint');
select pg_temp.act_as('11');
select is((select status from events where id = pg_temp.id('event2')), 'removed', 'a registrant still sees a removed event');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('m11')), 0, 'but it leaves the calendar');
select pg_temp.act_as('10');
select decide_review((select id from review_queue where entity_id = pg_temp.id('event2')), 'approved');
select pg_temp.act_as('05');
select throws_ok($$select cancel_event(pg_temp.id('event2'), ' ')$$, 'P0001', null, 'cancelling needs a reason');
select lives_ok($$select cancel_event(pg_temp.id('event2'), 'Pool closed')$$, 'the organiser cancels');
select pg_temp.act_as('11');
select is((select status from event_registrations where id = pg_temp.id('m11')), 'cancelled', 'registrations are cancelled');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('m11')), 0, 'calendars are cleared');
select ok(exists (select 1 from notifications where title like 'Event cancelled%' and body = 'Pool closed'), 'registrants are told why');

-- Calendar ------------------------------------------------------------------------
select lives_ok($$insert into calendar_entries (user_id, source_type, title, starts_at) values (auth.uid(), 'training', 'Gym', now())$$, 'members add their own entries');
select throws_ok($$insert into calendar_entries (user_id, source_type, title, starts_at) values (auth.uid(), 'event', 'Fake', now())$$, '42501', null, 'but not module entries');
select throws_ok($$insert into calendar_entries (user_id, source_type, title, starts_at) values (pg_temp.u('02'), 'personal', 'Spam', now())$$, '42501', null, 'or entries for others');
select pg_temp.act_as('02');
select is((select count(*)::int from calendar_entries where title = 'Gym'), 0, 'calendars are private');

-- Totals for the organiser's list --------------------------------------------
select pg_temp.as_db();
insert into ids select 'totals', r.event_id from event_registrations r join events e on e.id = r.event_id where r.status = 'confirmed' and e.org_id = pg_temp.org('01') limit 1;
select pg_temp.act_as('05');
select ok((select confirmed > 0 from get_managed_event_totals(array[pg_temp.id('totals')])), 'an organiser sees totals for their events');
select pg_temp.act_as('12');
select is_empty($$select * from get_managed_event_totals(array[pg_temp.id('totals')])$$, 'outsiders get no totals');

select * from finish();
rollback;
