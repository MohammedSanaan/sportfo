-- Run with `npm run test:db -- services`. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- Rows left by trying the app locally would change the counts below.
delete from public.service_credentials;

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.as_visitor() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;
create function pg_temp.id(p_suffix text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000000000' || p_suffix)::uuid $$;
-- Ids made along the way, readable whichever role is active.
create temp table refs (key text primary key, id uuid, at timestamptz);
grant all on refs to authenticated, anon;
create function pg_temp.ref(p_key text) returns uuid language sql stable as $$ select id from refs where key = p_key $$;
create function pg_temp.at(p_key text) returns timestamptz language sql stable as $$ select at from refs where key = p_key $$;
create function pg_temp.approve(p_entity uuid) returns void language sql as $$ select decide_review(id, 'approved') from review_queue where entity_id = p_entity $$;
insert into member_documents (id, user_id, title, category, path, mime_type, size_bytes) values
  ('00000000-0000-4000-b600-000000000001', pg_temp.id('08'), 'Physio degree', 'certificate', pg_temp.id('08') || '/degree.pdf', 'application/pdf', 1000),
  ('00000000-0000-4000-b600-000000000002', pg_temp.id('02'), 'Boot receipt', 'other', pg_temp.id('02') || '/receipt.pdf', 'application/pdf', 1000),
  ('00000000-0000-4000-b600-000000000003', pg_temp.id('09'), 'Transfer proof', 'other', pg_temp.id('09') || '/transfer.pdf', 'application/pdf', 1000);

create function pg_temp.listing(p_title text) returns jsonb language sql as $$
  select jsonb_build_object('title', p_title, 'category', 'physiotherapy', 'scope', 'Assessment and a written recovery plan',
    'description', 'One to one sessions for athletes returning from injury.', 'sports', array['Football (Soccer)'], 'age_groups', array['13_17', '18_plus'],
    'mode', 'both', 'city', 'Bengaluru', 'state', 'Karnataka', 'price_inr', 1500, 'price_unit', 'session', 'duration_minutes', 60,
    'cancellation_terms', 'Free up to 24 hours before.', 'refund_terms', 'Full refund if I cancel.',
    'availability', (select jsonb_agg(jsonb_build_object('weekday', d, 'start', '09:00', 'end', '12:00')) from generate_series(0, 6) d));
$$;

-- Listings ---------------------------------------------------------------
select pg_temp.act_as('02');
select throws_ok($$select save_service(null, pg_temp.listing('Athlete selling physio'))$$, '42501', null, 'an athlete registration cannot list services');
select pg_temp.act_as('08');
insert into refs select 'listing', save_service(null, pg_temp.listing('Injury recovery sessions') || '{"status": "published", "provider_name": "Someone Famous"}');
select is((select status || '/' || provider_name from service_listings where id = pg_temp.ref('listing')), 'draft/Dr Neha Kulkarni', 'a new listing is a draft under the registered name, whatever was sent');
select throws_ok($$insert into service_listings (slug, provider_id) values ('x', auth.uid())$$, '42501', null, 'no direct writes to listings');
select throws_ok($$update service_listings set status = 'published'$$, '42501', null, 'no direct status changes');
select throws_ok($$select set_service_status(pg_temp.ref('listing'), 'published')$$, 'P0001', null, 'a draft cannot skip review');
select lives_ok($$select set_service_status(pg_temp.ref('listing'), 'in_review')$$, 'provider sends it for review');
select throws_ok($$select save_service(pg_temp.ref('listing'), '{"title": "Swapped during review"}')$$, 'P0001', null, 'content is frozen during review');
select pg_temp.as_visitor();
select is((select count(*)::int from service_listings where id = pg_temp.ref('listing')), 0, 'visitors cannot see an unreviewed listing');
select pg_temp.act_as('12');
select throws_ok($$select set_service_status(pg_temp.ref('listing'), 'archived')$$, 'P0002', null, 'someone else cannot touch the listing');
select pg_temp.act_as('10');
select lives_ok($$select pg_temp.approve(pg_temp.ref('listing'))$$, 'moderator approves');
select pg_temp.as_visitor();
select is((select count(*)::int from search_services(p_category => 'physiotherapy', p_sport => 'Football (Soccer)', p_state => 'Karnataka', p_city => 'beng', p_mode => 'online') where id = pg_temp.ref('listing')), 1, 'visitors find it by category, sport, place and mode');
select is((select count(*)::int from search_services(p_verified => true) where id = pg_temp.ref('listing')), 0, 'not listed as verified before a credential is checked');
select ok((select count(*) from service_open_slots(pg_temp.ref('listing'))) > 20, 'open slots come from the weekly hours');
select is((select count(*)::int from search_services(p_q => '%')), 0, 'wildcards in a search are taken literally');
select pg_temp.act_as('08');
select lives_ok($$select save_service(pg_temp.ref('listing'), '{"price_inr": 1600}')$$, 'price can change without review');
select is((select status || price_inr from service_listings where id = pg_temp.ref('listing')), 'published1600', 'and it stays published');

-- Credentials ------------------------------------------------------------
select throws_ok($$select submit_service_credential(null, 'BPT', 'RGUHS', 2012, 10, null, array['00000000-0000-4000-b600-000000000002'::uuid])$$, 'P0001', null, 'evidence must be your own document');
insert into refs select 'credential', submit_service_credential(null, 'Bachelor of Physiotherapy', 'RGUHS', 2012, 10, 'Musculoskeletal', array['00000000-0000-4000-b600-000000000001'::uuid]);
select throws_ok($$update service_credentials set status = 'verified'$$, '42501', null, 'nobody verifies their own credential');
select pg_temp.as_visitor();
select is((select count(*)::int from service_credentials where id = pg_temp.ref('credential')), 0, 'unverified credentials are not public');
select pg_temp.act_as('10');
select lives_ok($$select decide_verification(id, 'verified', null, current_date + 365) from verification_requests where subject_id = pg_temp.ref('credential')::text$$, 'reviewer verifies it');
select pg_temp.as_visitor();
select is((select verified_credentials from search_services(p_verified => true) where id = pg_temp.ref('listing')), array['Bachelor of Physiotherapy'], 'the badge names the credential that was checked');

-- Requests ---------------------------------------------------------------
insert into refs select 'slot' || row_number() over (order by starts_at), null, starts_at from (select starts_at from service_open_slots(pg_temp.ref('listing')) where starts_at > now() + interval '2 days' limit 3) s;
select throws_ok($$select request_service(pg_temp.ref('listing'), 'enquiry', 'Hello there')$$, '42501', null, 'visitors must sign in');
select pg_temp.act_as('08');
select throws_ok($$select request_service(pg_temp.ref('listing'), 'enquiry', 'Hello there')$$, 'P0001', null, 'no requests to yourself');
select pg_temp.act_as('02');
select throws_ok($$select request_service(pg_temp.ref('listing'), 'slot', 'Hamstring strain', now() + interval '3 days 17 minutes')$$, 'P0001', null, 'a slot must be one that is offered');
insert into refs select 'request', request_service(pg_temp.ref('listing'), 'slot', 'Hamstring strain, two weeks old', pg_temp.at('slot1'), 'Football');
select is((select status from service_requests where id = pg_temp.ref('request')), 'new', 'a request starts as new, not booked');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.ref('request')), 0, 'nothing on the calendar before acceptance');
select throws_ok($$select request_service(pg_temp.ref('listing'), 'enquiry', 'Asking again')$$, 'P0001', null, 'one open request per service');
select throws_ok($$select propose_service_terms(pg_temp.ref('request'), pg_temp.at('slot1'), 60, 1, 'Cheap session', 'online', null, 'Any time', 'Any time')$$, 'P0002', null, 'a client cannot set terms');
select throws_ok($$update service_requests set status = 'confirmed'$$, '42501', null, 'no direct confirmation');
select pg_temp.act_as('12');
select is((select count(*)::int from service_requests), 0, 'outsiders see no requests');
select throws_ok($$select message_service_request(pg_temp.ref('request'), 'hi')$$, 'P0002', null, 'outsiders cannot write on a request');
select pg_temp.act_as('10');
select is((select count(*)::int from service_requests), 0, 'staff see nothing while there is no dispute');
select pg_temp.act_as('08');
select lives_ok($$select message_service_request(pg_temp.ref('request'), 'Any swelling?')$$, 'provider asks a question');
select is((select status from service_requests where id = pg_temp.ref('request')), 'clarification', 'and the request waits for the client');
select throws_ok($$select respond_service_terms(pg_temp.ref('request'), 0, true)$$, '42501', null, 'a provider cannot accept for the client');
select pg_temp.act_as('02');
select lives_ok($$select message_service_request(pg_temp.ref('request'), 'No swelling now')$$, 'client answers');
select throws_ok($$select respond_service_terms(pg_temp.ref('request'), 0, true)$$, 'P0001', null, 'nothing to accept before terms exist');
select pg_temp.act_as('08');
select is(propose_service_terms(pg_temp.ref('request'), pg_temp.at('slot1'), 60, 1600, 'Assessment and plan', 'in_person', 'Clinic, Indiranagar', 'Free up to 24 hours before.', 'Full refund if I cancel.'), 1, 'first version of the terms');
select is(propose_service_terms(pg_temp.ref('request'), pg_temp.at('slot1'), 60, 1800, 'Assessment and plan', 'in_person', 'Clinic, Indiranagar', 'Free up to 24 hours before.', 'Full refund if I cancel.'), 2, 'terms change before a decision');
select pg_temp.act_as('02');
select throws_ok($$select respond_service_terms(pg_temp.ref('request'), 1, true)$$, 'P0001', 'The provider has changed these terms. Review the latest version.', 'accepting an old version is refused');
select lives_ok($$select respond_service_terms(pg_temp.ref('request'), 2, true)$$, 'client accepts the latest version');
select is((select status || accepted_version from service_requests where id = pg_temp.ref('request')), 'confirmed2', 'confirmed on exactly version 2');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.ref('request')), 1, 'it is on the client''s calendar');
select is((select count(*)::int from contact_grants where context_id = pg_temp.ref('request') and revoked_at is null), 1, 'client and provider may now message');
select is((select count(*)::int from service_open_slots(pg_temp.ref('listing')) where starts_at = pg_temp.at('slot1')), 0, 'the slot is gone');

