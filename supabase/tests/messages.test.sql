-- Messaging, notification preferences, push and the community feed.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.u(p_suffix text) returns uuid language sql immutable as $$ select ('00000000-0000-4000-8000-0000000000' || p_suffix)::uuid $$;
create function pg_temp.act_as(p_suffix text) returns void language sql as $$
  select set_config('role', 'authenticated', true),
    set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || p_suffix, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.system() returns void language sql as $$ select set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true) $$;

-- Start from known consents, blocks and memberships whatever the database holds.
delete from guardian_consents where child_user_id = pg_temp.u('03');
delete from conversations; delete from member_blocks; delete from posts; delete from follows; delete from contact_grants;
delete from notifications; delete from notification_preferences; delete from push_devices;
delete from organisation_members where user_id in (pg_temp.u('02'), pg_temp.u('03'), pg_temp.u('11'));

create function pg_temp.consent(p_purpose text) returns void language sql as $$
  insert into guardian_consents (guardian_link_id, child_user_id, purpose, notice_version)
  values ('00000000-0000-4000-a000-000000000001', pg_temp.u('03'), p_purpose, 'test') on conflict do nothing;
$$;
create function pg_temp.withdraw(p_purpose text) returns void language sql as $$
  update guardian_consents set status = 'withdrawn', withdrawn_at = now() where child_user_id = pg_temp.u('03') and purpose = p_purpose and status = 'granted';
$$;
create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
create function pg_temp.id(p text) returns uuid language sql as $$ select v from ids where k = p $$;

-- Adults with a reason to talk ------------------------------------------------
select private.grant_contact(pg_temp.u('02'), pg_temp.u('08'), 'service', '00000000-0000-4000-b000-000000000001', 'Physio session');
select pg_temp.act_as('12');
select throws_ok($$select open_conversation(pg_temp.u('02'))$$, '42501', null, 'strangers cannot start a conversation');
select throws_ok($$select open_conversation(pg_temp.u('02'), 'service', '00000000-0000-4000-b000-000000000001')$$, '42501', null, 'someone else''s context does not help a stranger');
select pg_temp.act_as('02');
insert into ids values ('c1', open_conversation(pg_temp.u('08'), 'service', '00000000-0000-4000-b000-000000000001'));
select is(open_conversation(pg_temp.u('08')), pg_temp.id('c1'), 'opening again returns the same conversation');
select is((select title from get_inbox()), 'Physio session', 'the inbox shows what it is about');
select lives_ok($$select send_message(pg_temp.id('c1'), '00000000-0000-4000-c000-000000000001', 'Hello')$$, 'a member can send');
select lives_ok($$select send_message(pg_temp.id('c1'), '00000000-0000-4000-c000-000000000001', 'Hello')$$, 'retrying the same message is safe');
select lives_ok($$select send_message(pg_temp.id('c1'), '00000000-0000-4000-c000-000000000002', 'My number is private')$$, 'a second message');
select is((select count(*)::int from get_messages(pg_temp.id('c1'))), 2, 'the retry did not duplicate');
select throws_ok($$select send_message(pg_temp.id('c1'), gen_random_uuid(), '  ')$$, 'P0001', null, 'empty messages are refused');
select throws_ok($$select * from messages$$, '42501', null, 'messages are only readable through the RPC');
select throws_ok($$insert into conversations (member_low, member_high, context_type, context_id, title) values (pg_temp.u('02'), pg_temp.u('12'), 'job', gen_random_uuid(), 'x')$$, '42501', null, 'conversations cannot be inserted directly');

select pg_temp.act_as('08');
select is((select unread from get_inbox()), 2, 'the other member sees two unread');
select is((select count(*)::int from notifications where category = 'messages' and read_at is null), 1, 'one notification per conversation');
select is((select body from notifications where category = 'messages'), '2 unread messages', 'the notification is refreshed, without message text');
select throws_ok($$select delete_message('00000000-0000-4000-c000-000000000001')$$, '42501', null, 'cannot delete someone else''s message');
select lives_ok($$select mark_conversation_read(pg_temp.id('c1'))$$, 'marks as read');
select is((select unread from get_inbox()), 0, 'nothing unread afterwards');
select is((select count(*)::int from notifications where category = 'messages' and read_at is null), 0, 'reading clears the notification');

