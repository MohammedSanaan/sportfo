-- Verification follow-up and the staff console. Rolls everything back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.uid(p_suffix text) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-0000000000' || p_suffix)::uuid;
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;

-- The junior starts without consent, whatever has been clicked in this database.
delete from guardian_consents where child_user_id = pg_temp.uid('03');

insert into member_documents (user_id, title, path, mime_type, size_bytes)
select pg_temp.uid(s), 'Test ID', pg_temp.uid(s) || '/admin-test-' || n || '.pdf', 'application/pdf', 10
from unnest(array['02', '03', '10', '11']) s, generate_series(1, 2) n;

-- Submitting a claim
select pg_temp.act_as('02');
insert into ids select 'identity', submit_claim('identity', 'Government photo ID', 'Name matches', array[pg_temp.uid('02') || '/admin-test-1.pdf']);
select is((select status from verification_requests where id = (select v from ids where k = 'identity')), 'submitted', 'a member can submit an identity claim');
select throws_ok(format($$select submit_claim('identity', 'Another ID', null, array['%s/admin-test-2.pdf'])$$, pg_temp.uid('02')), 'P0001', 'This is already verified or being reviewed', 'one identity claim at a time');
select throws_ok($$select submit_claim('qualification', 'NIS diploma', null, '{}')$$, 'P0001', 'Attach at least one document as evidence', 'a claim needs evidence');
select throws_ok(format($$select submit_claim('qualification', 'NIS diploma', null, array['%s/admin-test-1.pdf'])$$, pg_temp.uid('11')), '42501', null, 'evidence must be your own document');
select throws_ok(format($$select submit_claim('organisation', 'My club', null, array['%s/admin-test-1.pdf'])$$, pg_temp.uid('02')), 'P0001', null, 'other claim types go through their own module');
select throws_ok($$update verification_requests set status = 'verified'$$, '42501', null, 'members cannot write to requests directly');
select throws_ok($$select assign_verification((select v from ids where k = 'identity'))$$, '42501', 'Not permitted', 'members cannot take from the queue');
select throws_ok($$select verification_subject((select v from ids where k = 'identity'))$$, '42501', 'Not permitted', 'members cannot open the reviewer view');
select throws_ok($$select staff_operations()$$, '42501', 'Not permitted', 'members cannot read operational figures');

select pg_temp.act_as('03');
select throws_ok(format($$select submit_claim('identity', 'School ID', null, array['%s/admin-test-1.pdf'])$$, pg_temp.uid('03')), 'P0001', 'A parent or guardian needs to give consent before you can ask for verification', 'a junior needs consent');

-- Review, clarification and reply
select pg_temp.act_as('10');
select lives_ok($$select assign_verification((select v from ids where k = 'identity'))$$, 'a reviewer can take a request');
select is(verification_subject((select v from ids where k = 'identity')) ->> 'name', 'Arjun Rao', 'the reviewer sees who is asking');
select lives_ok($$select decide_verification((select v from ids where k = 'identity'), 'clarification', 'The photo is blurred')$$, 'a reviewer can ask for more');
select throws_ok(format($$select admin_set_role('%s', 'moderator', true, 'because')$$, pg_temp.uid('11')), '42501', null, 'reviewers cannot grant roles');
select throws_ok($$select admin_search_audit()$$, '42501', null, 'reviewers cannot search the audit log');

select pg_temp.act_as('11');
select throws_ok($$select respond_to_clarification((select v from ids where k = 'identity'), 'Here you go')$$, 'P0002', null, 'only the requester can reply');
select throws_ok($$select withdraw_verification((select v from ids where k = 'identity'))$$, 'P0002', null, 'only the requester can withdraw');

select pg_temp.act_as('02');
select lives_ok(format($$select respond_to_clarification((select v from ids where k = 'identity'), 'A clearer copy', array['%s/admin-test-2.pdf'])$$, pg_temp.uid('02')), 'the requester can reply with more evidence');
select is((select cardinality(evidence_paths) from verification_requests where id = (select v from ids where k = 'identity')), 2, 'new evidence joins the original');
select throws_ok($$select respond_to_clarification((select v from ids where k = 'identity'), 'Again')$$, 'P0001', null, 'cannot reply twice');

