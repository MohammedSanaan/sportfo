-- Messaging, push delivery and the community feed.
--
-- Messaging: a conversation is always between two members about something
-- (its context). Who may write is worked out on every send from the live
-- relationship, consent and blocks, never copied onto the conversation, so
-- withdrawing consent or ending the relationship makes it read-only at once.
-- A junior's verified guardians can read it for as long as they are one.
--
-- To add Supabase Realtime later, publish public.conversations (its
-- last_message_at changes on every message and RLS already limits rows to
-- people who can read it) and refetch through get_messages. The messages
-- table is deliberately not selectable, because deleted text is retained.

-- ---------------------------------------------------------------------------
-- Messaging tables
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  member_low uuid not null references auth.users (id) on delete cascade,
  member_high uuid not null references auth.users (id) on delete cascade,
  context_type text not null check (context_type in ('job', 'opportunity', 'event', 'service', 'support', 'talent', 'organisation', 'guardian')),
  context_id uuid not null,
  title text not null check (char_length(title) between 1 and 300),
  created_by uuid references auth.users (id) on delete set null,
  locked_at timestamptz,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check (member_low < member_high),
  unique (member_low, member_high, context_type, context_id)
);
create index conversations_low_idx on public.conversations (member_low, last_message_at desc);
create index conversations_high_idx on public.conversations (member_high, last_message_at desc);
create index conversations_creator_idx on public.conversations (created_by, created_at);

create table public.messages (
  id uuid primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  body text not null default '' check (char_length(body) <= 4000),
  -- Set by the sender's delete. The text stays for safeguarding reviews.
  deleted_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id, created_at desc);

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  document_id uuid references public.member_documents (id) on delete set null,
  title text not null,
  mime_type text not null,
  -- The vault shares this message created, revoked if it is deleted.
  share_ids uuid[] not null default '{}'
);
create index message_attachments_message_idx on public.message_attachments (message_id);
create index message_attachments_document_idx on public.message_attachments (document_id);

create table public.conversation_reads (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  last_read_at timestamptz not null,
  primary key (conversation_id, user_id)
);
create index conversation_reads_user_idx on public.conversation_reads (user_id);

create table public.member_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index member_blocks_blocked_idx on public.member_blocks (blocked_id);

-- ---------------------------------------------------------------------------
-- Push delivery
-- ---------------------------------------------------------------------------
create table public.push_devices (
  token text primary key check (char_length(token) between 8 and 4096),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android', 'web')),
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index push_devices_user_idx on public.push_devices (user_id);

create table public.push_outbox (
  id bigint generated always as identity primary key,
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  category text not null,
  title text not null,
  body text,
  href text not null,
  attempts int not null default 0,
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index push_outbox_pending_idx on public.push_outbox (created_at) where sent_at is null;
create index push_outbox_notification_idx on public.push_outbox (notification_id);
create index push_outbox_user_idx on public.push_outbox (user_id);

-- ---------------------------------------------------------------------------
-- Community feed tables
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users (id) on delete cascade,
  org_id uuid references public.organisations (id) on delete cascade,
  kind text not null default 'update' check (kind in ('update', 'achievement', 'opportunity', 'event', 'support')),
  body text not null default '' check (char_length(body) <= 3000),
  audience text not null check (audience in ('public', 'organisation', 'connections')),
  audience_org_id uuid references public.organisations (id) on delete cascade,
  link_href text check (link_href ~ '^/((opportunities|jobs|events|services|organisations|sports)|workspace/support)/[A-Za-z0-9-]+$'),
  link_title text check (char_length(link_title) <= 200),
  status text not null default 'published' check (status in ('published', 'removed', 'deleted')),
  removed_reason text,
  media_agreed boolean not null default false,
  -- Set when the post announces an approved listing, so it can follow the
  -- listing's own moderation.
  source_type text,
  source_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default now(),
  check ((audience = 'organisation') = (audience_org_id is not null)),
  check (org_id is null or audience <> 'connections'),
  unique (source_type, source_id)
);
create index posts_feed_idx on public.posts (created_at desc, id desc) where status = 'published';
create index posts_author_idx on public.posts (author_id, created_at desc);
create index posts_org_idx on public.posts (org_id, created_at desc) where org_id is not null;
create index posts_audience_org_idx on public.posts (audience_org_id) where audience_org_id is not null;
create trigger posts_set_updated_at before update on public.posts for each row execute function public.set_updated_at();

create table public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  path text not null unique,
  alt text not null default '' check (char_length(alt) <= 300),
  position int not null default 0
);
create index post_images_post_idx on public.post_images (post_id, position);

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user_idx on public.post_likes (user_id);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid references auth.users (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  deleted_at timestamptz,
  deleted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default clock_timestamp()
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);
create index post_comments_author_idx on public.post_comments (author_id, created_at desc);
create index post_comments_deleted_by_idx on public.post_comments (deleted_by) where deleted_by is not null;

create table public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references auth.users (id) on delete cascade,
  followed_user_id uuid references auth.users (id) on delete cascade,
  followed_org_id uuid references public.organisations (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(followed_user_id, followed_org_id) = 1),
  check (follower_id <> followed_user_id),
  unique (follower_id, followed_user_id),
  unique (follower_id, followed_org_id)
);
create index follows_user_idx on public.follows (followed_user_id) where followed_user_id is not null;
create index follows_org_idx on public.follows (followed_org_id) where followed_org_id is not null;

do $$
declare t text;
begin
  foreach t in array array['conversations', 'messages', 'message_attachments', 'conversation_reads', 'member_blocks', 'push_devices',
    'push_outbox', 'posts', 'post_images', 'post_likes', 'post_comments', 'follows']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------------
create function private.is_blocked_between(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.member_blocks
    where (blocker_id, blocked_id) in ((p_a, p_b), (p_b, p_a)));
$$;

create function private.is_family(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.guardian_links where status = 'verified'
    and (guardian_user_id, child_user_id) in ((p_a, p_b), (p_b, p_a)));
$$;