-- Double booking ----------------------------------------------------------
select pg_temp.act_as('11');
insert into refs select 'request2', request_service(pg_temp.ref('listing'), 'enquiry', 'Knee pain after matches');
select pg_temp.act_as('08');
select throws_ok($$select propose_service_terms(pg_temp.ref('request2'), pg_temp.at('slot1') + interval '30 minutes', 60, 1500, 'Assessment', 'online', null, 'Free cancel', 'Full refund')$$, 'P0001', 'You already have a confirmed session at that time', 'overlapping terms are refused');
select set_config('role', 'postgres', true);
select throws_ok($$update service_requests set status = 'confirmed', starts_at = pg_temp.at('slot1') + interval '30 minutes', ends_at = pg_temp.at('slot1') + interval '90 minutes', accepted_version = 1 where id = pg_temp.ref('request2')$$, '23P01', null, 'the database itself refuses a double booking');

-- Reschedule keeps the booking until the new terms are accepted ------------
select pg_temp.act_as('08');
select is(propose_service_terms(pg_temp.ref('request'), pg_temp.at('slot2'), 60, 1800, 'Assessment and plan', 'online', null, 'Free up to 24 hours before.', 'Full refund if I cancel.'), 3, 'provider offers a new time');
select is((select status || accepted_version from service_requests where id = pg_temp.ref('request')), 'confirmed2', 'the old booking still stands');
select pg_temp.act_as('02');
select lives_ok($$select respond_service_terms(pg_temp.ref('request'), 3, false, 'Cannot make it')$$, 'client keeps the old time');
select is((select starts_at from service_requests where id = pg_temp.ref('request')), pg_temp.at('slot1'), 'still at the agreed time');