select pg_temp.act_as('02');
select is((select jsonb_array_length(readers) from get_inbox()), 1, 'the sender sees a read receipt');
select lives_ok($$select delete_message('00000000-0000-4000-c000-000000000002')$$, 'deletes own message');
select is((select body from get_messages(pg_temp.id('c1')) where is_deleted), null, 'deleted text is hidden');
select pg_temp.system();
select is((select body from messages where id = '00000000-0000-4000-c000-000000000002'), 'My number is private', 'but retained for safeguarding');

select pg_temp.act_as('12');
select is((select count(*)::int from conversations), 0, 'outsiders see no conversations');
select throws_ok($$select * from get_messages(pg_temp.id('c1'))$$, 'P0002', null, 'outsiders cannot read messages');
select throws_ok($$select send_message(pg_temp.id('c1'), gen_random_uuid(), 'hi')$$, 'P0002', null, 'outsiders cannot write');

-- Attachments
select pg_temp.system();
insert into member_documents (id, user_id, title, path, mime_type, size_bytes) values
  ('00000000-0000-4000-d000-000000000001', pg_temp.u('02'), 'Report', pg_temp.u('02') || '/report.pdf', 'application/pdf', 10);
select pg_temp.act_as('08');
select throws_ok($$select send_message(pg_temp.id('c1'), gen_random_uuid(), 'x', array['00000000-0000-4000-d000-000000000001'::uuid])$$, '42501', null, 'cannot attach another member''s document');
select is((select count(*)::int from member_documents where title = 'Report'), 0, 'not shared yet');
select pg_temp.act_as('02');
select lives_ok($$select send_message(pg_temp.id('c1'), '00000000-0000-4000-c000-000000000003', '', array['00000000-0000-4000-d000-000000000001'::uuid])$$, 'attach a vault document');
select pg_temp.act_as('08');
select is((select count(*)::int from member_documents where title = 'Report'), 1, 'the recipient can now read it');
select is(get_attachment_path((select (attachments -> 0 ->> 'id')::uuid from get_messages(pg_temp.id('c1')) limit 1)), pg_temp.u('02') || '/report.pdf', 'and open the attachment');
select pg_temp.act_as('02');
select lives_ok($$select delete_message('00000000-0000-4000-c000-000000000003')$$, 'delete the message');
select pg_temp.act_as('08');
select is((select count(*)::int from member_documents where title = 'Report'), 0, 'which ends the share');

-- Blocking
select lives_ok($$select block_member(pg_temp.u('02'))$$, 'block');
select is((select state from get_inbox()), 'blocked', 'the blocker sees it as blocked');
select pg_temp.act_as('02');
select is((select state from get_inbox()), 'ended', 'the blocked person is not told why');
select throws_ok($$select send_message(pg_temp.id('c1'), gen_random_uuid(), 'hi')$$, 'P0001', null, 'and cannot write');
select pg_temp.act_as('08');
select lives_ok($$select unblock_member(pg_temp.u('02'))$$, 'unblock');
select is((select state from get_inbox()), 'open', 'open again');
select pg_temp.system();
select private.revoke_contact(pg_temp.u('02'), pg_temp.u('08'), 'service', '00000000-0000-4000-b000-000000000001');
select pg_temp.act_as('02');
select is((select state from get_inbox()), 'ended', 'ending the relationship makes it read-only');