-- Why these two may talk about this, as a title; null when they may not.
-- Colleagues in an organisation SportFo has not verified cannot reach a
-- junior through it, because anyone can create one.
create function private.contact_basis(p_a uuid, p_b uuid, p_type text, p_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when p_type = 'guardian' then
    (select 'Family' from public.guardian_links where id = p_id and status = 'verified'
      and (guardian_user_id, child_user_id) in ((p_a, p_b), (p_b, p_a)))
  else coalesce(
    (select g.title from public.contact_grants g where g.user_low = least(p_a, p_b) and g.user_high = greatest(p_a, p_b)
      and g.context_type = p_type and g.context_id = p_id and g.revoked_at is null),
    (select o.name from public.organisations o where p_type = 'organisation' and o.id = p_id and o.status = 'active'
      and (select count(*) from public.organisation_members m where m.org_id = o.id and m.status = 'active' and m.user_id in (p_a, p_b)) = 2
      and (private.is_org_verified(o.id) or not (private.is_minor(p_a) or private.is_minor(p_b)))))
  end;
$$;

-- A junior needs messaging consent for anyone except their own guardian,
-- who is the person giving it.
create function private.may_message(p_user uuid, p_peer uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_consent(p_user, 'messaging') or exists (
    select 1 from public.guardian_links where child_user_id = p_user and guardian_user_id = p_peer and status = 'verified');
$$;

create function private.conversation_state(c public.conversations) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when c.locked_at is not null then 'locked'
    when private.is_blocked_between(c.member_low, c.member_high) then 'blocked'
    when not (private.may_message(c.member_low, c.member_high) and private.may_message(c.member_high, c.member_low)) then 'consent'
    when private.contact_basis(c.member_low, c.member_high, c.context_type, c.context_id) is null then 'ended'
    else 'open' end;
$$;

-- Guardians read (never write) while the child is a minor and the link is
-- verified. Deriving this instead of storing it means a new, removed or
-- outgrown guardian is right immediately.
create function private.conversation_guardians(p_low uuid, p_high uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select distinct guardian_user_id from public.guardian_links
  where status = 'verified' and child_user_id in (p_low, p_high) and guardian_user_id not in (p_low, p_high)
    and private.is_minor(child_user_id);
$$;

create function private.can_read_conversation(p_conversation uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversations c where c.id = p_conversation and (
    (select auth.uid()) in (c.member_low, c.member_high)
    or (select auth.uid()) in (select private.conversation_guardians(c.member_low, c.member_high))));
$$;

create function private.is_connection(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_family(p_a, p_b)
    or exists (select 1 from public.contact_grants where user_low = least(p_a, p_b) and user_high = greatest(p_a, p_b) and revoked_at is null)
    or (exists (select 1 from public.follows where follower_id = p_a and followed_user_id = p_b)
      and exists (select 1 from public.follows where follower_id = p_b and followed_user_id = p_a));
$$;

-- Whether the caller is in a post's audience. A junior's post stops being
-- shown the moment the consent it relies on is withdrawn.
create function private.in_post_audience(p public.posts) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p.status = 'deleted' then false
    when p.author_id = (select auth.uid()) then true
    when p.status <> 'published' then false
    when p.org_id is null and private.is_guardian_of(p.author_id) then true
    when p.org_id is null and private.is_blocked_between(p.author_id, (select auth.uid())) then false
    when p.org_id is null and private.is_minor(p.author_id) and not (private.has_consent(p.author_id, 'platform_participation')
      and (p.audience = 'organisation' or private.has_consent(p.author_id, 'profile_visibility'))) then false
    when p.audience = 'public' then (select auth.uid()) is not null
    when p.audience = 'organisation' then private.has_org_role(p.audience_org_id)
    else private.is_connection(p.author_id, (select auth.uid())) end;
$$;

-- Moderators can open a post outside their audience only once it has been
-- reported or put in the review queue.
create function private.can_read_post(p_post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts p where p.id = p_post and (private.in_post_audience(p)
    or (private.has_platform_role('moderator') and (
      exists (select 1 from public.content_reports r where r.entity_type = 'post' and r.entity_id = p.id::text)
      or exists (select 1 from public.review_queue q where q.entity_type = 'post' and q.entity_id = p.id)))));
$$;

create function private.can_manage_post(p_post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.posts p where p.id = p_post and (p.author_id = (select auth.uid())
    or (p.org_id is not null and private.has_org_role(p.org_id, array['owner', 'admin', 'organiser']))));
$$;

create function private.can_read_post_media(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_path, '/', 1) = (select auth.uid())::text or exists (
    select 1 from public.post_images i join public.posts p on p.id = i.post_id
    where i.path = p_path and private.can_read_post(p.id)
      and (p.org_id is not null or private.has_consent(p.author_id, 'media') or private.is_guardian_of(p.author_id) or private.has_platform_role('moderator')));
$$;

-- Photos on a reported post are evidence until moderators are done.
create function private.can_delete_post_media(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select split_part(p_path, '/', 1) = (select auth.uid())::text and not exists (
    select 1 from public.post_images i join public.content_reports r on r.entity_type = 'post' and r.entity_id = i.post_id::text
    where i.path = p_path);
$$;

revoke all on function private.is_blocked_between(uuid, uuid), private.is_family(uuid, uuid), private.contact_basis(uuid, uuid, text, uuid),
  private.may_message(uuid, uuid), private.conversation_state(public.conversations), private.conversation_guardians(uuid, uuid),
  private.can_read_conversation(uuid), private.is_connection(uuid, uuid), private.in_post_audience(public.posts), private.can_read_post(uuid),
  private.can_manage_post(uuid), private.can_read_post_media(text), private.can_delete_post_media(text) from public, anon, authenticated;
grant execute on function private.can_read_conversation(uuid), private.can_read_post(uuid), private.can_read_post_media(text),
  private.can_delete_post_media(text) to authenticated;

-- One unread notification per destination: later activity refreshes it.
create function private.notify_once(p_user uuid, p_category text, p_title text, p_body text, p_href text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.notification_preferences where user_id = p_user and category = p_category and not in_app) then return; end if;
  update public.notifications set title = p_title, body = p_body, created_at = now()
  where user_id = p_user and category = p_category and href = p_href and read_at is null;
  if not found then perform private.notify(p_user, p_category, p_title, p_body, p_href); end if;
end $$;
revoke all on function private.notify_once(uuid, text, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Messaging RPCs
-- ---------------------------------------------------------------------------
create function public.open_conversation(p_to uuid, p_type text default null, p_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_low uuid; v_high uuid; v_type text := p_type; v_ctx uuid := p_id; v_title text; v_conv uuid; v_guardian uuid;
begin
  if v_me is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_to is null or p_to = v_me then raise exception 'Choose someone else to message' using errcode = 'P0001'; end if;
  v_low := least(v_me, p_to); v_high := greatest(v_me, p_to);

  -- An existing conversation always opens, even if it is now read-only.
  select id into v_conv from public.conversations
  where member_low = v_low and member_high = v_high and (v_type is null or (context_type = v_type and context_id = v_ctx))
  order by last_message_at desc limit 1;
  if found then return v_conv; end if;

  if v_type is null then
    select c.context_type, c.context_id into v_type, v_ctx from (
      select context_type, context_id, created_at from public.contact_grants where user_low = v_low and user_high = v_high and revoked_at is null
      union all select 'guardian', id, created_at from public.guardian_links
        where status = 'verified' and (guardian_user_id, child_user_id) in ((v_me, p_to), (p_to, v_me))
      union all select 'organisation', a.org_id, a.created_at from public.organisation_members a
        join public.organisation_members b on b.org_id = a.org_id and b.user_id = p_to and b.status = 'active'
        where a.user_id = v_me and a.status = 'active'
    ) c where private.contact_basis(v_me, p_to, c.context_type, c.context_id) is not null order by c.created_at desc limit 1;
  end if;
  v_title := private.contact_basis(v_me, p_to, v_type, v_ctx);
  if v_title is null then
    raise exception 'You can message someone once you have a connection on SportFo, such as an application, a booking or a shared organisation.' using errcode = '42501';
  end if;
  if private.is_blocked_between(v_me, p_to) then raise exception 'You can''t message this person.' using errcode = '42501'; end if;
  if not private.may_message(v_me, p_to) then
    raise exception 'A guardian needs to give consent for messaging before you can write to people on SportFo.' using errcode = 'P0001';
  end if;
  if not private.may_message(p_to, v_me) then
    raise exception 'This junior member can''t receive messages until a guardian gives consent.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.conversations where created_by = v_me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'You''ve started a lot of conversations today. Please try again tomorrow.' using errcode = 'P0001';
  end if;

  insert into public.conversations (member_low, member_high, context_type, context_id, title, created_by)
  values (v_low, v_high, v_type, v_ctx, left(v_title, 300), v_me)
  on conflict (member_low, member_high, context_type, context_id) do nothing returning id into v_conv;
  if v_conv is null then
    select id into v_conv from public.conversations
    where member_low = v_low and member_high = v_high and context_type = v_type and context_id = v_ctx;
    return v_conv;
  end if;
  perform private.log_audit('conversation.started', 'conversation', v_conv::text);
  for v_guardian in select private.conversation_guardians(v_low, v_high) loop
    perform private.notify(v_guardian, 'guardian', 'Your child has a new conversation', 'About: ' || left(v_title, 200) || '. You can read it at any time.', '/workspace/messages/' || v_conv);
  end loop;
  return v_conv;
end $$;

create function public.get_message_contacts(p_peer uuid default null) returns table (
  user_id uuid, context_type text, context_id uuid, title text, blocked_reason text)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id), options as (
    select case when g.user_low = me.id then g.user_high else g.user_low end as peer, g.context_type, g.context_id, g.created_at
    from public.contact_grants g, me where me.id in (g.user_low, g.user_high) and g.revoked_at is null
    union all
    select case when l.guardian_user_id = me.id then l.child_user_id else l.guardian_user_id end, 'guardian', l.id, l.created_at
    from public.guardian_links l, me where l.status = 'verified' and me.id in (l.guardian_user_id, l.child_user_id)
    union all
    select b.user_id, 'organisation', a.org_id, b.created_at from me
      join public.organisation_members a on a.user_id = me.id and a.status = 'active'
      join public.organisation_members b on b.org_id = a.org_id and b.user_id <> me.id and b.status = 'active'
  )
  select distinct on (o.created_at, o.peer, o.context_type, o.context_id) o.peer, o.context_type, o.context_id, basis.title,
    case when not (private.may_message(me.id, o.peer) and private.may_message(o.peer, me.id)) then 'consent' end
  from options o cross join me
  cross join lateral (select private.contact_basis(me.id, o.peer, o.context_type, o.context_id) as title) basis
  where (p_peer is null or o.peer = p_peer) and basis.title is not null and not private.is_blocked_between(me.id, o.peer)
  order by o.created_at desc, o.peer, o.context_type, o.context_id limit 200;
$$;

-- One row per conversation the caller can read, newest activity first.
-- p_conversation returns just that one, for the thread view.
create function public.get_inbox(p_before timestamptz default null, p_limit int default 20, p_conversation uuid default null) returns table (
  id uuid, context_type text, context_id uuid, title text, member_low uuid, member_high uuid, viewer_role text, has_minor boolean,
  state text, created_at timestamptz, last_message_at timestamptz, last_sender_id uuid, last_body text, last_deleted boolean,
  last_attachment boolean, unread int, readers jsonb)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id), mine as (
    select c.* from public.conversations c, me
    where (me.id in (c.member_low, c.member_high)
        or exists (select 1 from public.guardian_links l where l.guardian_user_id = me.id and l.status = 'verified'
          and l.child_user_id in (c.member_low, c.member_high) and private.is_minor(l.child_user_id)))
      and (p_before is null or c.last_message_at < p_before) and (p_conversation is null or c.id = p_conversation)
    order by c.last_message_at desc limit least(greatest(coalesce(p_limit, 20), 1), 50)
  )
  select c.id, c.context_type, c.context_id, c.title, c.member_low, c.member_high,
    case when me.id in (c.member_low, c.member_high) then 'member' else 'guardian' end,
    private.is_minor(c.member_low) or private.is_minor(c.member_high),
    -- Someone who was blocked is only told the conversation is closed.
    case when s.state <> 'blocked' then s.state
      when exists (select 1 from public.member_blocks b where b.blocker_id = me.id and b.blocked_id in (c.member_low, c.member_high)) then 'blocked'
      else 'ended' end,
    c.created_at, c.last_message_at, m.sender_id, case when m.deleted_at is null then left(m.body, 160) end, coalesce(m.deleted_at is not null, false),
    exists (select 1 from public.message_attachments a where a.message_id = m.id),
    (select count(*)::int from (select 1 from public.messages u where u.conversation_id = c.id and u.sender_id is distinct from me.id and u.deleted_at is null
      and u.created_at > coalesce((select r.last_read_at from public.conversation_reads r where r.conversation_id = c.id and r.user_id = me.id), '-infinity') limit 100) x),
    coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'last_read_at', r.last_read_at)) from public.conversation_reads r
      where r.conversation_id = c.id and r.user_id <> me.id and r.user_id in (c.member_low, c.member_high)), '[]'::jsonb)
  from mine c cross join me
  cross join lateral (select private.conversation_state(c::public.conversations) as state) s
  left join lateral (select * from public.messages x where x.conversation_id = c.id order by x.created_at desc limit 1) m on true
  order by c.last_message_at desc;
$$;

create function public.get_messages(p_conversation uuid, p_before timestamptz default null, p_limit int default 40) returns table (
  id uuid, sender_id uuid, body text, is_deleted boolean, created_at timestamptz, attachments jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_read_conversation(p_conversation) then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  return query
  select m.id, m.sender_id, case when m.deleted_at is null then m.body end, m.deleted_at is not null, m.created_at,
    case when m.deleted_at is null then coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'mime_type', a.mime_type, 'available', a.document_id is not null))
      from public.message_attachments a where a.message_id = m.id), '[]'::jsonb) else '[]'::jsonb end
  from public.messages m where m.conversation_id = p_conversation and (p_before is null or m.created_at < p_before)
  order by m.created_at desc limit least(greatest(coalesce(p_limit, 40), 1), 100);