-- Delivery, dispute, feedback ----------------------------------------------
select throws_ok($$select submit_service_feedback(pg_temp.ref('request'), 5)$$, 'P0001', null, 'no feedback before completion');
select pg_temp.act_as('08');
select throws_ok($$select advance_service_request(pg_temp.ref('request'), 'start')$$, 'P0001', null, 'cannot start days early');
select throws_ok($$select advance_service_request(pg_temp.ref('request'), 'complete')$$, 'P0001', null, 'cannot skip to complete');
select set_config('role', 'postgres', true);
update service_requests set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 hour' where id = pg_temp.ref('request');
select pg_temp.act_as('02');
select throws_ok($$select advance_service_request(pg_temp.ref('request'), 'close', 'Changed my mind')$$, 'P0001', null, 'cannot cancel after it began');
select throws_ok($$select advance_service_request(pg_temp.ref('request'), 'start')$$, '42501', null, 'a client cannot start the session');
select pg_temp.act_as('08');
select lives_ok($$select advance_service_request(pg_temp.ref('request'), 'start')$$, 'provider starts');
select lives_ok($$select advance_service_request(pg_temp.ref('request'), 'complete')$$, 'provider completes');
select throws_ok($$select submit_service_feedback(pg_temp.ref('request'), 5, 'I am great')$$, '42501', null, 'a provider cannot review themselves');
select pg_temp.act_as('02');
select lives_ok($$select advance_service_request(pg_temp.ref('request'), 'dispute', 'Session was cut short')$$, 'client raises a problem');
select throws_ok($$select resolve_service_dispute(pg_temp.ref('request'), 'closed', 'I win')$$, '42501', null, 'a client cannot decide the dispute');
select pg_temp.act_as('10');
select is((select count(*)::int from service_requests where id = pg_temp.ref('request')), 1, 'staff can read a disputed request');
select is((select count(*)::int from content_reports where entity_id = pg_temp.ref('listing')::text), 1, 'and it is in the reports queue');
select lives_ok($$select resolve_service_dispute(pg_temp.ref('request'), 'completed', 'Provider offered the remaining time')$$, 'staff decide');
select pg_temp.act_as('02');
insert into refs select 'feedback', submit_service_feedback(pg_temp.ref('request'), 4, 'Clear plan');
select throws_ok($$select submit_service_feedback(pg_temp.ref('request'), 1)$$, 'P0001', null, 'one piece of feedback per request');
select throws_ok($$select author_id from service_feedback$$, '42501', null, 'feedback never exposes who wrote it');
select pg_temp.as_visitor();
select is((select rating from search_services() where id = pg_temp.ref('listing')), null, 'unmoderated feedback does not count');
select pg_temp.act_as('10');
select lives_ok($$select pg_temp.approve(pg_temp.ref('feedback'))$$, 'moderator publishes the feedback');
select pg_temp.as_visitor();
select is((select rating from search_services() where id = pg_temp.ref('listing')), 4.0, 'the average uses published feedback');