-- Juniors ---------------------------------------------------------------------
select pg_temp.system();
select private.grant_contact(pg_temp.u('03'), pg_temp.u('06'), 'event', '00000000-0000-4000-b000-000000000002', 'Summer trial');
insert into organisation_members (org_id, user_id, role) values ('00000000-0000-4000-9000-000000000002', pg_temp.u('03'), 'staff');
select pg_temp.act_as('06');
select throws_ok($$select open_conversation(pg_temp.u('03'), 'event', '00000000-0000-4000-b000-000000000002')$$, 'P0001', null, 'no messaging a junior without consent');
select pg_temp.act_as('03');
select throws_ok($$select open_conversation(pg_temp.u('06'), 'event', '00000000-0000-4000-b000-000000000002')$$, 'P0001', null, 'a junior cannot start one either');
select lives_ok($$select open_conversation(pg_temp.u('04'))$$, 'a junior can always write to their own guardian');
select pg_temp.system(); select pg_temp.consent('messaging');
select pg_temp.act_as('12');
select throws_ok($$select open_conversation(pg_temp.u('03'))$$, '42501', null, 'an unverified organisation is no route to a junior');
select pg_temp.act_as('06');
insert into ids values ('c2', open_conversation(pg_temp.u('03'), 'event', '00000000-0000-4000-b000-000000000002'));
select ok((select has_minor from get_inbox() where id = pg_temp.id('c2')), 'the adult is told a junior is involved');
select lives_ok($$select send_message(pg_temp.id('c2'), gen_random_uuid(), 'Trial is at 9')$$, 'the coach can write');
select pg_temp.act_as('04');
select is((select viewer_role from get_inbox() where id = pg_temp.id('c2')), 'guardian', 'the guardian sees it');
select is((select body from get_messages(pg_temp.id('c2'))), 'Trial is at 9', 'and can read it');
select is((select count(*)::int from notifications where category = 'guardian' and href like '%' || pg_temp.id('c2')), 1, 'and was told it started');
select throws_ok($$select send_message(pg_temp.id('c2'), gen_random_uuid(), 'hi')$$, '42501', null, 'but cannot write in it');
select pg_temp.system(); select pg_temp.withdraw('messaging');
select pg_temp.act_as('06');
select is((select state from get_inbox() where id = pg_temp.id('c2')), 'consent', 'withdrawing consent closes it at once');
select throws_ok($$select send_message(pg_temp.id('c2'), gen_random_uuid(), 'hi')$$, 'P0001', null, 'the adult cannot write');
select pg_temp.act_as('03');
select throws_ok($$select send_message(pg_temp.id('c2'), gen_random_uuid(), 'hi')$$, 'P0001', null, 'nor can the junior');
select throws_ok($$select block_member(pg_temp.u('04'))$$, 'P0001', null, 'a junior cannot block their guardian');
select pg_temp.system();
update guardian_links set status = 'revoked' where id = '00000000-0000-4000-a000-000000000001';
select pg_temp.act_as('04');
select throws_ok($$select * from get_messages(pg_temp.id('c2'))$$, 'P0002', null, 'a former guardian loses access');
select pg_temp.system();
update guardian_links set status = 'verified' where id = '00000000-0000-4000-a000-000000000001';

-- Moderation of messages
select pg_temp.act_as('10');
select throws_ok($$select * from get_messages(pg_temp.id('c2'))$$, 'P0002', null, 'moderators cannot browse conversations');
insert into ids values ('r0', report_content('conversation', pg_temp.id('c2')::text, 'abuse'));
select throws_ok($$select * from get_reported_messages(pg_temp.id('r0'))$$, 'P0002', null, 'nor open one by reporting it themselves');
select pg_temp.act_as('04');
insert into ids values ('r1', report_content('conversation', pg_temp.id('c2')::text, 'safeguarding'));
select throws_ok($$select * from get_reported_messages(pg_temp.id('r1'))$$, '42501', null, 'members cannot use the moderator view');
select pg_temp.act_as('10');
select is((select count(*)::int from get_reported_messages(pg_temp.id('r1'))), 1, 'moderators read a genuinely reported conversation');
select lives_ok($$select set_conversation_lock(pg_temp.id('c2'), true, 'Safeguarding review')$$, 'and can lock it');
select pg_temp.system();
select is((select count(*)::int from audit_events where action = 'report.messages_viewed' and entity_id = pg_temp.id('c2')::text), 1, 'the look is audited');
select pg_temp.consent('messaging');
select pg_temp.act_as('03');
select is((select state from get_inbox() where id = pg_temp.id('c2')), 'locked', 'a locked conversation stays read-only');