select pg_temp.act_as('10');
select is((select count(*)::int from notifications where title like 'Reply received:%' and created_at >= now()), 1, 'the assigned reviewer hears about the reply');
select lives_ok($$select decide_verification((select v from ids where k = 'identity'), 'verified', null, current_date + 30)$$, 'the claim can be verified');
select throws_ok($$select assign_verification((select v from ids where k = 'identity'))$$, 'P0001', null, 'a decided request cannot be taken');
insert into ids select 'own', submit_claim('identity', 'My ID', null, array[pg_temp.uid('10') || '/admin-test-1.pdf']);
select throws_ok($$select assign_verification((select v from ids where k = 'own'))$$, '42501', 'You cannot review your own request', 'reviewers cannot take their own request');
select lives_ok($$select withdraw_verification((select v from ids where k = 'own'))$$, 'an open request can be withdrawn');
select throws_ok($$select withdraw_verification((select v from ids where k = 'own'))$$, 'P0001', null, 'but only once');

-- Expiry
reset role;
update verification_requests set expires_at = current_date - 1 where id = (select v from ids where k = 'identity');
select pg_temp.act_as('10');
select ok(sweep_expired_verifications() >= 1, 'claims past their date expire');
select is((select status from verification_requests where id = (select v from ids where k = 'identity')), 'expired', 'the claim is marked expired');

-- Conflict of interest
reset role;
insert into organisation_members (org_id, user_id, role) values ('00000000-0000-4000-9000-000000000002', pg_temp.uid('10'), 'staff');
insert into verification_requests (id, requester_id, org_id, subject_type, subject_id, title)
values ('00000000-0000-4000-b000-000000000001', pg_temp.uid('12'), '00000000-0000-4000-9000-000000000002', 'achievement', 'conflict-test', 'Hilltop claim');
select pg_temp.act_as('10');
select throws_ok($$select decide_verification('00000000-0000-4000-b000-000000000001', 'verified')$$, '42501', null, 'reviewers cannot decide for an organisation they belong to');

-- Reports
select pg_temp.act_as('02');
insert into ids select 'org_report', report_content('organisation', '00000000-0000-4000-9000-000000000002', 'fraud', 'Asked for cash');
insert into ids select 'member_report', report_content('member', pg_temp.uid('12')::text, 'safeguarding', 'Messages to a child');
insert into ids select 'self_report', report_content('member', pg_temp.uid('10')::text, 'other', 'Rude');
select throws_ok($$select triage_report((select v from ids where k = 'org_report'), 'assign')$$, '42501', 'Not permitted', 'members cannot triage');
select throws_ok($$select resolve_report((select v from ids where k = 'org_report'), 'dismissed', 'nothing')$$, '42501', 'Not permitted', 'members cannot resolve');
select throws_ok(format($$select set_member_suspension('%s', 7, 'bad')$$, pg_temp.uid('12')), '42501', 'Not permitted', 'members cannot suspend anyone');