-- Minors --------------------------------------------------------------------
select pg_temp.act_as('03');
select throws_ok($$select request_service(pg_temp.ref('listing'), 'enquiry', 'Ankle hurts')$$, '42501', null, 'a junior needs consent for services');
select pg_temp.act_as('12');
select throws_ok($$select request_service(pg_temp.ref('listing'), 'enquiry', 'For a child', null, null, pg_temp.id('03'))$$, '42501', null, 'a stranger cannot act for a child');
select set_config('role', 'postgres', true);
delete from guardian_consents where child_user_id = pg_temp.id('03');
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values ('00000000-0000-4000-a000-000000000001', pg_temp.id('03'), 'services', 'test');
select pg_temp.act_as('03');
insert into refs select 'junior', request_service(pg_temp.ref('listing'), 'enquiry', 'Ankle hurts after training');
select pg_temp.act_as('04');
select is((select count(*)::int from service_requests where id = pg_temp.ref('junior')), 1, 'the guardian sees the request');
select ok((select count(*) from notifications where href like '%' || pg_temp.ref('junior')) > 0, 'and is told about it');
select pg_temp.act_as('08');
select is((select display_name from get_member_cards(array[pg_temp.id('03')])), 'Junior member', 'the provider does not get the child''s name');
select is(propose_service_terms(pg_temp.ref('junior'), pg_temp.at('slot3'), 60, 1000, 'Ankle assessment', 'in_person', 'Clinic', 'Free cancel', 'Full refund'), 1, 'terms for a junior');
select pg_temp.act_as('03');
select throws_ok($$select respond_service_terms(pg_temp.ref('junior'), 1, true)$$, '42501', 'A parent or guardian needs to accept these terms', 'a junior cannot accept terms');
select pg_temp.act_as('04');
select lives_ok($$select respond_service_terms(pg_temp.ref('junior'), 1, true)$$, 'the guardian accepts');
select is((select contact_user_id from service_requests where id = pg_temp.ref('junior')), pg_temp.id('04'), 'the provider''s contact is the guardian');
select set_config('role', 'postgres', true);
select is((select count(*)::int from contact_grants where context_id = pg_temp.ref('junior') and pg_temp.id('03') in (user_low, user_high)), 0, 'no direct line between provider and child');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.ref('junior')), 3, 'provider, child and guardian have it on their calendars');
select pg_temp.act_as('03');
select throws_ok($$select advance_service_request(pg_temp.ref('junior'), 'close', 'no')$$, '42501', null, 'a junior cannot cancel a confirmed session');
select pg_temp.act_as('04');
select lives_ok($$select advance_service_request(pg_temp.ref('junior'), 'close', 'Doctor advised rest')$$, 'the guardian can');
select set_config('role', 'postgres', true);
select is((select count(*)::int from calendar_entries where source_id = pg_temp.ref('junior')), 0, 'cancelling clears every calendar');