-- Notifications and push --------------------------------------------------------
select pg_temp.act_as('11');
select throws_ok($$insert into notification_preferences (user_id, category, in_app) values (auth.uid(), 'guardian', false)$$, 'P0001', null, 'family notifications cannot be switched off');
select lives_ok($$insert into notification_preferences (user_id, category, push) values (auth.uid(), 'network', false)$$, 'push can be switched off for a category');
select throws_ok($$select register_push_device('token-0001', 'blackberry')$$, 'P0001', null, 'unknown platforms are refused');
select lives_ok($$select register_push_device('token-0001', 'android')$$, 'register a device');
select throws_ok($$select * from push_outbox$$, '42501', null, 'members cannot read the push queue');
select throws_ok($$select * from claim_push_batch()$$, '42501', null, 'or claim it');
select pg_temp.system();
select private.notify(pg_temp.u('11'), 'network', 'Quiet', null, '/workspace');
select private.notify(pg_temp.u('11'), 'events', 'Loud', null, '/events');
select is((select array_agg(title) from push_outbox where user_id = pg_temp.u('11')), array['Loud'], 'the queue respects preferences');
select is((select devices -> 0 ->> 'token' from claim_push_batch(500) where title = 'Loud'), 'token-0001', 'the sender gets the device');
select is((select count(*)::int from claim_push_batch(500) where title = 'Loud'), 0, 'and nobody else claims it');
select pg_temp.act_as('12');
select lives_ok($$select register_push_device('token-0001', 'android')$$, 'someone else signs in on the same phone');
select pg_temp.act_as('11');
select is((select count(*)::int from push_devices), 0, 'the previous member stops receiving on it');

-- Community feed ------------------------------------------------------------------
select pg_temp.act_as('02');
insert into ids values ('p1', create_post('update', 'Hello everyone', 'public'));
insert into ids values ('p2', create_post('achievement', 'For my circle', 'connections'));
select throws_ok($$select create_post('update', 'x', 'organisation', '00000000-0000-4000-9000-000000000001')$$, '42501', null, 'cannot post to an organisation you are not in');
select throws_ok($$select create_post('update', 'x', 'public', '00000000-0000-4000-9000-000000000001', true)$$, '42501', null, 'nor on its behalf');
select throws_ok($$select create_post('update', 'x', 'public', null, false, 'https://example.com')$$, 'P0001', null, 'links stay on SportFo');
select throws_ok($$select create_post('update', 'x', 'public', p_images => '[{"path":"a/b"}]')$$, 'P0001', 'Confirm that everyone who can be recognised in your photos agreed to them being shared', 'photos need the declaration');
select throws_ok($$select create_post('update', 'x', 'public', p_images => '[{"path":"a/b"}]', p_media_agreed => true)$$, 'P0001', null, 'and must be your own upload');
select throws_ok($$insert into posts (author_id, body, audience) values (auth.uid(), 'x', 'public')$$, '42501', null, 'posts cannot be inserted directly');

