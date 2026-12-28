-- Run with `npm run test:db`. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.u(p_suffix text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000000000' || p_suffix)::uuid $$;
create function pg_temp.org(n int) returns uuid language sql immutable as $$ select ('00000000-0000-4000-9000-00000000000' || n)::uuid $$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create function pg_temp.id(p text) returns uuid language sql as $$ select v from ids where k = p $$;

-- Start from a known state even on a database that has been used.
delete from talent_discovery_settings;
delete from talent_pipeline_entries;
delete from talent_searches;
delete from talent_access_applications;
delete from guardian_consents where child_user_id = pg_temp.u('03');
delete from platform_roles where user_id = pg_temp.u('11');
insert into athlete_achievements (athlete_profile_id, title, verification_status)
select id, 'State final', 'verified' from athlete_profiles where user_id = pg_temp.u('02');

-- Access applications ------------------------------------------------------
select pg_temp.act_as('11');
select throws_ok($$select submit_talent_access('scout', array['Football (Soccer)'], null, 'A licence from a body', 'Ten years of scouting work', '{}')$$, 'P0001', null, 'credentials need documents');
insert into member_documents (user_id, title, category, path, mime_type, size_bytes) values (auth.uid(), 'Licence', 'certificate', auth.uid() || '/talent-test.pdf', 'application/pdf', 10);
select throws_ok($$select submit_talent_access('scout', array['Football (Soccer)'], null, 'A licence from a body', 'Ten years of scouting work', array['00000000-0000-4000-8000-000000000002/x.pdf'])$$, '42501', null, 'evidence must be your own');
insert into ids select 'app', submit_talent_access('scout', array['Football (Soccer)'], null, 'A licence from a national body', 'Ten years of scouting work', array[auth.uid() || '/talent-test.pdf']);
select throws_ok($$select submit_talent_access('scout', array['Football (Soccer)'], null, 'A licence from a national body', 'Ten years of scouting work', array[auth.uid() || '/talent-test.pdf'])$$, 'P0001', null, 'one open application per role');
select throws_ok($$select * from search_talent('trial_selection')$$, '42501', null, 'an applicant cannot search yet');
select pg_temp.act_as('10');
select decide_verification((select id from verification_requests where subject_id = pg_temp.id('app')::text), 'verified');
select pg_temp.act_as('11');
select ok((select expires_at > now() + interval '360 days' from platform_roles where role = 'scout'), 'approval grants a dated role');
select lives_ok($$select * from search_talent('trial_selection')$$, 'an approved scout can search');
select pg_temp.act_as('10');
select decide_verification((select id from verification_requests where subject_id = pg_temp.id('app')::text), 'revoked', 'Licence withdrawn');
select pg_temp.act_as('11');
select is((select count(*)::int from platform_roles where role = 'scout'), 0, 'revocation removes the role');

-- Opting in ---------------------------------------------------------------
select pg_temp.act_as('07');
select is((select count(*)::int from search_talent('trial_selection')), 0, 'nobody is searchable by default');
select throws_ok($$select * from search_talent(null)$$, 'P0001', null, 'a purpose is required');
select throws_ok($$select get_talent_profile(pg_temp.u('02'), 'trial_selection')$$, '42501', null, 'a closed profile cannot be opened');
select pg_temp.act_as('02');
select throws_ok($$select save_talent_discovery(null, true, '{trials}', null, 'Call 98450 12345', true, false, false)$$, 'P0001', null, 'contact details are kept out of notes');
select save_talent_discovery(null, true, '{trials}', null, 'Weekends suit me best', true, false, false);
select throws_ok($$select save_talent_discovery(pg_temp.u('11'), true, '{}', null, null, true, true, true)$$, '42501', null, 'nobody else can open your profile');
select throws_ok($$insert into talent_discovery_settings (user_id, is_discoverable) values (auth.uid(), true)$$, '42501', null, 'settings change only through the checked function');
select pg_temp.act_as('03');
select throws_like($$select save_talent_discovery(null, true, '{trials}', null, null, true, false, false)$$, '%guardian%', 'a junior needs guardian consent');
reset role;
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values ('00000000-0000-4000-a000-000000000001', pg_temp.u('03'), 'scout_discovery', 'test');
select pg_temp.act_as('03');
select lives_ok($$select save_talent_discovery(null, true, '{trials}', null, null, true, false, false)$$, 'with consent a junior can opt in');
select throws_like($$select save_talent_discovery(null, true, '{trials}', null, null, true, false, true)$$, '%video%', 'videos need media consent');
select throws_ok($$insert into talent_videos (user_id, title, url, sport) values (auth.uid(), 'Clip', 'https://youtu.be/abcdefghijk', 'Football')$$, '42501', null, 'a junior cannot add video without media consent');

-- Search ------------------------------------------------------------------
select pg_temp.act_as('07');
select is((select count(*)::int from search_talent('trial_selection')), 2, 'a verified scout sees both athletes');
select is((select city from search_talent('trial_selection', p_age_band => '14_17')), null, 'a junior''s city is withheld');
select is((select athlete_user_id from search_talent('trial_selection', p_verified_only => true)), pg_temp.u('02'), 'verified evidence filter');
select is((select count(*)::int from search_talent('trial_selection', p_sports => array['Cricket'])), 0, 'sport filter');
select ok((select count(*) from talent_searches where searcher_id = auth.uid() and purpose = 'trial_selection') >= 3, 'searches are logged with their purpose');
select pg_temp.act_as('05');
select is((select count(*)::int from search_talent('trial_selection', pg_temp.org(1))), 1, 'an organisation manager without scout access never sees juniors');
select throws_ok($$select * from search_talent('trial_selection')$$, '42501', null, 'and cannot search individually');
select throws_ok($$select add_to_talent_pipeline(pg_temp.u('03'), 'trial_selection', pg_temp.org(1))$$, '42501', null, 'nor add a junior');
select pg_temp.act_as('12');
select throws_ok($$select * from search_talent('trial_selection', pg_temp.org(2))$$, '42501', null, 'an unverified organisation cannot search');
select throws_ok($$select * from search_talent('trial_selection', pg_temp.org(1))$$, '42501', null, 'nor can an outsider act for another');

-- Profile and view log ----------------------------------------------------
select pg_temp.act_as('07');
insert into ids select 'x', null where get_talent_profile(pg_temp.u('02'), 'trial_selection') is not null;
select ok(exists (select 1 from jsonb_array_elements(get_talent_profile(pg_temp.u('02'), 'trial_selection') -> 'results') r where (r ->> 'verified')::boolean), 'results say whether they are verified');
select is((get_talent_profile(pg_temp.u('02'), 'trial_selection') ?| array['mobile_number', 'email', 'date_of_birth', 'school_college', 'score']), false, 'no contact details, birth date or score');
select is((get_talent_profile(pg_temp.u('03'), 'trial_selection') ->> 'city'), null, 'a junior profile has no city');
select pg_temp.act_as('02');
select is((select count(*)::int from talent_profile_views where viewer_id = pg_temp.u('07') and created_at = now()), 1, 'the athlete sees who looked, once per purpose');
select pg_temp.act_as('04');
select ok((select count(*) from talent_profile_views where athlete_user_id = pg_temp.u('03')) >= 1, 'a guardian sees who viewed their child');
select pg_temp.act_as('12');
select is((select count(*)::int from talent_profile_views), 0, 'outsiders see no view log');

-- Pipeline ----------------------------------------------------------------
select pg_temp.act_as('05');
insert into ids select 'entry', add_to_talent_pipeline(pg_temp.u('02'), 'team_recruitment', pg_temp.org(1), 'Seen at the state final');
select throws_ok($$select add_to_talent_pipeline(pg_temp.u('02'), 'team_recruitment', pg_temp.org(1))$$, 'P0001', null, 'no duplicate open entry');
select throws_ok($$select move_talent_entry(pg_temp.id('entry'), 'assessed')$$, 'P0001', null, 'assessed needs an assessment');
select throws_ok($$select move_talent_entry(pg_temp.id('entry'), 'invited')$$, 'P0001', null, 'invited needs an invitation');
select throws_ok($$select move_talent_entry(pg_temp.id('entry'), 'outcome', 'selected')$$, 'P0001', null, 'selection needs an accepted invitation');
select throws_ok($$select invite_talent(pg_temp.id('entry'), 'Come and train with us', current_date + 5)$$, 'P0001', null, 'invite only from the shortlist');
select lives_ok($$select move_talent_entry(pg_temp.id('entry'), 'reviewed', null, 'Good evidence')$$, 'review');
select throws_ok($$update talent_pipeline_entries set stage = 'shortlisted'$$, '42501', null, 'no direct stage writes');
select pg_temp.act_as('06');
select is((select count(*)::int from talent_pipeline_entries), 1, 'a coach can see the pipeline');
select throws_ok($$select move_talent_entry(pg_temp.id('entry'), 'shortlisted')$$, '42501', null, 'but not move athletes');
select pg_temp.act_as('09');
select is((select count(*)::int from talent_pipeline_entries), 0, 'another organisation sees nothing');
select throws_ok($$select add_talent_note(pg_temp.id('entry'), 'Hello')$$, 'P0002', null, 'and cannot write to it');
select pg_temp.act_as('02');
select is((select count(*)::int from talent_pipeline_events), 0, 'internal notes stay with the team');

-- Rubrics and assessments --------------------------------------------------
select pg_temp.act_as('05');
create temp table crit as select '[{"name":"First touch","levels":[{"label":"Emerging","description":"Needs time to settle the ball"},{"label":"Consistent","description":"Settles the ball under pressure"}]}]'::jsonb as c;
insert into ids select 'rubric', save_talent_rubric(null, pg_temp.org(1), 'Football technique', 'Football (Soccer)', null, (select c from crit));
select throws_ok($$select save_talent_rubric(null, pg_temp.org(1), 'Football technique', 'Football (Soccer)', null, '[{"name":"Touch","levels":[{"label":"One","description":"Only one level"}]}]')$$, 'P0001', null, 'levels must be described');
insert into ids select 'cricket', save_talent_rubric(null, pg_temp.org(1), 'Cricket batting', 'Cricket', null, (select c from crit));
select throws_ok($$select assign_talent_assessment(pg_temp.id('entry'), pg_temp.id('cricket'), pg_temp.u('06'))$$, 'P0001', null, 'a rubric must match the sport');
select throws_ok($$select assign_talent_assessment(pg_temp.id('entry'), pg_temp.id('rubric'), pg_temp.u('08'))$$, 'P0001', null, 'assessors must be approved');
insert into ids select 'assess', assign_talent_assessment(pg_temp.id('entry'), pg_temp.id('rubric'), pg_temp.u('06'), null, current_date + 3);
select save_talent_rubric(pg_temp.id('rubric'), null, 'Football technique', 'Football (Soccer)', null, jsonb_set((select criteria from talent_rubric_versions where rubric_id = pg_temp.id('rubric')), '{0,name}', '"Ball control"'));
select is((select count(*)::int from talent_rubric_versions where rubric_id = pg_temp.id('rubric')), 2, 'editing a used rubric makes a new version');
select is((select criteria #>> '{0,name}' from talent_rubric_versions where rubric_id = pg_temp.id('rubric') and version = 1), 'First touch', 'and leaves the old one alone');

create function pg_temp.submit(p_id uuid, p_limits text default 'One session only, wet pitch') returns void language sql as $$
  select save_talent_assessment(p_id, true, current_date, 'Club trial', 'Wet grass pitch',
    (select jsonb_build_object(v.criteria #>> '{0,key}', '{"level":2,"note":"Clean"}'::jsonb) from talent_assessments a join talent_rubric_versions v on v.id = a.rubric_version_id where a.id = p_id),
    'Controlled the ball well in tight spaces.', 'Match footage and notes', p_limits, 'Invite to a second session'); $$;
select throws_ok($$select pg_temp.submit(pg_temp.id('assess'))$$, 'P0002', null, 'only the assessor can submit');
select pg_temp.act_as('06');
select throws_ok($$select pg_temp.submit(pg_temp.id('assess'))$$, 'P0001', null, 'a conflict declaration comes first');
select declare_talent_conflict(pg_temp.id('assess'), true, 'I coach her younger brother');
select throws_like($$select pg_temp.submit(pg_temp.id('assess'))$$, '%manager%', 'a declared conflict blocks submission');
select throws_ok($$select resolve_talent_conflict(pg_temp.id('assess'), true, 'All fine here')$$, '42501', null, 'assessors cannot clear their own conflict');
select pg_temp.act_as('05');
select resolve_talent_conflict(pg_temp.id('assess'), true, 'Disclosed and second assessor planned');
select pg_temp.act_as('02');
select is((select count(*)::int from talent_assessments), 0, 'an athlete does not see an unfinished assessment');
select pg_temp.act_as('06');
select throws_like($$select pg_temp.submit(pg_temp.id('assess'), '')$$, '%limitations%', 'limitations are mandatory');
select lives_ok($$select pg_temp.submit(pg_temp.id('assess'))$$, 'submitted after acknowledgement');
select throws_ok($$select pg_temp.submit(pg_temp.id('assess'))$$, 'P0001', null, 'and cannot be submitted again');
select is((select stage from talent_pipeline_entries where id = pg_temp.id('entry')), 'assessed', 'the entry moves to assessed');
reset role;
select throws_ok($$update talent_assessments set observations = 'Rewritten' where id = pg_temp.id('assess')$$, 'P0001', null, 'submitted assessments are immutable even to the server');
select throws_ok($$update talent_rubric_versions set criteria = '[]' where rubric_id = pg_temp.id('rubric') and version = 1$$, 'P0001', null, 'a used rubric version is frozen');

-- Correction --------------------------------------------------------------
select pg_temp.act_as('12');
select throws_ok($$select request_talent_correction(pg_temp.id('assess'), 'This is not about me')$$, 'P0002', null, 'outsiders cannot contest');
select pg_temp.act_as('02');
insert into ids select 'corr', request_talent_correction(pg_temp.id('assess'), 'The pitch was artificial, not grass');
select pg_temp.act_as('06');
select throws_ok($$select resolve_talent_correction(pg_temp.id('corr'), false, 'No change needed')$$, '42501', null, 'the assessor cannot decide a challenge');
select pg_temp.act_as('05');
select resolve_talent_correction(pg_temp.id('corr'), true, 'Thank you, we will correct it');
insert into ids select 'amend', id from talent_assessments where amends_id = pg_temp.id('assess');
select pg_temp.act_as('06');
select declare_talent_conflict(pg_temp.id('amend'), false);
select lives_ok($$select pg_temp.submit(pg_temp.id('amend'))$$, 'the correction is a new linked assessment');
select pg_temp.act_as('07');
select is(jsonb_array_length(get_talent_profile(pg_temp.u('02'), 'trial_selection') -> 'assessments'), 0, 'assessments stay hidden from other scouts by default');
select pg_temp.act_as('05');
select is(get_talent_profile(pg_temp.u('02'), 'team_recruitment', pg_temp.org(1)) #>> '{assessments,0,id}', pg_temp.id('amend')::text, 'the team sees only the corrected version');

-- Invitation, adult --------------------------------------------------------
select move_talent_entry(pg_temp.id('entry'), 'shortlisted');
select throws_ok($$select create_talent_plan(pg_temp.id('entry'), 'Preseason', null, null)$$, 'P0001', null, 'no plan before the athlete agrees to contact');
insert into ids select 'inv', invite_talent(pg_temp.id('entry'), 'Please join our open trial', current_date + 5, now() + interval '7 days', 'Lakeside ground');
select throws_ok($$select respond_talent_invitation(pg_temp.id('inv'), true)$$, 'P0002', null, 'the sender cannot accept');
select pg_temp.act_as('02');
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('inv')), 0, 'no contact before acceptance');
select is(respond_talent_invitation(pg_temp.id('inv'), true), 'accepted', 'an adult accepts alone');
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('inv')), 1, 'acceptance opens messaging');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('inv')), 1, 'and puts the trial in the calendar');
select throws_ok($$select respond_talent_invitation(pg_temp.id('inv'), false)$$, 'P0001', null, 'an answer is final');

