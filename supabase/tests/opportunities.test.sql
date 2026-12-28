-- Opportunities, jobs and applications. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.visitor() returns void language sql as $$
  select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
$$;
create function pg_temp.system() returns void language sql as $$ select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true); $$;
create function pg_temp.id(p_key text) returns uuid language sql as $$ select current_setting('t.' || p_key)::uuid $$;
create function pg_temp.remember(p_key text, p_id uuid) returns void language sql as $$ select set_config('t.' || p_key, p_id::text, true) $$;
create function pg_temp.approve(p_entity uuid, p_status text default 'approved', p_reason text default null) returns void language sql as $$
  select decide_review((select id from review_queue where entity_id = p_entity), p_status, p_reason) $$;
create function pg_temp.trial(p_extra jsonb default '{}') returns jsonb language sql as $$
  select '{"title":"Zz under 18 football trials","type":"trial","sport":"Football (Soccer)","mode":"in_person","city":"Bengaluru","state":"Karnataka","min_age":10,"max_age":30,"requirements":"Any registered player","description":"Two days of open football trials for our academy squads this season."}'::jsonb
    || jsonb_build_object('deadline', current_date + 20, 'starts_on', current_date + 30, 'fee_amount', 500) || p_extra $$;

-- Posting permissions -------------------------------------------------------
select pg_temp.act_as('02');
select throws_ok($$select save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', pg_temp.trial())$$, '42501', null, 'outsiders cannot post for an organisation');
select throws_ok($$insert into postings (kind, org_id, slug, title, type) values ('opportunity', '00000000-0000-4000-9000-000000000001', 'x-y', 'Direct write', 'trial')$$, '42501', null, 'no direct writes to listings');
select pg_temp.act_as('06');
select throws_ok($$select save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', pg_temp.trial())$$, '42501', null, 'a coach role cannot post');

select pg_temp.act_as('12');
select pg_temp.remember('unverified', (save_posting('00000000-0000-4000-9000-000000000002', 'opportunity', pg_temp.trial()) ->> 'id')::uuid);
select throws_ok($$select change_posting_status(pg_temp.id('unverified'), 'submit')$$, 'P0001', null, 'an unverified organisation can draft but not submit');

select pg_temp.act_as('05');
select throws_ok($$select save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', '{"title":"Zz"}')$$, 'P0001', null, 'a title is required');
select pg_temp.remember('bare', (save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', '{"title":"Zz bare draft"}') ->> 'id')::uuid);
select throws_ok($$select change_posting_status(pg_temp.id('bare'), 'submit')$$, 'P0001', null, 'an incomplete draft cannot be submitted');
select pg_temp.remember('trial', (save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', pg_temp.trial()) ->> 'id')::uuid);
select throws_ok($$select change_posting_status(pg_temp.id('trial'), 'resume')$$, 'P0001', null, 'a draft cannot skip review');
select throws_ok($$select change_posting_status(pg_temp.id('unverified'), 'archive')$$, 'P0002', null, 'other organisations'' listings are out of reach');

select pg_temp.visitor();
select is((select count(*)::int from postings where id = pg_temp.id('trial')), 0, 'visitors cannot see a draft');
select throws_ok($$select * from posting_internal$$, '42501', null, 'visitors cannot read internal details');

-- Alerts and review ---------------------------------------------------------
select pg_temp.act_as('02');
insert into posting_alerts (user_id, opportunities, sports, state) values (auth.uid(), true, array['Football (Soccer)'], 'Karnataka');
select throws_ok($$insert into posting_alerts (user_id, opportunities) values ('00000000-0000-4000-8000-000000000011', true)$$, '42501', null, 'cannot switch on alerts for someone else');
select pg_temp.act_as('11');
insert into posting_alerts (user_id, opportunities, sports) values (auth.uid(), true, array['Chess']);
select pg_temp.act_as('03');
insert into posting_alerts (user_id, opportunities, sports) values (auth.uid(), true, array['Football (Soccer)']);

select pg_temp.act_as('05');
select is(change_posting_status(pg_temp.id('trial'), 'submit'), 'in_review', 'a complete draft goes to review');
select throws_ok($$select save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', pg_temp.trial(), pg_temp.id('trial'))$$, 'P0001', null, 'no edits while the moderator is looking');
select throws_ok($$select pg_temp.approve(pg_temp.id('trial'))$$, '42501', null, 'the poster cannot approve it');
select is(change_posting_status(pg_temp.id('trial'), 'recall'), 'draft', 'it can be taken back');
select is((select count(*)::int from review_queue where entity_id = pg_temp.id('trial')), 0, 'taking it back clears the queue');
select change_posting_status(pg_temp.id('trial'), 'submit');
select pg_temp.act_as('10');
select is((select count(*)::int from postings where id = pg_temp.id('trial')), 1, 'moderators can read what they review');
select pg_temp.approve(pg_temp.id('trial'));
select is((select status from postings where id = pg_temp.id('trial')), 'published', 'approval publishes');

select pg_temp.system();
select is((select notified_count from posting_internal where posting_id = pg_temp.id('trial')), 1, 'exactly one member matched');
select is((select count(*)::int from notifications where user_id = '00000000-0000-4000-8000-000000000002' and title like 'New opportunity: Zz%'), 1, 'the matching member was told');
select is((select count(*)::int from notifications where user_id = '00000000-0000-4000-8000-000000000003' and title like 'New opportunity: Zz%'), 0, 'a junior without consent was not');

-- Discovery -----------------------------------------------------------------
select pg_temp.visitor();
select is((select count(*)::int from search_postings('opportunity', 'zz under')), 1, 'visitors find it');
select is((select count(*)::int from search_postings('opportunity', 'zz %')), 0, 'wildcards are treated as text');
select is((select count(*)::int from search_postings('job', 'zz under')), 0, 'it is not listed as a job');
select is((select count(*)::int from search_postings('opportunity', 'zz under', p_age_from => 35, p_age_to => 200)), 0, 'age filter');
select is((select count(*)::int from search_postings('opportunity', 'zz under', p_free => true)), 0, 'free filter');
select is((select count(*)::int from search_postings('opportunity', 'zz under', p_org => 'lakeside-sports-academy')), 1, 'organisation filter');
select record_posting_view(pg_temp.id('trial'));
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', '{}', null, true)$$, '42501', null, 'visitors cannot apply');

-- Applying ------------------------------------------------------------------
select pg_temp.act_as('02');
insert into member_documents (id, user_id, title, category, path, mime_type, size_bytes) values
  ('00000000-0000-4000-b000-000000000001', auth.uid(), 'Zz certificate', 'certificate', auth.uid() || '/zz-cert.pdf', 'application/pdf', 10),
  ('00000000-0000-4000-b000-000000000002', auth.uid(), 'Zz private', 'medical', auth.uid() || '/zz-private.pdf', 'application/pdf', 10);
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', '{}', null, false)$$, 'P0001', null, 'agreement is required');
select pg_temp.remember('app', submit_application(pg_temp.id('trial'), array['age', 'sports'], array['00000000-0000-4000-b000-000000000001'::uuid], 'Zz note', true));
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', '{}', null, true)$$, 'P0001', 'You have already applied to this listing', 'no duplicate applications');
select throws_ok($$insert into applications (posting_id, org_id, kind, applicant_id) values (pg_temp.id('trial'), '00000000-0000-4000-9000-000000000001', 'opportunity', auth.uid())$$, '42501', null, 'no direct application writes');
select throws_ok($$select set_application_status(pg_temp.id('app'), 'accepted')$$, 'P0002', null, 'applicants cannot accept themselves');
select pg_temp.act_as('11');
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', array['00000000-0000-4000-b000-000000000001'::uuid], null, true)$$, '42501', null, 'cannot attach another member''s document');
select is((select count(*)::int from applications), 0, 'other members see no applications');
select pg_temp.act_as('09');
select is((select count(*)::int from applications), 0, 'other organisations see no applications');
select is((select count(*)::int from application_disclosures), 0, 'nor any disclosed details');
select throws_ok($$select export_applications(pg_temp.id('trial'))$$, '42501', null, 'nor can they export');
select pg_temp.act_as('06');
select is((select count(*)::int from applications), 0, 'a coach in the same organisation sees no applications');
select pg_temp.act_as('05');
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', '{}', null, true)$$, 'P0001', null, 'the posting team cannot apply');

-- Juniors -------------------------------------------------------------------
select pg_temp.act_as('03');
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', '{}', null, true)$$, 'P0001', null, 'a junior without consent cannot apply');
select pg_temp.system();
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000003', 'applications', 'test');
select pg_temp.act_as('03');
select pg_temp.remember('junior_app', submit_application(pg_temp.id('trial'), '{}', '{}', null, true));
select pg_temp.act_as('04');
select is((select count(*)::int from applications where id = pg_temp.id('junior_app') and is_junior), 1, 'the guardian sees it');
select pg_temp.system();
update guardian_consents set status = 'withdrawn', withdrawn_at = now() where child_user_id = '00000000-0000-4000-8000-000000000003' and purpose = 'applications';
select is((select status from applications where id = pg_temp.id('junior_app')), 'withdrawn', 'withdrawing consent withdraws the application');
insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000003', 'applications', 'test');
select pg_temp.act_as('03');
select pg_temp.remember('junior_app2', submit_application(pg_temp.id('trial'), '{}', '{}', null, true));
select pg_temp.system();
select lives_ok($$update guardian_links set status = 'revoked' where id = '00000000-0000-4000-a000-000000000001'$$, 'a guardian link can be revoked');
select is((select status from applications where id = pg_temp.id('junior_app2')), 'withdrawn', 'revoking the link withdraws the application too');

-- Review of applicants ------------------------------------------------------
select pg_temp.act_as('05');
select is((select array(select jsonb_object_keys(fields) order by 1) from application_disclosures where application_id = pg_temp.id('app')), array['age', 'full_name', 'sports'], 'only what was ticked is visible');
select is((select count(*)::int from member_documents where title like 'Zz %'), 1, 'only the attached document is readable');
select is((select count(*)::int from application_disclosures where application_id = pg_temp.id('junior_app')), 0, 'withdrawn details are gone');
select mark_application_viewed(pg_temp.id('app'));
select add_application_note(pg_temp.id('app'), 'Zz internal');
select throws_ok($$select set_application_status(pg_temp.id('app'), 'interview')$$, 'P0001', null, 'an interview needs a time');
select set_application_status(pg_temp.id('app'), 'interview', 'Bring boots', now() + interval '3 days', 'Main ground');
select throws_ok($$select set_application_status(pg_temp.id('app'), 'submitted')$$, 'P0001', null, 'cannot go back to submitted');
select set_application_status(pg_temp.id('app'), 'accepted');
select throws_ok($$select set_application_status(pg_temp.id('app'), 'rejected')$$, 'P0001', null, 'taking back an acceptance needs a reason');
select is(contact_applicant(pg_temp.id('app')), '00000000-0000-4000-8000-000000000002'::uuid, 'the team can open a conversation');
select is((select count(*)::int from export_applications(pg_temp.id('trial'))), 1, 'export leaves out withdrawn applications');
select is((select count(*)::int from audit_events where action = 'application.exported' and entity_id = pg_temp.id('trial')::text), 1, 'export is audited');

select pg_temp.act_as('02');
select is((select count(*)::int from application_notes), 0, 'applicants never see internal notes');
select is((select string_agg(to_status, ',' order by id) from application_events where application_id = pg_temp.id('app')), 'submitted,interview,accepted', 'the applicant sees the history');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('app')), 1, 'the date is on their calendar');
select throws_ok($$select contact_applicant(pg_temp.id('app'))$$, 'P0002', null, 'applicants cannot use the recruiter contact');
select withdraw_application(pg_temp.id('app'), 'Zz changed plans');
select throws_ok($$select withdraw_application(pg_temp.id('app'))$$, 'P0001', null, 'withdrawing twice does nothing');
select pg_temp.act_as('05');
select is((select count(*)::int from member_documents where title like 'Zz %'), 0, 'withdrawing takes the document back');
select is((select count(*)::int from application_disclosures where application_id = pg_temp.id('app')), 0, 'and the details');
select throws_ok($$select set_application_status(pg_temp.id('app'), 'shortlisted')$$, 'P0001', null, 'a withdrawn application is final');
select pg_temp.act_as('02');
select lives_ok($$select pg_temp.remember('app2', submit_application(pg_temp.id('trial'), '{}', array['00000000-0000-4000-b000-000000000001'::uuid], null, true))$$, 'they can apply again while it is open');

-- Editing and closing -------------------------------------------------------
select pg_temp.act_as('05');
select is(save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', pg_temp.trial(jsonb_build_object('deadline', current_date + 25, 'openings', 5)), pg_temp.id('trial')) ->> 'status', 'published', 'moving the deadline keeps it live');
select is(save_posting('00000000-0000-4000-9000-000000000001', 'opportunity', pg_temp.trial('{"fee_amount":900}'), pg_temp.id('trial')) ->> 'status', 'in_review', 'changing the fee goes back to review');
select pg_temp.act_as('02');
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', '{}', null, true)$$, 'P0001', null, 'no applications while it is in review');
select pg_temp.act_as('10');
select pg_temp.approve(pg_temp.id('trial'));
select pg_temp.system();
select is((select notified_count from posting_internal where posting_id = pg_temp.id('trial')), 1, 'alerts go out once only');
update postings set deadline = private.india_today() - 1 where id = pg_temp.id('trial');
select pg_temp.act_as('11');
select throws_ok($$select submit_application(pg_temp.id('trial'), '{}', '{}', null, true)$$, 'P0001', null, 'the deadline is enforced without a job');
select throws_ok($$select save_posting_for_later(pg_temp.id('trial'), true)$$, 'P0001', null, 'an expired listing cannot be saved');
select is((select count(*)::int from search_postings('opportunity', 'zz under')), 0, 'and it leaves search');
select pg_temp.system();
update postings set deadline = private.india_today() where id = pg_temp.id('trial');
select pg_temp.act_as('11');
select lives_ok($$select save_posting_for_later(pg_temp.id('trial'), true)$$, 'the deadline day itself is still open');
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('trial')), 1, 'saving adds the deadline to the calendar');
select save_posting_for_later(pg_temp.id('trial'), false);
select is((select count(*)::int from calendar_entries where source_id = pg_temp.id('trial')), 0, 'and unsaving removes it');
select pg_temp.system();
update organisations set verification_status = 'revoked' where id = '00000000-0000-4000-9000-000000000001';
select pg_temp.visitor();
select is((select count(*)::int from postings where id = pg_temp.id('trial')), 0, 'losing verification hides the listing');
select pg_temp.system();
update organisations set verification_status = 'verified' where id = '00000000-0000-4000-9000-000000000001';
select pg_temp.act_as('10');
select pg_temp.approve(pg_temp.id('trial'), 'removed', 'Zz unsafe');
select pg_temp.act_as('05');
select is((select status from postings where id = pg_temp.id('trial')), 'removed', 'moderators can take it down');
select is((select count(*)::int from member_documents where title like 'Zz %'), 0, 'removal cuts off shared documents');
select is((select count(*)::int from application_disclosures where application_id = pg_temp.id('app2')), 0, 'and shared details');
select ok(duplicate_posting(pg_temp.id('trial')) is not null, 'a listing can be duplicated');

-- Jobs ----------------------------------------------------------------------
select pg_temp.remember('job', (save_posting('00000000-0000-4000-9000-000000000001', 'job',
  jsonb_build_object('title', 'Zz assistant coach', 'mode', 'online', 'deadline', current_date + 5, 'employment_type', 'part_time', 'min_experience', 2,
    'requirements', 'D licence', 'description', 'Plan and run sessions for the under-14 squad three evenings a week.', 'fee_amount', 100)) ->> 'id')::uuid);
select is((select min_age || '/' || fee_amount from postings where id = pg_temp.id('job')), '18/0', 'jobs default to adults and never charge applicants');
select change_posting_status(pg_temp.id('job'), 'submit');
select pg_temp.act_as('10');
select pg_temp.approve(pg_temp.id('job'));
select pg_temp.system();
insert into organisation_members (org_id, user_id, role) values ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000008', 'organiser');
select pg_temp.act_as('08');
select throws_ok($$select change_posting_status(pg_temp.id('job'), 'close')$$, 'P0002', null, 'organisers manage opportunities, not jobs');
select is((select count(*)::int from search_postings('job', 'zz', p_experience => 1)), 0, 'experience filter');
select pg_temp.act_as('05');
select is(change_posting_status(pg_temp.id('job'), 'pause'), 'paused', 'pause');
select pg_temp.act_as('11');
select throws_ok($$select submit_application(pg_temp.id('job'), '{}', '{}', null, true)$$, 'P0001', null, 'paused listings take no applications');
select pg_temp.act_as('05');
select is(change_posting_status(pg_temp.id('job'), 'resume'), 'published', 'resume');
select is(change_posting_status(pg_temp.id('job'), 'close'), 'closed', 'close');
select is(change_posting_status(pg_temp.id('job'), 'archive'), 'archived', 'archive');

select * from finish();
rollback;