select pg_temp.act_as('10');
select is((select count(*)::int from notifications where title = 'Safeguarding report needs review' and created_at >= now()), 1, 'moderators are told about safeguarding reports');
select lives_ok($$select triage_report((select v from ids where k = 'org_report'), 'investigate')$$, 'a moderator can investigate');
select is(report_context((select v from ids where k = 'org_report')) -> 'organisation' ->> 'name', 'Hilltop Public School', 'the report shows the organisation');
select throws_ok($$select resolve_report((select v from ids where k = 'org_report'), 'actioned', '')$$, 'P0001', 'Please give a reason', 'a resolution is required');
select throws_ok($$select resolve_report((select v from ids where k = 'org_report'), 'dismissed', 'No breach', false, true)$$, 'P0001', null, 'dismissing cannot suspend');
select throws_ok($$select resolve_report((select v from ids where k = 'org_report'), 'actioned', 'Confirmed', true)$$, 'P0001', null, 'an organisation is not a published item');
select lives_ok($$select resolve_report((select v from ids where k = 'org_report'), 'actioned', 'Confirmed fraud', false, true)$$, 'an organisation can be suspended');
select is((select status from organisations where id = '00000000-0000-4000-9000-000000000002'), 'suspended', 'it is suspended');
select lives_ok($$select set_organisation_status('00000000-0000-4000-9000-000000000002', 'active', 'Appeal upheld')$$, 'and can be reinstated');
select throws_ok($$select resolve_report((select v from ids where k = 'self_report'), 'dismissed', 'Not me')$$, '42501', null, 'a moderator cannot handle a report about themselves');
select lives_ok(format($$select set_member_suspension('%s', 7, 'Unsafe messages')$$, pg_temp.uid('12')), 'a member can be suspended');
select is(report_context((select v from ids where k = 'member_report')) -> 'member' ->> 'suspended_until' is not null, true, 'the report shows the suspension');
select throws_ok(format($$select set_member_suspension('%s', 7, 'x x x')$$, pg_temp.uid('01')), 'P0001', null, 'administrators cannot be suspended');
select throws_ok(format($$select set_member_suspension('%s', 7, 'x x x')$$, pg_temp.uid('10')), '42501', null, 'nor can you suspend yourself');

-- Takedown through the publishing queue
reset role;
insert into review_queue (id, entity_type, entity_id, title, status, submitted_by) values
  ('00000000-0000-4000-b000-000000000002', 'post', '00000000-0000-4000-b000-000000000003', 'A post', 'approved', pg_temp.uid('11'));
select pg_temp.act_as('02');
insert into ids select 'post_report', report_content('post', '00000000-0000-4000-b000-000000000003', 'abuse');
select pg_temp.act_as('10');
select lives_ok($$select resolve_report((select v from ids where k = 'post_report'), 'actioned', 'Abusive', true)$$, 'a reported item can be removed');
select is((select status from review_queue where id = '00000000-0000-4000-b000-000000000002'), 'removed', 'the queue records the removal');
select throws_ok($$select triage_report((select v from ids where k = 'post_report'), 'assign')$$, 'P0001', null, 'a resolved report is closed');
select lives_ok($$select triage_report((select v from ids where k = 'post_report'), 'reopen')$$, 'but can be reopened');

-- Support
select pg_temp.act_as('11');
select throws_ok($$select support_find_member('SF900002')$$, '42501', 'Not permitted', 'members cannot use support lookup');
select pg_temp.act_as('10');
select is(support_find_member('sf900002') ->> 'name', 'A••• R•••', 'support sees masked details');
select is(support_find_member('SF000000'), null, 'an unknown ID finds nobody');
select throws_ok(format($$select start_support_session('%s', 'help', 30)$$, pg_temp.uid('02')), 'P0001', null, 'a session needs a real reason');
select throws_ok(format($$select start_support_session('%s', 'Cannot sign in, ticket 12', 600)$$, pg_temp.uid('02')), 'P0001', null, 'a session is time-boxed');
select throws_ok(format($$select start_support_session('%s', 'Checking the admin account', 30)$$, pg_temp.uid('01')), '42501', null, 'support cannot open staff accounts');
insert into ids select 'session', start_support_session(pg_temp.uid('02'), 'Cannot sign in, ticket 12', 30);
select is(support_session_details((select v from ids where k = 'session')) ->> 'name', 'Arjun Rao', 'an open session shows details');
select lives_ok($$select end_support_session((select v from ids where k = 'session'))$$, 'a session can be ended');
select is(support_session_details((select v from ids where k = 'session')), null, 'an ended session shows nothing');
insert into ids select 'timed', start_support_session(pg_temp.uid('02'), 'Cannot sign in, ticket 12', 30);
reset role;
update support_sessions set started_at = now() - interval '2 hours', expires_at = now() - interval '1 hour' where id = (select v from ids where k = 'timed');
select pg_temp.act_as('10');
select is(support_session_details((select v from ids where k = 'timed')), null, 'a session past its time shows nothing');
select pg_temp.act_as('02');
select is((select count(*)::int from notifications where title = 'SportFo support opened your account details'), 2, 'the member is told');
select is((select count(*)::int from support_sessions), 0, 'other people cannot list sessions');