-- Plan --------------------------------------------------------------------
select pg_temp.act_as('06');
insert into ids select 'plan', create_talent_plan(pg_temp.id('entry'), 'Preseason build', 'Twelve weeks', current_date + 30, '[{"title":"Run 5 km under 22 minutes"}]');
select throws_ok($$select set_talent_plan_status(pg_temp.id('plan'), 'active')$$, '42501', null, 'a coach cannot agree for the athlete');
select pg_temp.act_as('02');
select set_talent_plan_status(pg_temp.id('plan'), 'active');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('plan')), 1, 'the review date is in the calendar');
insert into ids select 'mile', add_talent_milestone(pg_temp.id('plan'), 'Practise weaker foot', null, null);
select is((select status from talent_plan_milestones where id = pg_temp.id('mile')), 'suggested', 'an athlete suggests');
select throws_ok($$select set_talent_milestone_status(pg_temp.id('mile'), 'planned')$$, 'P0001', null, 'and the coach decides');
select pg_temp.act_as('06');
select lives_ok($$select set_talent_milestone_status(pg_temp.id('mile'), 'planned')$$, 'coach approves the suggestion');
select lives_ok($$select review_talent_plan(pg_temp.id('plan'), 'Good progress', current_date + 60)$$, 'coach reviews');
select pg_temp.act_as('07');
select is((select count(*)::int from talent_development_plans), 0, 'plans are private to their participants');
select pg_temp.act_as('05');
select lives_ok($$select move_talent_entry(pg_temp.id('entry'), 'outcome', 'selected')$$, 'an accepted athlete can be selected');
select throws_ok($$select move_talent_entry(pg_temp.id('entry'), 'reviewed')$$, 'P0001', null, 'an outcome is final');