end $$;

-- The client chooses the message id, so retrying after a dropped
-- connection cannot send the same message twice.
create function public.send_message(p_conversation uuid, p_message_id uuid, p_body text, p_documents uuid[] default '{}') returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); c public.conversations; v_peer uuid; v_state text; v_at timestamptz; v_doc public.member_documents;
  v_docs uuid[] := (select coalesce(array_agg(distinct d), '{}') from unnest(coalesce(p_documents, '{}')) d); v_id uuid; v_shares uuid[]; v_unread int;
begin
  if v_me is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  select * into c from public.conversations where id = p_conversation for update;
  if not found or not private.can_read_conversation(p_conversation) then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  if v_me not in (c.member_low, c.member_high) then raise exception 'Guardians can read this conversation but not write in it.' using errcode = '42501'; end if;
  select created_at into v_at from public.messages where id = p_message_id and sender_id = v_me and conversation_id = c.id;
  if found then return v_at; end if;
  v_peer := case when v_me = c.member_low then c.member_high else c.member_low end;

  v_state := private.conversation_state(c);
  if v_state = 'consent' then raise exception 'This conversation is read-only because a guardian''s consent for messaging isn''t in place.' using errcode = 'P0001'; end if;
  if v_state <> 'open' then raise exception 'You can''t reply to this conversation any more.' using errcode = 'P0001'; end if;
  if coalesce(trim(p_body), '') = '' and cardinality(v_docs) = 0 then raise exception 'Write a message first' using errcode = 'P0001'; end if;
  if char_length(p_body) > 4000 then raise exception 'Keep your message under 4,000 characters' using errcode = 'P0001'; end if;
  if cardinality(v_docs) > 5 then raise exception 'You can attach up to 5 documents' using errcode = 'P0001'; end if;
  if cardinality(v_docs) > 0 and not private.has_consent(v_me, 'applications') then
    raise exception 'A guardian needs to give consent for applications before you can share documents.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.messages where sender_id = v_me and created_at > now() - interval '1 minute') >= 20
    or (select count(*) from public.messages where sender_id = v_me and created_at > now() - interval '1 day') >= 1000 then
    raise exception 'You''re sending messages very quickly. Please wait a moment.' using errcode = 'P0001';
  end if;

  insert into public.messages (id, conversation_id, sender_id, body)
  values (p_message_id, c.id, v_me, coalesce(trim(p_body), '')) returning created_at into v_at;

  foreach v_id in array v_docs loop
    select * into v_doc from public.member_documents where id = v_id and user_id = v_me;
    if not found then raise exception 'You can only attach documents from your own vault' using errcode = '42501'; end if;
    with granted as (
      insert into public.document_shares (document_id, grantee_user_id, context)
      select v_doc.id, reader, 'Message: ' || c.title
      from (select v_peer as reader union select private.conversation_guardians(c.member_low, c.member_high)) r where reader <> v_me
      returning id
    ) select array_agg(id) into v_shares from granted;
    insert into public.message_attachments (message_id, document_id, title, mime_type, share_ids)
    values (p_message_id, v_doc.id, v_doc.title, v_doc.mime_type, coalesce(v_shares, '{}'));
  end loop;

  update public.conversations set last_message_at = v_at where id = c.id;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (c.id, v_me, v_at)
  on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;

  select count(*) into v_unread from public.messages m where m.conversation_id = c.id and m.sender_id = v_me and m.deleted_at is null
    and m.created_at > coalesce((select last_read_at from public.conversation_reads where conversation_id = c.id and user_id = v_peer), '-infinity');
  -- No message text: this can appear on a lock screen.
  perform private.notify_once(v_peer, 'messages', 'New message: ' || c.title,
    case when v_unread > 1 then v_unread || ' unread messages' end, '/workspace/messages/' || c.id);
  return v_at;