-- Roles
select pg_temp.act_as('01');
select throws_ok(format($$select admin_set_role('%s', 'admin', false, 'stepping down')$$, pg_temp.uid('01')), '42501', null, 'an administrator cannot change their own access');
select throws_ok(format($$select admin_set_role('%s', 'moderator', true, '')$$, pg_temp.uid('11')), 'P0001', 'Please give a reason', 'a role change needs a reason');
select throws_ok(format($$select admin_set_role('%s', 'moderator', true, 'helping out')$$, pg_temp.uid('03')), 'P0001', 'Staff roles are for adults only', 'juniors cannot be staff');
select lives_ok(format($$select admin_set_role('%s', 'moderator', true, 'helping out', now() + interval '30 days')$$, pg_temp.uid('11')), 'a role can be granted with an end date');
select lives_ok(format($$select admin_set_role('%s', 'moderator', false, 'finished')$$, pg_temp.uid('11')), 'and removed');
select throws_ok(format($$select admin_set_role('%s', 'moderator', false, 'finished')$$, pg_temp.uid('11')), 'P0001', null, 'removing it twice says so');
select lives_ok(format($$select admin_set_role('%s', 'admin', true, 'second administrator')$$, pg_temp.uid('11')), 'a second administrator can be added');
select pg_temp.act_as('11');
select lives_ok(format($$select admin_set_role('%s', 'admin', false, 'handover')$$, pg_temp.uid('01')), 'who can remove the first');
select throws_ok(format($$select admin_set_role('%s', 'admin', false, 'handover')$$, pg_temp.uid('11')), '42501', null, 'the last administrator cannot leave');
select lives_ok(format($$select admin_set_role('%s', 'admin', true, 'handover')$$, pg_temp.uid('01')), 'access can be restored');
select ok((select count(*) from admin_search_members('SF900002')) = 1, 'administrators can find a member by ID');
select ok((select count(*) from admin_search_members('%%')) = 0, 'wildcards are matched literally');

-- Taxonomy and settings
insert into ids select 'sport', admin_save_sport('Test Ball', array['Team Sports']);
select throws_ok($$select admin_save_sport('test ball', '{}')$$, 'P0001', 'That sport is already on the list', 'names are unique');
select lives_ok($$select admin_save_sport('Test Ball 2', array['Team Sports'], false, (select v from ids where k = 'sport'))$$, 'a sport can be renamed and hidden');
select lives_ok($$select admin_save_discipline((select v from ids where k = 'sport'), 'Indoor')$$, 'a discipline can be added');
select throws_ok($$insert into taxonomy_sports (name) values ('Sneaky')$$, '42501', null, 'lists change only through the audited functions');
select lives_ok($$select admin_save_setting('verification_sla_days', '5', 'More volume')$$, 'a policy value can change');
select throws_ok($$select admin_save_setting('verification_sla_days', '"soon"', 'typo')$$, 'P0001', null, 'the kind of value is checked');
select throws_ok($$select admin_save_setting('features', '{"jobs": true}', 'oops')$$, 'P0001', null, 'switches cannot be dropped');
select ok((admin_search_audit('{"area": "setting"}') ->> 'total')::int >= 1, 'the change is in the audit log');
select ok(jsonb_array_length(admin_export_audit('{"area": "role"}')) >= 5, 'the audit log can be exported');
select ok((admin_search_audit('{"q": "audit.exported"}') ->> 'total')::int >= 1, 'the export is recorded');

select pg_temp.act_as('02');
select throws_ok($$select admin_save_sport('Mine', '{}')$$, '42501', null, 'members cannot edit the lists');
select throws_ok($$select admin_save_setting('verification_sla_days', '9', 'why not')$$, '42501', null, 'members cannot change settings');
select throws_ok($$select private.staff_member_name(auth.uid())$$, '42501', null, 'helpers are not callable');

select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select ok((select count(*) from taxonomy_sports) >= 170, 'visitors can read the sports list');
select throws_ok($$select staff_operations()$$, '42501', null, 'visitors cannot reach the console');

select * from finish();
rollback;