select pg_temp.act_as('11');
select results_eq($$select body from get_feed()$$, array['Hello everyone'], 'others see public posts only');
select lives_ok($$select set_follow(true, pg_temp.u('02'))$$, 'follow');
select is((select count(*)::int from get_feed('following')), 1, 'the following feed has their post');
select is((select count(*)::int from posts where id = pg_temp.id('p2')), 0, 'following alone is not a connection');
select pg_temp.act_as('02');
select is((select count(*)::int from follows where follower_id = pg_temp.u('11')), 1, 'members see who follows them');
select lives_ok($$select set_follow(true, pg_temp.u('11'))$$, 'follow back');
select pg_temp.act_as('11');
select is((select count(*)::int from get_feed()), 2, 'following each other makes a connection');
select is((select count(*)::int from get_feed(p_limit => 1)), 1, 'pages are limited');
select is((select count(*)::int from get_feed(p_before => (select created_at from posts where id = pg_temp.id('p2')), p_before_id => pg_temp.id('p2'))), 1, 'the next page continues');
select is(set_post_like(pg_temp.id('p1'), true), 1, 'like');
select is(set_post_like(pg_temp.id('p1'), true), 1, 'liking twice counts once');
insert into ids values ('k1', add_post_comment(pg_temp.id('p1'), 'Well done'));
select throws_ok($$select delete_post(pg_temp.id('p1'))$$, '42501', null, 'cannot delete someone else''s post');
select pg_temp.act_as('12');
select throws_ok($$select delete_post_comment(pg_temp.id('k1'))$$, '42501', null, 'nor someone else''s comment');
select throws_ok($$select add_post_comment(pg_temp.id('p2'), 'hi')$$, 'P0002', null, 'cannot comment on a post you cannot see');
select throws_ok($$insert into post_likes values (pg_temp.id('p1'), auth.uid())$$, '42501', null, 'likes go through the RPC');
select pg_temp.act_as('02');
select is((select count(*)::int from notifications where category = 'network' and href like '%/posts/%'), 1, 'the author is told about the comment');
select lives_ok($$select delete_post_comment(pg_temp.id('k1'))$$, 'the author can remove comments on their post');
select is((select comment_count from get_post(pg_temp.id('p1'))), 0, 'and it is gone');
select lives_ok($$select block_member(pg_temp.u('11'))$$, 'block in the feed');
select pg_temp.act_as('11');
select is((select count(*)::int from get_feed()), 0, 'blocked members no longer see the posts');

-- Organisation posts
select pg_temp.act_as('06');
select throws_ok($$select create_post('update', 'x', 'organisation', '00000000-0000-4000-9000-000000000001', true)$$, '42501', null, 'a coach cannot post as the organisation');
select pg_temp.act_as('12');
select throws_ok($$select create_post('update', 'x', 'public', '00000000-0000-4000-9000-000000000002', true)$$, 'P0001', null, 'an unverified organisation cannot post to everyone');
select lives_ok($$select create_post('update', 'Staff only', 'organisation', '00000000-0000-4000-9000-000000000002', true)$$, 'but can post to its members');
select pg_temp.act_as('05');
select is((select count(*)::int from get_feed() where body = 'Staff only'), 0, 'other organisations do not see it');
select lives_ok($$select create_post('update', 'Welcome', 'public', '00000000-0000-4000-9000-000000000001', true)$$, 'a verified organisation posts to everyone');

-- Juniors in the feed
select pg_temp.act_as('03');
select throws_ok($$select create_post('update', 'Hi', 'organisation', '00000000-0000-4000-9000-000000000002')$$, 'P0001', null, 'a junior needs consent to take part');
select pg_temp.system(); select pg_temp.consent('platform_participation');
select pg_temp.act_as('03');
select lives_ok($$select create_post('update', 'Hi team', 'organisation', '00000000-0000-4000-9000-000000000002')$$, 'with it, they can post to their organisation');
select throws_ok($$select create_post('update', 'Hi', 'public')$$, 'P0001', null, 'but not to everyone');
select throws_ok($$select create_post('update', 'Hi', 'organisation', '00000000-0000-4000-9000-000000000002', p_images => '[{"path":"a/b"}]', p_media_agreed => true)$$, 'P0001', 'A guardian needs to give consent for photos before you can share them.', 'photos need media consent');
select throws_ok($$select set_post_like(pg_temp.id('p1'), true)$$, 'P0001', null, 'nor respond in public');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('post-media', auth.uid() || '/x.jpg')$$, '42501', null, 'nor upload photos');
select pg_temp.act_as('08');
select throws_ok($$select set_follow(true, pg_temp.u('03'))$$, 'P0001', null, 'a junior cannot be followed without consent');
select pg_temp.system(); select pg_temp.consent('profile_visibility');
select pg_temp.act_as('03');
insert into ids values ('p3', create_post('update', 'Junior in public', 'public'));
select pg_temp.act_as('08');
select is((select count(*)::int from get_feed() where id = pg_temp.id('p3')), 1, 'visible with consent');
select lives_ok($$select set_follow(true, pg_temp.u('03'))$$, 'and followable');
select pg_temp.system(); select pg_temp.withdraw('profile_visibility');
select pg_temp.act_as('08');
select is((select count(*)::int from get_feed() where id = pg_temp.id('p3')), 0, 'hidden again when consent is withdrawn');
select pg_temp.act_as('04');
select is((select count(*)::int from get_feed() where id = pg_temp.id('p3')), 1, 'the guardian still sees it');