-- Support programmes ----------------------------------------------------------
create function pg_temp.programme(p_title text, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('title', p_title, 'description', 'Help with travel and equipment for young footballers.', 'need_categories', array['travel', 'equipment'],
    'sports', array['Football (Soccer)'], 'states', array['Karnataka'], 'min_age', 10, 'max_age', 25, 'budget_inr', 30000, 'per_person_cap_inr', 20000,
    'terms', 'Spend the money on the approved need and share receipts.', 'deadline', current_date + 30) || p_extra;
$$;
select pg_temp.act_as('12');
select throws_ok($$select save_support_programme(null, '00000000-0000-4000-9000-000000000002', pg_temp.programme('Unverified support'))$$, '42501', null, 'an unverified organisation cannot offer support');
select throws_ok($$select save_support_programme(null, '00000000-0000-4000-9000-000000000003', pg_temp.programme('Not my organisation'))$$, '42501', null, 'nor can another organisation''s owner');
select pg_temp.act_as('06');
select throws_ok($$select save_support_programme(null, '00000000-0000-4000-9000-000000000001', pg_temp.programme('A coach''s programme'))$$, '42501', null, 'a coach role is not enough');
select pg_temp.act_as('09');
insert into refs select 'programme', save_support_programme(null, '00000000-0000-4000-9000-000000000003', pg_temp.programme('Travel and kit fund'));
select throws_ok($$select set_support_programme_status(pg_temp.ref('programme'), 'published')$$, 'P0001', null, 'a programme cannot skip review');
select lives_ok($$select set_support_programme_status(pg_temp.ref('programme'), 'in_review')$$, 'sent for review');
select pg_temp.act_as('02');
select is((select count(*)::int from support_programmes where id = pg_temp.ref('programme')), 0, 'members cannot see it yet');
select throws_ok($$select apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Bus fare', null, 5000, true, true)$$, 'P0002', null, 'or apply to it');
select pg_temp.act_as('10');
select lives_ok($$select pg_temp.approve(pg_temp.ref('programme'))$$, 'moderator approves the programme');
select pg_temp.act_as('02');
select ok((select is_match from support_matches() where programme_id = pg_temp.ref('programme')), 'a footballer from Karnataka matches');
select is((select jsonb_path_query_array(reasons, '$[*].criterion') from support_matches() where programme_id = pg_temp.ref('programme')), '["sport", "state", "age", "need"]'::jsonb, 'with each published criterion listed');
select throws_ok($$select apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Bus fare', null, 5000, true, false)$$, 'P0001', null, 'sharing must be agreed to');
select throws_ok($$select apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Bus fare', null, 25000, true, true)$$, 'P0001', null, 'the per-person limit applies');
select throws_ok($$select apply_for_support(pg_temp.ref('programme'), null, 'medical', 'Scan', null, 5000, true, true)$$, 'P0001', null, 'the need must be one the programme covers');
insert into refs select 'app', apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Travel to state trials', null, 18000, true, true);
select throws_ok($$select apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Again', null, 5000, true, true)$$, 'P0001', null, 'one active application each');
select throws_ok($$select commit_support(pg_temp.ref('app'), 18000)$$, 'P0002', null, 'an applicant cannot commit money to themself');
select throws_ok($$update support_applications set status = 'committed'$$, '42501', null, 'no direct writes');
select pg_temp.act_as('11');
select is((select count(*)::int from support_applications), 0, 'applicants cannot see each other');
insert into refs select 'app2', apply_for_support(pg_temp.ref('programme'), null, 'equipment', 'Boots and shin guards', null, 15000, true, true);
select pg_temp.act_as('05');
select is((select count(*)::int from support_applications), 0, 'another organisation cannot see applications');
select pg_temp.act_as('09');
select lives_ok($$select commit_support(pg_temp.ref('app'), 18000, 'Good luck')$$, 'sponsor commits');
select throws_ok($$select commit_support(pg_temp.ref('app2'), 15000)$$, 'P0001', 'Only ₹12000 of the budget is left', 'the budget cannot be overspent');
select throws_ok($$select save_support_programme(pg_temp.ref('programme'), null, '{"budget_inr": 17000, "per_person_cap_inr": 17000}')$$, 'P0001', null, 'or cut below what is committed');
select throws_ok($$select record_support(pg_temp.ref('app'), 'received', 18000, (now() at time zone 'Asia/Kolkata')::date, null)$$, '42501', null, 'a sponsor cannot confirm receipt');
select lives_ok($$select record_support(pg_temp.ref('app'), 'note', null, (now() at time zone 'Asia/Kolkata')::date, 'Transfer sent', array['00000000-0000-4000-b600-000000000003'::uuid])$$, 'the sponsor shares proof of transfer');
select pg_temp.act_as('02');
select ok(private.can_read_document(pg_temp.id('09') || '/transfer.pdf'), 'which the applicant can open');
select throws_ok($$select record_support(pg_temp.ref('app'), 'utilised', 100, (now() at time zone 'Asia/Kolkata')::date, 'Bus', '{}')$$, 'P0001', null, 'nothing to spend before it is received');
select throws_ok($$select record_support(pg_temp.ref('app'), 'received', 19000, (now() at time zone 'Asia/Kolkata')::date, null)$$, 'P0001', null, 'cannot receive more than committed');
select lives_ok($$select record_support(pg_temp.ref('app'), 'received', 18000, (now() at time zone 'Asia/Kolkata')::date, null)$$, 'applicant confirms receipt');
select throws_ok($$select update_support_application(pg_temp.ref('app'), 'withdrawn')$$, 'P0001', null, 'too late to withdraw');
select lives_ok($$select record_support(pg_temp.ref('app'), 'allocated', 18000, (now() at time zone 'Asia/Kolkata')::date, 'Train and hotel')$$, 'sets it aside');
select throws_ok($$select record_support(pg_temp.ref('app'), 'utilised', 18000, (now() at time zone 'Asia/Kolkata')::date, 'Train and hotel', '{}')$$, 'P0001', null, 'spending needs evidence');
select throws_ok($$select record_support(pg_temp.ref('app'), 'utilised', 18000, (now() at time zone 'Asia/Kolkata')::date, 'Train', array['00000000-0000-4000-b600-000000000001'::uuid])$$, '42501', null, 'and not someone else''s');
select lives_ok($$select record_support(pg_temp.ref('app'), 'utilised', 18000, (now() at time zone 'Asia/Kolkata')::date, 'Train and hotel', array['00000000-0000-4000-b600-000000000002'::uuid])$$, 'records the spending');
select is((select status from support_applications where id = pg_temp.ref('app')), 'utilised', 'fully accounted for');
select pg_temp.act_as('09');
select ok(private.can_read_document(pg_temp.id('02') || '/receipt.pdf'), 'the sponsor can open the receipt');
select is((select count(*)::int from support_records where application_id = pg_temp.ref('app')), 6, 'both sides read the same trail');
select is(support_impact(pg_temp.ref('programme')) ? 'committed_inr', false, 'amounts are withheld while fewer than five people are supported');
select is(support_impact(pg_temp.ref('programme')) -> 'suppressed', 'true'::jsonb, 'and the report says so');
select lives_ok($$select commit_support(pg_temp.ref('app2'), 12000)$$, 'commits what is left');
select lives_ok($$select release_support(pg_temp.ref('app2'), 'Funding fell through')$$, 'and can release it');
select is((select status || committed_inr from support_applications where id = pg_temp.ref('app2')), 'cancelled0', 'which returns the money to the budget');
select pg_temp.act_as('02');
select throws_ok($$select support_impact(pg_temp.ref('programme'))$$, 'P0002', null, 'impact is for the organisation');

select pg_temp.act_as('03');
select throws_ok($$select apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Bus fare', null, 5000, true, true)$$, '42501', null, 'a junior needs consent for applications');
select set_config('role', 'postgres', true);
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values ('00000000-0000-4000-a000-000000000001', pg_temp.id('03'), 'applications', 'test');
select pg_temp.act_as('04');
insert into refs select 'appchild', apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Bus fare', null, 5000, true, true, pg_temp.id('03'));
select pg_temp.act_as('09');
select lives_ok($$select commit_support(pg_temp.ref('appchild'), 5000)$$, 'sponsor supports a junior');
select set_config('role', 'postgres', true);
select is((select array[user_low, user_high] from contact_grants where context_id = pg_temp.ref('appchild')), array[pg_temp.id('04'), pg_temp.id('09')], 'and may only contact the guardian');
select is(private.suppress_small_groups('{"a": 9, "b": 5, "c": 1}'), '{"groups": [{"group": "a", "people": 9}], "other": 6}'::jsonb, 'small groups are merged until subtraction is safe');

-- Remaining decisions ----------------------------------------------------
select pg_temp.act_as('08');
select lives_ok($$select set_service_status(pg_temp.ref('listing'), 'paused')$$, 'provider pauses a listing');
select pg_temp.as_visitor();
select is((select count(*)::int from search_services() where id = pg_temp.ref('listing')), 0, 'a paused listing leaves search');
select pg_temp.act_as('02');
select throws_ok($$select request_service(pg_temp.ref('listing'), 'enquiry', 'Are you free?')$$, 'P0002', null, 'and takes no requests');
select pg_temp.act_as('08');
select lives_ok($$select set_service_status(pg_temp.ref('listing'), 'published')$$, 'the provider can resume it');
insert into refs select 'refused', save_service(null, pg_temp.listing('Cure any injury in a day'));
select set_service_status(pg_temp.ref('refused'), 'in_review');
select pg_temp.act_as('10');
select decide_review(id, 'rejected', 'Remove the promise of a cure') from review_queue where entity_id = pg_temp.ref('refused');
select pg_temp.act_as('08');
select is((select status || '/' || review_note from service_listings where id = pg_temp.ref('refused')), 'rejected/Remove the promise of a cure', 'the provider sees why a listing was rejected');
select pg_temp.act_as('12');
insert into refs select 'appdeclined', apply_for_support(pg_temp.ref('programme'), null, 'travel', 'Bus fare', null, 5000, true, true);
select pg_temp.act_as('09');
select lives_ok($$select update_support_application(pg_temp.ref('appdeclined'), 'declined', 'Outside our area')$$, 'sponsor declines with a reason');
select throws_ok($$select commit_support(pg_temp.ref('appdeclined'), 1000)$$, 'P0001', null, 'and cannot commit to it afterwards');

select * from finish();
rollback;