-- Video -------------------------------------------------------------------
select pg_temp.act_as('02');
select throws_ok($$insert into talent_videos (user_id, title, url, sport) values (auth.uid(), 'Clip', 'https://evil.example/youtube.com/x', 'Football')$$, '23514', null, 'only allowed hosts');
insert into talent_videos (user_id, title, url, sport) values (auth.uid(), 'Final highlights', 'https://youtu.be/abcdefghijk', 'Football');
insert into ids select 'video', id from talent_videos where title = 'Final highlights';
select pg_temp.act_as('06');
select is((select count(*)::int from talent_videos where id = pg_temp.id('video')), 0, 'videos are private by default');
select throws_ok($$insert into talent_video_observations (video_id, author_id, at_seconds, note) values (pg_temp.id('video'), auth.uid(), 12, 'Good turn')$$, '42501', null, 'no notes on a hidden video');
select pg_temp.act_as('02');
update talent_videos set visibility = 'selected' where id = pg_temp.id('video');
insert into talent_video_shares (video_id, grantee_org_id) values (pg_temp.id('video'), pg_temp.org(1));
select pg_temp.act_as('06');
select lives_ok($$insert into talent_video_observations (video_id, author_id, at_seconds, note) values (pg_temp.id('video'), auth.uid(), 12, 'Good turn')$$, 'a shared team can annotate');
select pg_temp.act_as('07');
select is((select count(*)::int from talent_videos where id = pg_temp.id('video')), 0, 'sharing is limited to the chosen team');
select pg_temp.act_as('02');
select is((select note from talent_video_observations where video_id = pg_temp.id('video')), 'Good turn', 'the athlete reads every observation');