-- Photos follow the post's audience
select pg_temp.system();
insert into storage.objects (bucket_id, name) values ('post-media', pg_temp.u('02') || '/pgtap-photo.jpg');
select pg_temp.act_as('02');
insert into ids values ('p4', create_post('update', 'With photo', 'connections', p_images => jsonb_build_array(jsonb_build_object('path', auth.uid() || '/pgtap-photo.jpg', 'alt', 'Finish line')), p_media_agreed => true));
select is((select count(*)::int from storage.objects where name like '%/pgtap-photo.jpg'), 1, 'the author can open the photo');
select pg_temp.act_as('12');
select is((select count(*)::int from storage.objects where name like '%/pgtap-photo.jpg'), 0, 'someone outside the audience cannot');

-- Moderation of posts, and announcements
select report_content('post', pg_temp.id('p4')::text, 'other');
select pg_temp.act_as('10');
select is((select count(*)::int from get_post(pg_temp.id('p2'))), 0, 'moderators do not see private posts nobody reported');
select is((select count(*)::int from get_post(pg_temp.id('p4'))), 1, 'but do see reported ones');
select pg_temp.act_as('02');
select is(delete_post(pg_temp.id('p4')), '{}'::text[], 'photos on a reported post are kept as evidence');
select is((select count(*)::int from get_feed('mine') where id = pg_temp.id('p4')), 0, 'though the post is gone');
select pg_temp.system();
insert into review_queue (entity_type, entity_id, title, submitted_by, status, reason) values ('post', pg_temp.id('p1'), 'Post', pg_temp.u('02'), 'removed', 'Against the rules');
select pg_temp.act_as('12');
select is((select count(*)::int from get_feed() where id = pg_temp.id('p1')), 0, 'a removed post disappears');
select pg_temp.act_as('02');
select is((select removed_reason from get_feed('mine') where id = pg_temp.id('p1')), 'Against the rules', 'its author sees why');
select pg_temp.system();
insert into review_queue (entity_type, entity_id, title, href, org_id, submitted_by) values
  ('event', '00000000-0000-4000-b000-000000000009', 'City Open', '/events/city-open', '00000000-0000-4000-9000-000000000001', pg_temp.u('05'));
select is((select count(*)::int from posts where source_id = '00000000-0000-4000-b000-000000000009'), 0, 'nothing is announced while in review');
select pg_temp.act_as('10');
select decide_review((select id from review_queue where entity_id = '00000000-0000-4000-b000-000000000009'), 'approved');
select is((select link_href from get_feed(p_kind => 'event')), '/events/city-open', 'an approved listing is announced');
select decide_review((select id from review_queue where entity_id = '00000000-0000-4000-b000-000000000009'), 'removed', 'Cancelled');
select is((select count(*)::int from get_feed(p_kind => 'event')), 0, 'and withdrawn with it');

select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select * from get_feed()$$, '42501', null, 'visitors have no feed');
select throws_ok($$select * from get_inbox()$$, '42501', null, 'or inbox');

select * from finish();
rollback;