end $$;

create function public.delete_message(p_message_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.messages;
begin
  select * into m from public.messages where id = p_message_id and sender_id = auth.uid() for update;
  if not found then raise exception 'You can only delete your own messages' using errcode = '42501'; end if;
  if m.deleted_at is not null then return; end if;
  update public.messages set deleted_at = now() where id = m.id;
  update public.document_shares set revoked_at = now() where revoked_at is null
    and id in (select unnest(share_ids) from public.message_attachments where message_id = m.id);
  perform private.log_audit('message.deleted', 'message', m.id::text, null, null, jsonb_build_object('conversation_id', m.conversation_id));
end $$;

create function public.mark_conversation_read(p_conversation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_read_conversation(p_conversation) then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  insert into public.conversation_reads (conversation_id, user_id, last_read_at)
  select id, auth.uid(), last_message_at from public.conversations where id = p_conversation
  on conflict (conversation_id, user_id) do update set last_read_at = greatest(conversation_reads.last_read_at, excluded.last_read_at);
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and href = '/workspace/messages/' || p_conversation;
end $$;

-- Resolves an attachment to its vault path for someone still allowed to
-- open it; the storage policy checks the share again.
create function public.get_attachment_path(p_attachment uuid) returns text
language sql stable security definer set search_path = '' as $$
  select d.path from public.message_attachments a join public.messages m on m.id = a.message_id
    join public.member_documents d on d.id = a.document_id
  where a.id = p_attachment and m.deleted_at is null and private.can_read_conversation(m.conversation_id) and private.can_read_document(d.path);
$$;

create function public.block_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_user = auth.uid() then raise exception 'You can''t block yourself' using errcode = 'P0001'; end if;
  if private.is_minor(auth.uid()) and exists (select 1 from public.guardian_links
    where child_user_id = auth.uid() and guardian_user_id = p_user and status = 'verified') then
    raise exception 'You can''t block your guardian. If you feel unsafe, use Report or call Childline on 1098.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.sportfo_users where user_id = p_user) then raise exception 'Member not found' using errcode = 'P0002'; end if;
  insert into public.member_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
  if not found then return; end if;
  delete from public.follows where (follower_id, followed_user_id) in ((auth.uid(), p_user), (p_user, auth.uid()));
  perform private.log_audit('member.blocked', 'member', p_user::text);
end $$;

create function public.unblock_member(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.member_blocks where blocker_id = auth.uid() and blocked_id = p_user;
  if found then perform private.log_audit('member.unblocked', 'member', p_user::text); end if;
end $$;

-- What a moderator may read, and only for a report made by someone who was
-- in the conversation. Every look is audited. Deleted text is included.
create function public.get_reported_messages(p_report_id uuid) returns table (
  conversation_id uuid, message_id uuid, sender_id uuid, body text, deleted_at timestamptz, created_at timestamptz, is_reported boolean, is_locked boolean)
language plpgsql security definer set search_path = '' as $$
declare r public.content_reports; c public.conversations; v_at timestamptz;
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into r from public.content_reports where id = p_report_id and entity_type in ('message', 'conversation');
  if not found or r.entity_id !~* '^[0-9a-f-]{36}$' then raise exception 'Report not found' using errcode = 'P0002'; end if;
  if r.entity_type = 'message' then
    select x.* into c from public.messages m join public.conversations x on x.id = m.conversation_id where m.id = r.entity_id::uuid;
    select m.created_at into v_at from public.messages m where m.id = r.entity_id::uuid;
  else
    select * into c from public.conversations where id = r.entity_id::uuid;
  end if;
  if c.id is null or not (r.reporter_id in (c.member_low, c.member_high) or r.reporter_id in (select private.conversation_guardians(c.member_low, c.member_high))) then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  perform private.log_audit('report.messages_viewed', 'conversation', c.id::text, null, null, jsonb_build_object('report_id', r.id));
  return query select * from (
    (select c.id, m.id, m.sender_id, m.body, m.deleted_at, m.created_at, m.id::text = r.entity_id, c.locked_at is not null from public.messages m
      where m.conversation_id = c.id and (v_at is null or m.created_at <= v_at) order by m.created_at desc limit case when v_at is null then 200 else 26 end)
    union all
    (select c.id, m.id, m.sender_id, m.body, m.deleted_at, m.created_at, false, c.locked_at is not null from public.messages m
      where m.conversation_id = c.id and m.created_at > v_at order by m.created_at limit 25)
  ) t order by 6;
end $$;

create function public.set_conversation_lock(p_conversation uuid, p_locked boolean, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required' using errcode = 'P0001'; end if;
  update public.conversations set locked_at = case when p_locked then now() end where id = p_conversation;
  if not found then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  perform private.log_audit(case when p_locked then 'conversation.locked' else 'conversation.unlocked' end, 'conversation', p_conversation::text, null, p_reason);
end $$;

-- ---------------------------------------------------------------------------
-- Notifications: preferences and push
-- ---------------------------------------------------------------------------
create function private.check_notification_preference() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.category not in ('account', 'verification', 'opportunities', 'applications', 'events', 'services', 'messages', 'organisations', 'guardian', 'talent', 'support', 'network') then
    raise exception 'Unknown notification category' using errcode = 'P0001';
  end if;
  if new.category in ('account', 'guardian') and not new.in_app then
    raise exception 'Account and family notifications stay on in SportFo, because they are about safety.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger notification_preferences_check before insert or update on public.notification_preferences
  for each row execute function private.check_notification_preference();

create function private.queue_push() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_devices where user_id = new.user_id)
    and not exists (select 1 from public.notification_preferences where user_id = new.user_id and category = new.category and not push) then
    -- Opening this link marks the notification read, then goes to its page.
    insert into public.push_outbox (notification_id, user_id, category, title, body, href)
    values (new.id, new.user_id, new.category, new.title, new.body, '/workspace/notifications/' || new.id);
  end if;
  return null;
end $$;
create trigger notifications_queue_push after insert on public.notifications for each row execute function private.queue_push();
revoke all on function private.check_notification_preference(), private.queue_push() from public, anon, authenticated;

-- A token belongs to whoever is signed in on that device now.
create function public.register_push_device(p_token text, p_platform text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_platform is null or p_platform not in ('ios', 'android', 'web') then raise exception 'Unknown platform' using errcode = 'P0001'; end if;
  if char_length(coalesce(p_token, '')) not between 8 and 4096 then raise exception 'Invalid device token' using errcode = 'P0001'; end if;
  insert into public.push_devices (token, user_id, platform) values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, last_seen = now();
  delete from public.push_devices where token in (
    select token from public.push_devices where user_id = auth.uid() order by last_seen desc, created_at desc offset 10);
end $$;

create function public.unregister_push_device(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_devices where token = p_token and user_id = (select auth.uid());
$$;

-- For the push sender (service role only). Claims are retried after five
-- minutes, up to five times, and never sent once they are a day old.
create function public.claim_push_batch(p_limit int default 100) returns table (
  id bigint, notification_id uuid, category text, title text, body text, href text, devices jsonb)
language sql security definer set search_path = '' as $$
  with picked as (
    select o.id from public.push_outbox o
    where o.sent_at is null and o.attempts < 5 and o.created_at > now() - interval '1 day'
      and (o.claimed_at is null or o.claimed_at < now() - interval '5 minutes')
    order by o.created_at limit least(greatest(p_limit, 1), 500) for update skip locked
  ), claimed as (
    update public.push_outbox o set claimed_at = now(), attempts = o.attempts + 1 from picked where o.id = picked.id returning o.*
  )
  select c.id, c.notification_id, c.category, c.title, c.body, c.href,
    coalesce((select jsonb_agg(jsonb_build_object('token', d.token, 'platform', d.platform)) from public.push_devices d where d.user_id = c.user_id), '[]'::jsonb)
  from claimed c;
$$;

create function public.finish_push(p_id bigint, p_error text default null, p_invalid_tokens text[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.push_outbox set sent_at = case when p_error is null then now() end, last_error = p_error where id = p_id;
  delete from public.push_devices where token = any (coalesce(p_invalid_tokens, '{}'));
end $$;

-- ---------------------------------------------------------------------------
-- Community feed RPCs
-- ---------------------------------------------------------------------------
create function public.create_post(p_kind text, p_body text, p_audience text, p_org uuid default null, p_as_org boolean default false,
  p_link_href text default null, p_link_title text default null, p_images jsonb default '[]', p_media_agreed boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid(); v_id uuid; v_img jsonb; v_pos int := 0; v_images jsonb := coalesce(p_images, '[]'::jsonb); v_minor boolean;
begin
  if v_me is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_kind is null or p_kind not in ('update', 'achievement', 'opportunity', 'event', 'support') then raise exception 'Choose what kind of post this is' using errcode = 'P0001'; end if;
  if p_audience is null or p_audience not in ('public', 'organisation', 'connections') then raise exception 'Choose who can see this post' using errcode = 'P0001'; end if;
  if jsonb_typeof(v_images) <> 'array' then raise exception 'Invalid photos' using errcode = 'P0001'; end if;
  if coalesce(trim(p_body), '') = '' then raise exception 'Write something first' using errcode = 'P0001'; end if;
  if char_length(p_body) > 3000 then raise exception 'Keep your post under 3,000 characters' using errcode = 'P0001'; end if;
  if (select value -> 'network' from public.app_settings where key = 'features') = 'false'::jsonb then
    raise exception 'The community feed is switched off at the moment.' using errcode = 'P0001';
  end if;

  v_minor := private.is_minor(v_me);
  if not private.has_consent(v_me, 'platform_participation') then
    raise exception 'A guardian needs to give consent for taking part on SportFo before you can post.' using errcode = 'P0001';
  end if;
  if v_minor and p_audience <> 'organisation' and not private.has_consent(v_me, 'profile_visibility') then
    raise exception 'A guardian needs to give consent for a visible profile before you can post beyond your organisation.' using errcode = 'P0001';
  end if;
  if p_as_org then
    if v_minor or not private.has_org_role(p_org, array['owner', 'admin', 'organiser']) then
      raise exception 'Only owners, admins and organisers can post for an organisation' using errcode = '42501';
    end if;
    if p_audience = 'connections' then raise exception 'Organisations post to everyone or to their own members' using errcode = 'P0001'; end if;
    if p_audience = 'public' and not private.is_org_verified(p_org) then
      raise exception 'Your organisation can post to everyone once SportFo has verified it. Until then, post to your members.' using errcode = 'P0001';
    end if;
  elsif p_audience = 'organisation' and not private.has_org_role(p_org) then
    raise exception 'Choose an organisation you belong to' using errcode = '42501';
  end if;

  if jsonb_array_length(v_images) > 4 then raise exception 'You can add up to 4 photos' using errcode = 'P0001'; end if;
  if jsonb_array_length(v_images) > 0 then
    if not coalesce(p_media_agreed, false) then
      raise exception 'Confirm that everyone who can be recognised in your photos agreed to them being shared' using errcode = 'P0001';
    end if;
    if not private.has_consent(v_me, 'media') then
      raise exception 'A guardian needs to give consent for photos before you can share them.' using errcode = 'P0001';
    end if;
  end if;
  if p_link_href is not null and p_link_href !~ '^/((opportunities|jobs|events|services|organisations|sports)|workspace/support)/[A-Za-z0-9-]+$' then
    raise exception 'Link to a page on SportFo, such as an event or opportunity' using errcode = 'P0001';
  end if;
  if (select count(*) from public.posts where author_id = v_me and source_type is null and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You''ve reached today''s limit of 20 posts. Please try again tomorrow.' using errcode = 'P0001';
  end if;

  insert into public.posts (author_id, org_id, kind, body, audience, audience_org_id, link_href, link_title, media_agreed)
  values (v_me, case when p_as_org then p_org end, p_kind, trim(p_body), p_audience, case when p_audience = 'organisation' then p_org end,
    p_link_href, case when p_link_href is not null then left(nullif(trim(p_link_title), ''), 200) end, jsonb_array_length(v_images) > 0)
  returning id into v_id;
  for v_img in select * from jsonb_array_elements(v_images) loop
    if split_part(v_img ->> 'path', '/', 1) <> v_me::text or not exists (
      select 1 from storage.objects where bucket_id = 'post-media' and name = v_img ->> 'path') then
      raise exception 'A photo didn''t finish uploading. Please add it again.' using errcode = 'P0001';
    end if;
    insert into public.post_images (post_id, path, alt, position) values (v_id, v_img ->> 'path', left(coalesce(trim(v_img ->> 'alt'), ''), 300), v_pos);
    v_pos := v_pos + 1;
  end loop;
  perform private.log_audit('post.created', 'post', v_id::text, case when p_as_org then p_org end, null,
    jsonb_build_object('audience', p_audience, 'photos', v_pos, 'media_agreed', v_pos > 0));
  return v_id;
exception when unique_violation then
  raise exception 'That photo is already used in another post' using errcode = 'P0001';
end $$;

-- Returns the photo paths the owner's client should now delete. Photos on
-- a reported post are kept, and the storage policy enforces the same.
create function public.delete_post(p_post uuid) returns text[]
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if not private.can_manage_post(p_post) then raise exception 'You can only delete your own posts' using errcode = '42501'; end if;
  update public.posts set status = 'deleted' where id = p_post and status <> 'deleted' returning org_id into v_org;
  if not found then return '{}'; end if;
  perform private.log_audit('post.deleted', 'post', p_post::text, v_org);
  return coalesce((select array_agg(path) from public.post_images where post_id = p_post and private.can_delete_post_media(path)), '{}');
end $$;

-- p_scope: all (everything the caller may see), following, mine.
create function public.get_feed(p_scope text default 'all', p_kind text default null, p_org uuid default null, p_author uuid default null,
  p_before timestamptz default null, p_before_id uuid default null, p_limit int default 20) returns table (
  id uuid, author_id uuid, org_id uuid, org_name text, org_slug text, org_verified boolean, kind text, body text, audience text, audience_org_name text,
  link_href text, link_title text, status text, removed_reason text, is_announcement boolean, created_at timestamptz, images jsonb,
  like_count int, comment_count int, liked boolean, is_following boolean, can_delete boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id), page as (
    select p.* from public.posts p, me
    where me.id is not null and p.status in ('published', 'removed')
      and (p.status = 'published' or (p.author_id = me.id and p_scope = 'mine'))
      and (p_before is null or (p.created_at, p.id) < (p_before, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
      and (p_kind is null or p.kind = p_kind) and (p_org is null or p.org_id = p_org)
      and (p_author is null or (p.author_id = p_author and p.org_id is null))
      and case p_scope when 'mine' then p.author_id = me.id and p.source_type is null
        when 'following' then
          (p.org_id is null and exists (select 1 from public.follows f where f.follower_id = me.id and f.followed_user_id = p.author_id))
          or (p.org_id is not null and (exists (select 1 from public.follows f where f.follower_id = me.id and f.followed_org_id = p.org_id) or private.has_org_role(p.org_id)))
        else true end
      and private.in_post_audience(p)
    order by p.created_at desc, p.id desc limit least(greatest(coalesce(p_limit, 20), 1), 51)
  )
  select p.id, p.author_id, p.org_id, o.name, o.slug, case when p.org_id is null then false else private.is_org_verified(p.org_id) end,
    p.kind, p.body, p.audience, ao.name, p.link_href, p.link_title, p.status, p.removed_reason, p.source_type is not null, p.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('path', i.path, 'alt', i.alt) order by i.position) from public.post_images i
      where i.post_id = p.id and private.can_read_post_media(i.path)), '[]'::jsonb),
    (select count(*)::int from public.post_likes l where l.post_id = p.id),
    (select count(*)::int from public.post_comments k where k.post_id = p.id and k.deleted_at is null),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = me.id),
    exists (select 1 from public.follows f where f.follower_id = me.id and (f.followed_org_id = p.org_id or (p.org_id is null and f.followed_user_id = p.author_id))),
    private.can_manage_post(p.id)
  from page p cross join me
  left join public.organisations o on o.id = p.org_id left join public.organisations ao on ao.id = p.audience_org_id
  order by p.created_at desc, p.id desc;
$$;

create function public.get_post(p_post uuid) returns table (
  id uuid, author_id uuid, org_id uuid, org_name text, org_slug text, org_verified boolean, kind text, body text, audience text, audience_org_name text,
  link_href text, link_title text, status text, removed_reason text, is_announcement boolean, created_at timestamptz, images jsonb,
  like_count int, comment_count int, liked boolean, is_following boolean, can_delete boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.author_id, p.org_id, o.name, o.slug, case when p.org_id is null then false else private.is_org_verified(p.org_id) end,
    p.kind, p.body, p.audience, ao.name, p.link_href, p.link_title, p.status, p.removed_reason, p.source_type is not null, p.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('path', i.path, 'alt', i.alt) order by i.position) from public.post_images i
      where i.post_id = p.id and private.can_read_post_media(i.path)), '[]'::jsonb),
    (select count(*)::int from public.post_likes l where l.post_id = p.id),
    (select count(*)::int from public.post_comments k where k.post_id = p.id and k.deleted_at is null),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = (select auth.uid())),
    exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and (f.followed_org_id = p.org_id or (p.org_id is null and f.followed_user_id = p.author_id))),
    p.status <> 'deleted' and private.can_manage_post(p.id)
  from public.posts p left join public.organisations o on o.id = p.org_id left join public.organisations ao on ao.id = p.audience_org_id
  where p.id = p_post and private.can_read_post(p.id);
$$;

-- Liking or commenting shows a member to the post's whole audience, so a
-- junior needs the same consent as posting to it.
create function private.assert_can_engage(p_post uuid) returns public.posts
language plpgsql stable security definer set search_path = '' as $$
declare p public.posts;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  select * into p from public.posts where id = p_post;
  if not found or p.status <> 'published' or not private.in_post_audience(p) then raise exception 'This post is no longer available' using errcode = 'P0002'; end if;
  if not private.has_consent(auth.uid(), 'platform_participation') then
    raise exception 'A guardian needs to give consent for taking part on SportFo before you can do this.' using errcode = 'P0001';
  end if;
  if p.audience <> 'organisation' and not private.has_consent(auth.uid(), 'profile_visibility') then
    raise exception 'A guardian needs to give consent for a visible profile before you can respond to posts outside your organisation.' using errcode = 'P0001';
  end if;
  return p;
end $$;
revoke all on function private.assert_can_engage(uuid) from public, anon, authenticated;

create function public.set_post_like(p_post uuid, p_liked boolean) returns int
language plpgsql security definer set search_path = '' as $$
begin
  if p_liked then
    perform private.assert_can_engage(p_post);
    insert into public.post_likes (post_id, user_id) values (p_post, auth.uid()) on conflict do nothing;
  else
    delete from public.post_likes where post_id = p_post and user_id = auth.uid();
    if not private.can_read_post(p_post) then return 0; end if;
  end if;
  return (select count(*) from public.post_likes where post_id = p_post);
end $$;

create function public.add_post_comment(p_post uuid, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare p public.posts; v_id uuid;
begin
  p := private.assert_can_engage(p_post);
  if coalesce(trim(p_body), '') = '' then raise exception 'Write a comment first' using errcode = 'P0001'; end if;
  if char_length(p_body) > 1000 then raise exception 'Keep your comment under 1,000 characters' using errcode = 'P0001'; end if;
  if (select count(*) from public.post_comments where author_id = auth.uid() and created_at > now() - interval '10 minutes') >= 20 then
    raise exception 'You''re commenting very quickly. Please wait a few minutes.' using errcode = 'P0001';
  end if;
  insert into public.post_comments (post_id, author_id, body) values (p_post, auth.uid(), trim(p_body)) returning id into v_id;
  if p.author_id is not null and p.author_id <> auth.uid() then
    perform private.notify_once(p.author_id, 'network', 'New comment on your post', left(nullif(p.body, ''), 100), '/workspace/network/posts/' || p.id);
  end if;
  return v_id;
end $$;

create function public.delete_post_comment(p_comment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare k public.post_comments;
begin
  select * into k from public.post_comments where id = p_comment for update;
  if not found or not (k.author_id = auth.uid() or private.can_manage_post(k.post_id) or private.has_platform_role('moderator')) then
    raise exception 'You can''t delete this comment' using errcode = '42501';
  end if;
  update public.post_comments set deleted_at = now(), deleted_by = auth.uid() where id = p_comment and deleted_at is null;
  if found then perform private.log_audit('comment.deleted', 'post', k.post_id::text, null, null, jsonb_build_object('comment_id', k.id, 'author_id', k.author_id)); end if;
end $$;

create function public.set_follow(p_follow boolean, p_user uuid default null, p_org uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if num_nonnulls(p_user, p_org) <> 1 then raise exception 'Choose who to follow' using errcode = 'P0001'; end if;
  if not p_follow then
    delete from public.follows where follower_id = v_me and (followed_user_id = p_user or followed_org_id = p_org);
    return;
  end if;
  if p_user = v_me then raise exception 'You can''t follow yourself' using errcode = 'P0001'; end if;
  if not private.has_consent(v_me, 'platform_participation') then
    raise exception 'A guardian needs to give consent for taking part on SportFo before you can follow people.' using errcode = 'P0001';
  end if;
  if p_user is not null then
    if not exists (select 1 from public.sportfo_users where user_id = p_user) or private.is_blocked_between(v_me, p_user) then
      raise exception 'You can''t follow this member' using errcode = 'P0002';
    end if;
    if not private.has_consent(p_user, 'profile_visibility') then
      raise exception 'This junior member can''t be followed until a guardian gives consent for a visible profile.' using errcode = 'P0001';
    end if;
    -- Being seen as someone's follower shows who you are.
    if not private.has_consent(v_me, 'profile_visibility') then
      raise exception 'A guardian needs to give consent for a visible profile before you can follow members.' using errcode = 'P0001';
    end if;
  elsif not exists (select 1 from public.organisations where id = p_org and status = 'active' and is_public) then
    raise exception 'Organisation not found' using errcode = 'P0002';
  end if;
  if (select count(*) from public.follows where follower_id = v_me and created_at > now() - interval '1 day') >= 100 then
    raise exception 'You''ve followed a lot of people today. Please try again tomorrow.' using errcode = 'P0001';
  end if;
  insert into public.follows (follower_id, followed_user_id, followed_org_id) values (v_me, p_user, p_org) on conflict do nothing;
  if found and p_user is not null then
    perform private.notify_once(p_user, 'network', 'You have a new follower', null, '/workspace/network/following?tab=followers');
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Moderation decisions, and announcing approved listings in the feed
-- ---------------------------------------------------------------------------
create function private.apply_post_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status = new.status then return null; end if;
  if new.entity_type = 'post' then
    if new.status in ('removed', 'rejected') then
      update public.posts set status = 'removed', removed_reason = new.reason where id = new.entity_id and status = 'published';
    elsif new.status = 'approved' then
      update public.posts set status = 'published', removed_reason = null where id = new.entity_id and status = 'removed';
    end if;
  elsif new.entity_type in ('opportunity', 'job', 'event', 'support_programme') and new.org_id is not null then
    if new.status = 'approved' and new.href ~ '^/((opportunities|jobs|events|services|organisations|sports)|workspace/support)/[A-Za-z0-9-]+$' then
      insert into public.posts (author_id, org_id, kind, audience, link_href, link_title, source_type, source_id)
      values (new.submitted_by, new.org_id, case new.entity_type when 'event' then 'event' when 'support_programme' then 'support' else 'opportunity' end,
        'public', new.href, left(new.title, 200), new.entity_type, new.entity_id)
      on conflict (source_type, source_id) do update set status = case when posts.status = 'removed' then 'published' else posts.status end,
        link_href = excluded.link_href, link_title = excluded.link_title;
    else
      -- Rejected, removed, or back in review after an edit: the listing
      -- isn't public, so neither is its announcement.
      update public.posts set status = 'removed', removed_reason = new.reason
      where source_type = new.entity_type and source_id = new.entity_id and status = 'published';
    end if;
  end if;
  return null;
end $$;
revoke all on function private.apply_post_review() from public, anon, authenticated;
create trigger review_queue_posts after insert or update of status on public.review_queue
  for each row execute function private.apply_post_review();

-- ---------------------------------------------------------------------------
-- Grants and policies
-- ---------------------------------------------------------------------------
revoke all on function public.open_conversation(uuid, text, uuid), public.get_message_contacts(uuid), public.get_inbox(timestamptz, int, uuid),
  public.get_messages(uuid, timestamptz, int), public.send_message(uuid, uuid, text, uuid[]), public.delete_message(uuid),
  public.mark_conversation_read(uuid), public.get_attachment_path(uuid), public.block_member(uuid), public.unblock_member(uuid),
  public.get_reported_messages(uuid), public.set_conversation_lock(uuid, boolean, text), public.register_push_device(text, text),
  public.unregister_push_device(text), public.claim_push_batch(int), public.finish_push(bigint, text, text[]),
  public.create_post(text, text, text, uuid, boolean, text, text, jsonb, boolean), public.delete_post(uuid),
  public.get_feed(text, text, uuid, uuid, timestamptz, uuid, int), public.get_post(uuid), public.set_post_like(uuid, boolean),
  public.add_post_comment(uuid, text), public.delete_post_comment(uuid), public.set_follow(boolean, uuid, uuid) from public, anon, authenticated;
grant execute on function public.open_conversation(uuid, text, uuid), public.get_message_contacts(uuid), public.get_inbox(timestamptz, int, uuid),
  public.get_messages(uuid, timestamptz, int), public.send_message(uuid, uuid, text, uuid[]), public.delete_message(uuid),
  public.mark_conversation_read(uuid), public.get_attachment_path(uuid), public.block_member(uuid), public.unblock_member(uuid),
  public.get_reported_messages(uuid), public.set_conversation_lock(uuid, boolean, text), public.register_push_device(text, text),
  public.unregister_push_device(text), public.create_post(text, text, text, uuid, boolean, text, text, jsonb, boolean), public.delete_post(uuid),
  public.get_feed(text, text, uuid, uuid, timestamptz, uuid, int), public.get_post(uuid), public.set_post_like(uuid, boolean),
  public.add_post_comment(uuid, text), public.delete_post_comment(uuid), public.set_follow(boolean, uuid, uuid) to authenticated;
grant execute on function public.claim_push_batch(int), public.finish_push(bigint, text, text[]) to service_role;

grant select on public.conversations, public.member_blocks, public.push_devices, public.posts, public.post_comments, public.follows to authenticated;

create policy "participants and guardians" on public.conversations for select to authenticated using (private.can_read_conversation(id));
create policy "own blocks" on public.member_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "own devices" on public.push_devices for select to authenticated using (user_id = (select auth.uid()));
create policy "in audience" on public.posts for select to authenticated using (private.can_read_post(id));
create policy "comments on readable posts" on public.post_comments for select to authenticated
  using (deleted_at is null and private.can_read_post(post_id));
create policy "own follows and followers" on public.follows for select to authenticated
  using ((select auth.uid()) in (follower_id, followed_user_id));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "post media upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text and private.has_consent((select auth.uid()), 'media'));
create policy "post media read permitted" on storage.objects for select to authenticated
  using (bucket_id = 'post-media' and private.can_read_post_media(name));
create policy "post media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and private.can_delete_post_media(name));