-- Junior invitation needs both yeses; withdrawal stops everything ----------
select pg_temp.act_as('07');
insert into ids select 'jentry', add_to_talent_pipeline(pg_temp.u('03'), 'trial_selection');
select move_talent_entry(pg_temp.id('jentry'), 'shortlisted');
insert into ids select 'jinv', invite_talent(pg_temp.id('jentry'), 'Please join our junior trial', current_date + 5, now() + interval '7 days', 'City ground');
select pg_temp.act_as('03');
select is(respond_talent_invitation(pg_temp.id('jinv'), true), 'pending', 'a junior yes alone is not enough');
select pg_temp.act_as('12');
select throws_ok($$select respond_talent_invitation(pg_temp.id('jinv'), true)$$, 'P0002', null, 'a stranger cannot approve');
select pg_temp.act_as('04');
select is(respond_talent_invitation(pg_temp.id('jinv'), true), 'accepted', 'the guardian completes it');
reset role;
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('jinv') and pg_temp.u('04') in (user_low, user_high)), 1, 'the scout talks to the guardian');
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('jinv') and pg_temp.u('03') in (user_low, user_high)), 0, 'not to a junior without messaging consent');
update guardian_consents set status = 'withdrawn', withdrawn_at = now() where child_user_id = pg_temp.u('03') and purpose = 'scout_discovery';
select is((select stage || '/' || outcome from talent_pipeline_entries where id = pg_temp.id('jentry')), 'outcome/withdrawn', 'withdrawal closes the pipeline entry');
select is((select count(*)::int from contact_grants where context_id = pg_temp.id('jinv') and revoked_at is null), 0, 'and contact');
select is((select is_discoverable from talent_discovery_settings where user_id = pg_temp.u('03')), false, 'and discovery');
select pg_temp.act_as('07');
select throws_ok($$select get_talent_profile(pg_temp.u('03'), 'trial_selection')$$, '42501', null, 'the profile is closed at once');

select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from search_talent('trial_selection')$$, '42501', null, 'visitors cannot search');
select throws_ok($$select * from talent_videos$$, '42501', null, 'visitors cannot read videos');

select * from finish();
rollback;
