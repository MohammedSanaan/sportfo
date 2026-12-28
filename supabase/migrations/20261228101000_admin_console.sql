-- Verification follow-up for members, and the staff console: verification
-- and publishing queues, reports, roles, taxonomy, audit, support access
-- and settings. Every write below goes through an RPC that checks the
-- caller, and records who did what and why in audit_events.

-- ---------------------------------------------------------------------------
-- Settings used by the console
-- ---------------------------------------------------------------------------
insert into public.app_settings (key, value, description, is_public) values
  ('verification_sla_days', '3', 'Days a verification request may wait before the queue marks it overdue.', false),
  ('review_sla_days', '2', 'Days a listing may wait for a publishing decision before it is overdue.', false),
  ('urgent_report_sla_hours', '24', 'Hours an urgent report may stay open before it is overdue.', false),
  ('support_session_max_minutes', '60', 'Longest time a support agent may open a member''s account details for.', false)
on conflict (key) do nothing;

create function private.setting_int(p_key text, p_default integer) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select (value #>> '{}')::integer from public.app_settings
    where key = p_key and jsonb_typeof(value) = 'number'), p_default);
$$;

create function private.require_reason(p_reason text, p_min integer default 3) returns text
language plpgsql immutable set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_reason, ''))) < p_min then
    raise exception 'Please give a reason' using errcode = 'P0001';
  end if;
  if char_length(p_reason) > 2000 then
    raise exception 'Please keep the reason under 2,000 characters' using errcode = 'P0001';
  end if;
  return trim(p_reason);
end $$;

create function private.staff_member_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select nullif(trim(full_name), '') from public.athlete_profiles where user_id = p_user),
    (select nullif(trim(display_name), '') from public.registrations where user_id = p_user and display_name is not null
      order by registered_at desc nulls last limit 1));
$$;

create function private.is_staff_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sportfo_users where user_id = p_user and is_admin)
    or exists (select 1 from public.platform_roles where user_id = p_user and role in ('moderator', 'reviewer', 'support')
      and (expires_at is null or expires_at > now()));
$$;

-- ---------------------------------------------------------------------------
-- Member side of verification
-- ---------------------------------------------------------------------------
create function private.check_own_evidence(p_paths text[]) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare v_paths text[];
begin
  select coalesce(array_agg(distinct p), '{}') into v_paths from unnest(coalesce(p_paths, '{}')) p where p <> '';
  if cardinality(v_paths) > 10 then
    raise exception 'Attach up to 10 documents' using errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(v_paths) p where not exists (
    select 1 from public.member_documents d where d.path = p and d.user_id = auth.uid())) then
    raise exception 'Evidence must be a document you added to your own documents' using errcode = '42501';
  end if;
  return v_paths;
end $$;

create function public.submit_claim(p_subject_type text, p_title text, p_statement text default null, p_evidence_paths text[] default '{}') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_paths text[]; v_subject text; v_title text := trim(coalesce(p_title, ''));
begin
  if v_user is null then raise exception 'Not authenticated' using errcode = '28000'; end if;
  if p_subject_type is null or p_subject_type not in ('identity', 'qualification') then
    raise exception 'Choose what you want verified' using errcode = 'P0001';
  end if;
  if not private.has_consent(v_user, 'platform_participation') then
    raise exception 'A parent or guardian needs to give consent before you can ask for verification' using errcode = 'P0001';
  end if;
  if char_length(v_title) not between 2 and 200 then
    raise exception 'Give the claim a title of 2 to 200 characters' using errcode = 'P0001';
  end if;
  if char_length(p_statement) > 4000 then raise exception 'Please keep the details under 4,000 characters' using errcode = 'P0001'; end if;
  v_paths := private.check_own_evidence(p_evidence_paths);
  if cardinality(v_paths) = 0 then raise exception 'Attach at least one document as evidence' using errcode = 'P0001'; end if;
  -- Serialises two submissions of the same claim from two tabs.
  perform pg_advisory_xact_lock(hashtextextended('claim:' || v_user::text, 0));
  if exists (select 1 from public.verification_requests
    where requester_id = v_user and subject_type = p_subject_type
      -- Other modules file identity checks under their own subject ids.
      and case when p_subject_type = 'identity' then subject_id = v_user::text else lower(title) = lower(v_title) end
      and (status in ('submitted', 'under_review', 'clarification')
        or (status = 'verified' and (expires_at is null or expires_at >= current_date)))) then
    raise exception 'This is already verified or being reviewed' using errcode = 'P0001';
  end if;
  v_subject := case when p_subject_type = 'identity' then v_user::text else gen_random_uuid()::text end;
  return private.submit_verification(p_subject_type, v_subject, v_title, nullif(trim(p_statement), ''), v_paths);
end $$;

create function public.respond_to_clarification(p_request_id uuid, p_response text, p_evidence_paths text[] default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare v public.verification_requests; v_new text[]; v_all text[];
begin
  select * into v from public.verification_requests where id = p_request_id and requester_id = auth.uid() for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if v.status <> 'clarification' then raise exception 'This request isn''t waiting for more information' using errcode = 'P0001'; end if;
  if char_length(trim(coalesce(p_response, ''))) < 3 then raise exception 'Write a short reply for the reviewer' using errcode = 'P0001'; end if;
  if char_length(p_response) > 4000 then raise exception 'Please keep the reply under 4,000 characters' using errcode = 'P0001'; end if;
  v_new := private.check_own_evidence(p_evidence_paths);
  select array_agg(distinct p) into v_all from unnest(v.evidence_paths || v_new) p;
  if cardinality(v_all) > 20 then raise exception 'This request already has the most documents it can hold' using errcode = 'P0001'; end if;
  update public.verification_requests set status = 'submitted', evidence_paths = coalesce(v_all, '{}') where id = v.id;
  insert into public.verification_events (request_id, actor_id, from_status, to_status, note)
  values (v.id, auth.uid(), v.status, 'submitted', trim(p_response));
  perform private.log_audit('verification.clarified', v.subject_type, v.subject_id, v.org_id, null,
    jsonb_build_object('request_id', v.id, 'evidence_added', to_jsonb(v_new)));
  perform private.notify(v.assigned_to, 'verification', 'Reply received: ' || v.title, null, '/admin/verification/' || v.id);
end $$;

create function public.withdraw_verification(p_request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.verification_requests;
begin
  select * into v from public.verification_requests where id = p_request_id and requester_id = auth.uid() for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if v.status not in ('submitted', 'under_review', 'clarification') then
    raise exception 'This request has already been decided' using errcode = 'P0001';
  end if;
  update public.verification_requests set status = 'withdrawn' where id = v.id;
  insert into public.verification_events (request_id, actor_id, from_status, to_status) values (v.id, auth.uid(), v.status, 'withdrawn');
  perform private.log_audit('verification.withdrawn', v.subject_type, v.subject_id, v.org_id, null, jsonb_build_object('request_id', v.id));
end $$;

-- ---------------------------------------------------------------------------
-- Verification queue
-- ---------------------------------------------------------------------------
-- Someone who works for an organisation must not decide its claims.
create function private.block_conflicted_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.org_id is not null and new.status in ('under_review', 'clarification', 'verified', 'rejected', 'revoked')
    and not private.is_admin()
    and exists (select 1 from public.organisation_members where org_id = new.org_id and user_id = auth.uid() and status = 'active') then
    raise exception 'You belong to this organisation, so someone else needs to review it' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger verification_requests_conflict before update of status on public.verification_requests
  for each row when (old.status is distinct from new.status) execute function private.block_conflicted_review();

-- Moves verified claims past their expiry date to expired. Run by the
-- queue page, and daily where pg_cron is installed.
create function private.expire_verifications() returns integer
language plpgsql security definer set search_path = '' as $$
declare v public.verification_requests; n integer := 0;
begin
  for v in select * from public.verification_requests
    where status = 'verified' and expires_at < current_date order by expires_at limit 200 for update skip locked
  loop
    update public.verification_requests set status = 'expired' where id = v.id;
    insert into public.verification_events (request_id, from_status, to_status) values (v.id, 'verified', 'expired');
    insert into public.audit_events (action, entity_type, entity_id, org_id, metadata)
    values ('verification.expired', v.subject_type, v.subject_id, v.org_id, jsonb_build_object('request_id', v.id, 'automatic', true));
    perform private.notify(v.requester_id, 'verification', 'Expired: ' || v.title, 'Submit it again with current evidence to renew it.', '/workspace/verification');
    n := n + 1;
  end loop;
  return n;
end $$;

create function public.sweep_expired_verifications() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_platform_role('reviewer') then raise exception 'Not permitted' using errcode = '42501'; end if;
  return private.expire_verifications();
end $$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('expire-verifications', '30 19 * * *', 'select private.expire_verifications()');
  end if;
end $$;

create function public.assign_verification(p_request_id uuid, p_assign boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.verification_requests;
begin
  if not private.has_platform_role('reviewer') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into v from public.verification_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if v.requester_id = auth.uid() then raise exception 'You cannot review your own request' using errcode = '42501'; end if;
  if v.status not in ('submitted', 'under_review', 'clarification') then raise exception 'This request has already been decided' using errcode = 'P0001'; end if;
  if not p_assign and v.assigned_to is distinct from auth.uid() then raise exception 'This request isn''t assigned to you' using errcode = 'P0001'; end if;
  update public.verification_requests set assigned_to = case when p_assign then auth.uid() end where id = v.id;
  perform private.log_audit(case when p_assign then 'verification.assigned' else 'verification.released' end, v.subject_type, v.subject_id, v.org_id, null,
    jsonb_build_object('request_id', v.id, 'previous', v.assigned_to));
end $$;

-- What a reviewer needs to compare with the evidence. Opening it is
-- recorded (at most hourly per reviewer) because it shows real names.
create function public.verification_subject(p_request_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.verification_requests; v_guardian jsonb;
begin
  if not private.has_platform_role('reviewer') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into v from public.verification_requests where id = p_request_id;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.audit_events where actor_id = auth.uid() and action = 'verification.opened'
    and entity_type = 'verification_request' and entity_id = v.id::text and created_at > now() - interval '1 hour') then
    perform private.log_audit('verification.opened', 'verification_request', v.id::text, v.org_id);
  end if;
  if v.subject_type = 'guardian' then
    select jsonb_build_object('child_name', private.staff_member_name(l.child_user_id), 'guardian_name', private.staff_member_name(l.guardian_user_id),
      'relationship', l.relationship, 'child_date_of_birth', (select date_of_birth from public.athlete_profiles where user_id = l.child_user_id))
    into v_guardian from public.guardian_links l where l.id::text = v.subject_id;
  end if;
  return jsonb_build_object(
    'name', private.staff_member_name(v.requester_id),
    'sportfo_id', (select sportfo_id from public.sportfo_users where user_id = v.requester_id),
    'date_of_birth', (select date_of_birth from public.athlete_profiles where user_id = v.requester_id),
    'is_minor', private.is_minor(v.requester_id),
    'member_since', (select created_at from auth.users where id = v.requester_id),
    'registrations', coalesce((select jsonb_agg(registration_type) from public.registrations where user_id = v.requester_id and status in ('submitted', 'verified')), '[]'::jsonb),
    'guardian', v_guardian,
    'organisation', (select jsonb_build_object('id', o.id, 'name', o.name, 'slug', o.slug, 'kind', o.kind, 'city', o.city, 'state', o.state, 'website', o.website,
        'representative_name', p.representative_name, 'representative_role', p.representative_role, 'contact_email', p.contact_email,
        'contact_phone', p.contact_phone, 'registration_number', p.registration_number, 'address', p.address)
      from public.organisations o left join public.organisation_private p on p.org_id = o.id where o.id = v.org_id),
    'earlier_requests', (select count(*) from public.verification_requests where subject_type = v.subject_type and subject_id = v.subject_id and id <> v.id));
end $$;

-- ---------------------------------------------------------------------------
-- Reports, organisation and member suspension
-- ---------------------------------------------------------------------------
alter table public.content_reports add column is_safeguarding boolean generated always as (category = 'safeguarding') stored;
create index content_reports_triage_idx on public.content_reports (is_safeguarding desc, priority desc, created_at) where status in ('open', 'investigating');

create function private.escalate_urgent_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(s.user_id, 'account',
    case when new.category = 'safeguarding' then 'Safeguarding report needs review' else 'Urgent report needs review' end,
    null, '/admin/reports/' || new.id)
  from (select user_id from public.platform_roles where role = 'moderator' and (expires_at is null or expires_at > now())
    union select user_id from public.sportfo_users where is_admin) s;
  return null;
end $$;
create trigger content_reports_escalate after insert on public.content_reports
  for each row when (new.priority = 'urgent') execute function private.escalate_urgent_report();

create function private.try_uuid(p_value text) returns uuid
language sql immutable set search_path = '' as $$
  select case when p_value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p_value::uuid end;
$$;

create function private.report_organisation(r public.content_reports) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when r.entity_type = 'organisation' then (select id from public.organisations where id = private.try_uuid(r.entity_id))
    else (select org_id from public.review_queue where entity_type = r.entity_type and entity_id = private.try_uuid(r.entity_id)) end;
$$;

create function private.report_member(r public.content_reports) returns uuid
language sql stable security definer set search_path = '' as $$
  select case when r.entity_type = 'member' then (select user_id from public.sportfo_users where user_id = private.try_uuid(r.entity_id))
    else (select submitted_by from public.review_queue where entity_type = r.entity_type and entity_id = private.try_uuid(r.entity_id)) end;
$$;

create function private.set_org_status(p_org uuid, p_status text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.organisations;
begin
  select * into o from public.organisations where id = p_org for update;
  if not found then raise exception 'Organisation not found' using errcode = 'P0002'; end if;
  if o.status = p_status then return; end if;
  if o.status = 'archived' then raise exception 'This organisation has been archived' using errcode = 'P0001'; end if;
  update public.organisations set status = p_status where id = p_org;
  perform private.log_audit(case when p_status = 'suspended' then 'organisation.suspended' else 'organisation.reinstated' end, 'organisation', p_org::text, p_org, p_reason);
  perform private.notify_org(p_org, array['owner', 'admin'], 'organisations',
    case when p_status = 'suspended' then o.name || ' has been suspended' else o.name || ' is active again' end, p_reason, '/workspace/organisations');
end $$;

create function public.set_organisation_status(p_org uuid, p_status text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('active', 'suspended') then raise exception 'Unknown status' using errcode = 'P0001'; end if;
  perform private.set_org_status(p_org, p_status, private.require_reason(p_reason));
end $$;

-- Suspending signs the member out everywhere and stops them signing in:
-- Supabase Auth refuses new sessions while banned_until is in the future.
create function public.set_member_suspension(p_user uuid, p_days integer, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_reason text; v_until timestamptz;
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'You cannot suspend your own account' using errcode = '42501'; end if;
  if exists (select 1 from public.sportfo_users where user_id = p_user and is_admin) then
    raise exception 'Remove this person''s administrator access first' using errcode = 'P0001';
  end if;
  if private.is_staff_account(p_user) and not private.is_admin() then
    raise exception 'Only an administrator can suspend a staff account' using errcode = '42501';
  end if;
  v_reason := private.require_reason(p_reason);
  if p_days is null or p_days not between 0 and 36500 then raise exception 'Choose how long the suspension lasts' using errcode = 'P0001'; end if;
  -- 0 lifts the suspension.
  v_until := case when p_days > 0 then now() + make_interval(days => p_days) end;
  update auth.users set banned_until = v_until where id = p_user;
  if not found then raise exception 'Member not found' using errcode = 'P0002'; end if;
  if v_until is not null then delete from auth.sessions where user_id = p_user; end if;
  perform private.log_audit(case when v_until is null then 'member.reinstated' else 'member.suspended' end, 'member', p_user::text, null, v_reason,
    jsonb_build_object('until', v_until));
  perform private.notify(p_user, 'account', case when v_until is null then 'Your account is active again' else 'Your account was suspended' end, v_reason);
end $$;

create function private.lock_report(p_report_id uuid) returns public.content_reports
language plpgsql security definer set search_path = '' as $$
declare r public.content_reports;
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into r from public.content_reports where id = p_report_id for update;
  if not found then raise exception 'Report not found' using errcode = 'P0002'; end if;
  if private.report_member(r) = auth.uid() then
    raise exception 'This report is about you, so someone else needs to handle it' using errcode = '42501';
  end if;
  return r;
end $$;

create function public.triage_report(p_report_id uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.content_reports := private.lock_report(p_report_id);
begin
  if p_action = 'reopen' then
    if r.status not in ('actioned', 'dismissed') then raise exception 'This report is still open' using errcode = 'P0001'; end if;
    update public.content_reports set status = 'investigating', assigned_to = auth.uid(), resolved_at = null where id = r.id;
  elsif r.status not in ('open', 'investigating') then
    raise exception 'This report has already been resolved' using errcode = 'P0001';
  elsif p_action = 'assign' then
    update public.content_reports set assigned_to = auth.uid() where id = r.id;
  elsif p_action = 'release' then
    if r.assigned_to is distinct from auth.uid() then raise exception 'This report isn''t assigned to you' using errcode = 'P0001'; end if;
    update public.content_reports set assigned_to = null where id = r.id;
  elsif p_action = 'investigate' then
    update public.content_reports set status = 'investigating', assigned_to = coalesce(assigned_to, auth.uid()) where id = r.id;
  else
    raise exception 'Unknown action' using errcode = 'P0001';
  end if;
  perform private.log_audit('report.' || case p_action when 'assign' then 'assigned' when 'release' then 'released' when 'investigate' then 'investigating' else 'reopened' end,
    'report', r.id::text, null, null, jsonb_build_object('about', r.entity_type, 'about_id', r.entity_id, 'previous_resolution', r.resolution));
end $$;

create function public.resolve_report(p_report_id uuid, p_outcome text, p_resolution text,
  p_take_down boolean default false, p_suspend_organisation boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.content_reports := private.lock_report(p_report_id); q public.review_queue; v_reason text; v_org uuid; v_entity uuid; v_author uuid;
begin
  if r.status not in ('open', 'investigating') then raise exception 'This report has already been resolved' using errcode = 'P0001'; end if;
  if p_outcome is null or p_outcome not in ('actioned', 'dismissed') then raise exception 'Choose an outcome' using errcode = 'P0001'; end if;
  if p_outcome = 'dismissed' and (p_take_down or p_suspend_organisation) then
    raise exception 'A dismissed report can''t remove content or suspend an organisation' using errcode = 'P0001';
  end if;
  v_reason := private.require_reason(p_resolution);

  if p_take_down then
    v_entity := private.try_uuid(r.entity_id);
    if r.entity_type not in ('opportunity', 'job', 'event', 'service', 'support_programme', 'post', 'feedback') or v_entity is null then
      raise exception 'This kind of report has no published item to remove' using errcode = 'P0001';
    end if;
    -- Items that went live without a review have no queue row yet. Adding
    -- one lets the owning module's trigger take the item down as usual.
    if r.entity_type = 'post' and to_regclass('public.posts') is not null then
      execute 'select author_id from public.posts where id = $1' into v_author using v_entity;
    end if;
    insert into public.review_queue (entity_type, entity_id, title, status, submitted_by)
    values (r.entity_type, v_entity, 'Reported ' || replace(r.entity_type, '_', ' '), 'approved', v_author)
    on conflict (entity_type, entity_id) do nothing;
    select * into q from public.review_queue where entity_type = r.entity_type and entity_id = v_entity;
    if q.status <> 'removed' then
      perform public.decide_review(q.id, 'removed', v_reason);
    end if;
  end if;

  if p_suspend_organisation then
    v_org := private.report_organisation(r);
    if v_org is null then raise exception 'This report isn''t linked to an organisation' using errcode = 'P0001'; end if;
    perform private.set_org_status(v_org, 'suspended', v_reason);
  end if;

  update public.content_reports set status = p_outcome, resolution = v_reason, resolved_at = now(),
    assigned_to = coalesce(assigned_to, auth.uid()) where id = r.id;
  perform private.log_audit('report.' || p_outcome, 'report', r.id::text, v_org, v_reason, jsonb_build_object(
    'about', r.entity_type, 'about_id', r.entity_id, 'category', r.category, 'taken_down', p_take_down, 'organisation_suspended', p_suspend_organisation));
  perform private.notify(r.reporter_id, 'account', 'We reviewed your report',
    case when p_outcome = 'actioned' then 'Thank you. We took action on what you reported.'
      else 'Thank you. We looked into it and didn''t find a breach of our rules.' end);
end $$;

-- Everything a moderator needs beside the report itself.
create function public.report_context(p_report_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.content_reports; v_org uuid; v_member uuid;
begin
  if not private.has_platform_role('moderator') then raise exception 'Not permitted' using errcode = '42501'; end if;
  select * into r from public.content_reports where id = p_report_id;
  if not found then raise exception 'Report not found' using errcode = 'P0002'; end if;
  v_org := private.report_organisation(r);
  v_member := private.report_member(r);
  if not exists (select 1 from public.audit_events where actor_id = auth.uid() and action = 'report.opened'
    and entity_type = 'report' and entity_id = r.id::text and created_at > now() - interval '1 hour') then
    perform private.log_audit('report.opened', 'report', r.id::text);
  end if;
  return jsonb_build_object(
    'item', (select jsonb_build_object('title', title, 'href', href, 'status', status) from public.review_queue
      where entity_type = r.entity_type and entity_id = private.try_uuid(r.entity_id)),
    'organisation', (select jsonb_build_object('id', id, 'name', name, 'slug', slug, 'status', status) from public.organisations where id = v_org),
    'member', (select jsonb_build_object('id', u.user_id, 'name', private.staff_member_name(u.user_id), 'sportfo_id', u.sportfo_id, 'is_minor', private.is_minor(u.user_id),
        'is_staff', private.is_staff_account(u.user_id),
        'suspended_until', (select banned_until from auth.users a where a.id = u.user_id and a.banned_until > now()))
      from public.sportfo_users u where u.user_id = v_member),
    'other_reports', (select count(*) from public.content_reports where entity_type = r.entity_type and entity_id = r.entity_id and id <> r.id));
end $$;

-- ---------------------------------------------------------------------------
-- Roles (administrators only)
-- ---------------------------------------------------------------------------
create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only an administrator can do this' using errcode = '42501'; end if;
end $$;

create function private.like_pattern(p_text text) returns text
language sql immutable set search_path = '' as $$
  select '%' || replace(replace(replace(trim(coalesce(p_text, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

create function public.admin_search_members(p_query text) returns table (user_id uuid, sportfo_id text, display_name text, registrations text[], is_admin boolean, roles jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare v_query text := trim(coalesce(p_query, '')); v_like text := private.like_pattern(p_query);
begin
  perform private.require_admin();
  if char_length(v_query) < 2 then return; end if;
  return query
  select u.user_id, u.sportfo_id, coalesce(private.staff_member_name(u.user_id), 'SportFo member'),
    coalesce((select array_agg(g.registration_type order by g.registered_at) from public.registrations g where g.user_id = u.user_id and g.status in ('submitted', 'verified')), '{}'),
    u.is_admin,
    coalesce((select jsonb_agg(jsonb_build_object('role', p.role, 'expires_at', p.expires_at) order by p.role) from public.platform_roles p where p.user_id = u.user_id), '[]'::jsonb)
  from public.sportfo_users u
  where u.sportfo_id ilike v_like
    or exists (select 1 from public.athlete_profiles a where a.user_id = u.user_id and a.full_name ilike v_like)
    or exists (select 1 from public.registrations g where g.user_id = u.user_id and g.display_name ilike v_like)
  order by (upper(u.sportfo_id) = upper(v_query)) desc, u.created_at desc
  limit 20;
end $$;

create function public.admin_list_staff() returns table (user_id uuid, sportfo_id text, display_name text, is_admin boolean, roles jsonb, last_action_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return query
  select u.user_id, u.sportfo_id, coalesce(private.staff_member_name(u.user_id), 'SportFo member'), u.is_admin,
    coalesce((select jsonb_agg(jsonb_build_object('role', p.role, 'expires_at', p.expires_at) order by p.role)
      from public.platform_roles p where p.user_id = u.user_id), '[]'::jsonb),
    (select max(e.created_at) from public.audit_events e where e.actor_id = u.user_id)
  from public.sportfo_users u
  where u.is_admin or exists (select 1 from public.platform_roles p where p.user_id = u.user_id)
  order by u.is_admin desc, 3
  limit 500;
end $$;

create function public.admin_set_role(p_user uuid, p_role text, p_grant boolean, p_reason text, p_expires_at timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_reason text; v_label text;
begin
  perform private.require_admin();
  if p_user = auth.uid() then raise exception 'You can''t change your own access. Ask another administrator.' using errcode = '42501'; end if;
  if p_grant is null or p_role is null or p_role not in ('admin', 'moderator', 'reviewer', 'support', 'assessor', 'scout') then
    raise exception 'Unknown role' using errcode = 'P0001';
  end if;
  v_reason := private.require_reason(p_reason);
  if p_expires_at is not null and p_expires_at <= now() then raise exception 'The end date must be in the future' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.sportfo_users where user_id = p_user) then raise exception 'Member not found' using errcode = 'P0002'; end if;
  if p_grant and private.is_minor(p_user) then raise exception 'Staff roles are for adults only' using errcode = 'P0001'; end if;
  v_label := case p_role when 'admin' then 'administrator' when 'support' then 'support agent' else p_role end;

  if p_role = 'admin' then
    if p_grant and p_expires_at is not null then raise exception 'Administrator access can''t have an end date. Remove it when it''s no longer needed.' using errcode = 'P0001'; end if;
    -- Two admins removing each other at the same moment would otherwise
    -- both pass the check and leave nobody in charge.
    perform pg_advisory_xact_lock(hashtextextended('platform-admins', 0));
    perform private.require_admin();
    if not p_grant and not exists (select 1 from public.sportfo_users where is_admin and user_id <> p_user) then
      raise exception 'SportFo needs at least one administrator' using errcode = 'P0001';
    end if;
    update public.sportfo_users set is_admin = p_grant where user_id = p_user and is_admin is distinct from p_grant;
    if not found then raise exception 'Nothing to change' using errcode = 'P0001'; end if;
  elsif p_grant then
    insert into public.platform_roles (user_id, role, granted_by, expires_at) values (p_user, p_role, auth.uid(), p_expires_at)
    on conflict (user_id, role) do update set granted_by = excluded.granted_by, expires_at = excluded.expires_at, created_at = now();
  else
    delete from public.platform_roles where user_id = p_user and role = p_role;
    if not found then raise exception 'This person doesn''t have that role' using errcode = 'P0001'; end if;
  end if;
  perform private.log_audit(case when p_grant then 'role.granted' else 'role.revoked' end, 'member', p_user::text, null, v_reason,
    jsonb_build_object('role', p_role, 'expires_at', p_expires_at));
  perform private.notify(p_user, 'account', case when p_grant then 'You now have ' || v_label || ' access' else 'Your ' || v_label || ' access was removed' end, v_reason);
end $$;

-- ---------------------------------------------------------------------------
-- Taxonomy
-- ---------------------------------------------------------------------------
create table public.taxonomy_sports (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  categories text[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index taxonomy_sports_name_idx on public.taxonomy_sports (lower(name));
create table public.taxonomy_disciplines (
  id uuid primary key default gen_random_uuid(),
  sport_id uuid not null references public.taxonomy_sports (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index taxonomy_disciplines_name_idx on public.taxonomy_disciplines (sport_id, lower(name));
create trigger taxonomy_sports_set_updated_at before update on public.taxonomy_sports for each row execute function public.set_updated_at();
create trigger taxonomy_disciplines_set_updated_at before update on public.taxonomy_disciplines for each row execute function public.set_updated_at();

create function public.admin_save_sport(p_name text, p_categories text[], p_is_active boolean default true, p_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_before jsonb; v_name text := trim(coalesce(p_name, '')); v_categories text[]; v_active boolean := coalesce(p_is_active, true);
begin
  perform private.require_admin();
  if char_length(v_name) not between 2 and 80 then raise exception 'Give the sport a name of 2 to 80 characters' using errcode = 'P0001'; end if;
  select coalesce(array_agg(distinct trim(c)), '{}') into v_categories from unnest(coalesce(p_categories, '{}')) c where trim(c) <> '';
  if exists (select 1 from unnest(v_categories) c where char_length(c) > 60) then raise exception 'Keep category names under 60 characters' using errcode = 'P0001'; end if;
  if p_id is null then
    insert into public.taxonomy_sports (name, categories, is_active) values (v_name, v_categories, v_active) returning id into v_id;
  else
    select id, jsonb_build_object('name', name, 'categories', categories, 'is_active', is_active) into v_id, v_before
    from public.taxonomy_sports where id = p_id for update;
    if not found then raise exception 'Sport not found' using errcode = 'P0002'; end if;
    update public.taxonomy_sports set name = v_name, categories = v_categories, is_active = v_active where id = p_id;
  end if;
  perform private.log_audit(case when p_id is null then 'taxonomy.sport_added' else 'taxonomy.sport_changed' end, 'sport', v_id::text, null, null,
    jsonb_build_object('before', v_before, 'after', jsonb_build_object('name', v_name, 'categories', v_categories, 'is_active', v_active)));
  return v_id;
exception when unique_violation then
  raise exception 'That sport is already on the list' using errcode = 'P0001';
end $$;

create function public.admin_save_discipline(p_sport_id uuid, p_name text, p_is_active boolean default true, p_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_before jsonb; v_name text := trim(coalesce(p_name, '')); v_active boolean := coalesce(p_is_active, true);
begin
  perform private.require_admin();
  if char_length(v_name) not between 1 and 80 then raise exception 'Give the discipline a name of up to 80 characters' using errcode = 'P0001'; end if;
  if p_id is null then
    if not exists (select 1 from public.taxonomy_sports where id = p_sport_id) then raise exception 'Sport not found' using errcode = 'P0002'; end if;
    insert into public.taxonomy_disciplines (sport_id, name, is_active) values (p_sport_id, v_name, v_active) returning id into v_id;
  else
    select id, jsonb_build_object('name', name, 'is_active', is_active) into v_id, v_before
    from public.taxonomy_disciplines where id = p_id and sport_id = p_sport_id for update;
    if not found then raise exception 'Discipline not found' using errcode = 'P0002'; end if;
    update public.taxonomy_disciplines set name = v_name, is_active = v_active where id = p_id;
  end if;
  perform private.log_audit(case when p_id is null then 'taxonomy.discipline_added' else 'taxonomy.discipline_changed' end, 'discipline', v_id::text, null, null,
    jsonb_build_object('sport_id', p_sport_id, 'before', v_before, 'after', jsonb_build_object('name', v_name, 'is_active', v_active)));
  return v_id;
exception when unique_violation then
  raise exception 'That discipline is already on the list' using errcode = 'P0001';
end $$;

-- ---------------------------------------------------------------------------
-- Audit search and export
-- ---------------------------------------------------------------------------
create function private.audit_rows(p_filters jsonb, p_limit integer, p_offset integer) returns table (
  id bigint, created_at timestamptz, actor_sportfo_id text, actor_name text, action text, entity_type text, entity_id text,
  organisation text, reason text, metadata jsonb, total bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_like text := private.like_pattern(p_filters ->> 'q');
  v_area text := nullif(p_filters ->> 'area', '');
  v_actor text := nullif(upper(trim(p_filters ->> 'actor')), '');
  -- Dates are whole days in India time.
  v_from timestamptz := (nullif(p_filters ->> 'from', '')::date)::timestamp at time zone 'Asia/Kolkata';
  v_to timestamptz := (nullif(p_filters ->> 'to', '')::date + 1)::timestamp at time zone 'Asia/Kolkata';
begin
  return query
  select e.id, e.created_at, u.sportfo_id, private.staff_member_name(e.actor_id), e.action, e.entity_type, e.entity_id, o.name, e.reason, e.metadata, e.total
  from (select a.*, count(*) over () as total from public.audit_events a
    where (v_area is null or split_part(a.action, '.', 1) = v_area)
      and (v_actor is null or a.actor_id = (select s.user_id from public.sportfo_users s where s.sportfo_id = v_actor))
      and (v_from is null or a.created_at >= v_from) and (v_to is null or a.created_at < v_to)
      and (v_like = '%%' or a.action ilike v_like or a.entity_type ilike v_like or a.entity_id ilike v_like or a.reason ilike v_like)
    order by a.created_at desc, a.id desc limit p_limit offset p_offset) e
  left join public.sportfo_users u on u.user_id = e.actor_id
  left join public.organisations o on o.id = e.org_id
  order by e.created_at desc, e.id desc;
end $$;

create function public.admin_search_audit(p_filters jsonb default '{}'::jsonb, p_page integer default 1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return (select jsonb_build_object('total', coalesce(max(r.total), 0), 'rows', coalesce(jsonb_agg(to_jsonb(r) - 'total' order by r.id desc), '[]'::jsonb))
    from private.audit_rows(p_filters, 20, (greatest(p_page, 1) - 1) * 20) r)
    || jsonb_build_object('areas', (select coalesce(jsonb_agg(area order by area), '[]'::jsonb) from (select distinct split_part(action, '.', 1) as area from public.audit_events) a));
end $$;

create function public.admin_export_audit(p_filters jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_rows jsonb;
begin
  perform private.require_admin();
  select coalesce(jsonb_agg(to_jsonb(r) - 'total' order by r.id desc), '[]'::jsonb) into v_rows from private.audit_rows(p_filters, 5000, 0) r;
  perform private.log_audit('audit.exported', 'audit', null, null, null, jsonb_build_object('filters', p_filters, 'rows', jsonb_array_length(v_rows)));
  return v_rows;
end $$;

-- ---------------------------------------------------------------------------
-- Support access: masked by default, details only inside a time-boxed
-- session with a reason, and the member is told each time.
-- ---------------------------------------------------------------------------
create table public.support_sessions (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references auth.users (id) on delete cascade,
  member_id uuid not null references auth.users (id) on delete cascade,
  reason text not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz,
  check (agent_id <> member_id), check (expires_at > started_at)
);
create index support_sessions_agent_idx on public.support_sessions (agent_id, started_at desc);
create index support_sessions_member_idx on public.support_sessions (member_id);

create function private.mask_name(p_name text) returns text
language sql immutable set search_path = '' as $$
  select string_agg(left(w, 1) || '•••', ' ') from unnest(string_to_array(trim(p_name), ' ')) w where w <> '';
$$;
create function private.mask_email(p_email text) returns text
language sql immutable set search_path = '' as $$
  select case when p_email like '%@%' then left(p_email, 1) || '•••@' || split_part(p_email, '@', 2) end;
$$;
create function private.mask_phone(p_phone text) returns text
language sql immutable set search_path = '' as $$
  select case when char_length(p_phone) >= 6 then '••••••' || right(p_phone, 2) end;
$$;

create function private.require_support() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_platform_role('support') then raise exception 'Not permitted' using errcode = '42501'; end if;
end $$;

create function public.support_find_member(p_sportfo_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.sportfo_users; a auth.users;
begin
  perform private.require_support();
  -- Exact IDs only, and a ceiling, so the lookup can't be used to list members.
  if (select count(*) from public.audit_events where actor_id = auth.uid() and action = 'support.lookup' and created_at > now() - interval '1 hour') >= 100 then
    raise exception 'Too many lookups. Please try again later.' using errcode = 'P0001';
  end if;
  select * into u from public.sportfo_users where sportfo_id = upper(trim(p_sportfo_id));
  perform private.log_audit('support.lookup', 'member', u.user_id::text, null, null, jsonb_build_object('sportfo_id', left(p_sportfo_id, 20), 'found', u.user_id is not null));
  if u.user_id is null then return null; end if;
  select * into a from auth.users where id = u.user_id;
  return jsonb_build_object('user_id', u.user_id, 'sportfo_id', u.sportfo_id, 'name', private.mask_name(private.staff_member_name(u.user_id)),
    'email', private.mask_email(a.email), 'phone', private.mask_phone(coalesce(nullif(a.phone, ''), (select mobile_number from public.athlete_profiles where user_id = u.user_id))),
    'is_minor', private.is_minor(u.user_id), 'member_since', a.created_at,
    'suspended_until', case when a.banned_until > now() then a.banned_until end,
    'registrations', coalesce((select jsonb_agg(registration_type) from public.registrations where user_id = u.user_id and status in ('submitted', 'verified')), '[]'::jsonb));
end $$;

create function public.start_support_session(p_member uuid, p_reason text, p_minutes integer default 30) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_reason text; v_max integer := least(private.setting_int('support_session_max_minutes', 60), 240);
begin
  perform private.require_support();
  if p_member = auth.uid() then raise exception 'You can''t open a support session on your own account' using errcode = '42501'; end if;
  if not exists (select 1 from public.sportfo_users where user_id = p_member) then raise exception 'Member not found' using errcode = 'P0002'; end if;
  if private.is_staff_account(p_member) and not private.is_admin() then raise exception 'Only an administrator can open a staff member''s account' using errcode = '42501'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 10 then raise exception 'Say why you need access, in at least 10 characters' using errcode = 'P0001'; end if;
  v_reason := private.require_reason(p_reason);
  if p_minutes is null or p_minutes < 1 or p_minutes > v_max then
    raise exception 'Access can last up to % minutes', v_max using errcode = 'P0001';
  end if;
  update public.support_sessions set ended_at = now() where agent_id = auth.uid() and member_id = p_member and ended_at is null and expires_at > now();
  insert into public.support_sessions (agent_id, member_id, reason, expires_at)
  values (auth.uid(), p_member, v_reason, now() + make_interval(mins => p_minutes)) returning id into v_id;
  perform private.log_audit('support.session_started', 'member', p_member::text, null, v_reason, jsonb_build_object('session_id', v_id, 'minutes', p_minutes));
  perform private.notify(p_member, 'account', 'SportFo support opened your account details', 'This was to help with a support request. Access ends by itself within ' || p_minutes || ' minutes.');
  return v_id;
end $$;

create function public.end_support_session(p_session_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.support_sessions;
begin
  perform private.require_support();
  update public.support_sessions set ended_at = now() where id = p_session_id and agent_id = auth.uid() and ended_at is null returning * into s;
  if not found then raise exception 'This session has already ended' using errcode = 'P0001'; end if;
  perform private.log_audit('support.session_ended', 'member', s.member_id::text, null, null, jsonb_build_object('session_id', s.id));
end $$;

-- Null once the session has ended, so the page can fall back to masked.
create function public.support_session_details(p_session_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.support_sessions; a auth.users;
begin
  perform private.require_support();
  select * into s from public.support_sessions where id = p_session_id and agent_id = auth.uid();
  if not found then raise exception 'Session not found' using errcode = 'P0002'; end if;
  if s.ended_at is not null or s.expires_at <= now() then return null; end if;
  perform private.log_audit('support.details_viewed', 'member', s.member_id::text, null, s.reason, jsonb_build_object('session_id', s.id));
  select * into a from auth.users where id = s.member_id;
  -- Deliberately leaves out documents, messages, health notes, government
  -- IDs, addresses and dates of birth.
  return jsonb_build_object(
    'sportfo_id', (select sportfo_id from public.sportfo_users where user_id = s.member_id),
    'name', private.staff_member_name(s.member_id), 'email', a.email,
    'phone', coalesce(nullif(a.phone, ''), (select mobile_number from public.athlete_profiles where user_id = s.member_id)),
    'is_minor', private.is_minor(s.member_id), 'member_since', a.created_at, 'last_sign_in_at', a.last_sign_in_at,
    'email_confirmed', a.email_confirmed_at is not null, 'phone_confirmed', a.phone_confirmed_at is not null,
    'suspended_until', case when a.banned_until > now() then a.banned_until end,
    'registrations', coalesce((select jsonb_agg(jsonb_build_object('type', registration_type, 'status', status, 'registered_at', registered_at)) from public.registrations where user_id = s.member_id), '[]'::jsonb),
    'organisations', coalesce((select jsonb_agg(jsonb_build_object('name', o.name, 'role', m.role, 'status', m.status)) from public.organisation_members m join public.organisations o on o.id = m.org_id where m.user_id = s.member_id), '[]'::jsonb),
    'verifications', coalesce((select jsonb_agg(jsonb_build_object('title', q.title, 'status', q.status, 'created_at', q.created_at) order by q.created_at desc)
      from (select title, status, created_at from public.verification_requests where requester_id = s.member_id order by created_at desc limit 10) q), '[]'::jsonb),
    'guardian_links', coalesce((select jsonb_agg(jsonb_build_object('as', case when guardian_user_id = s.member_id then 'guardian' else 'child' end, 'status', status)) from public.guardian_links where s.member_id in (guardian_user_id, child_user_id)), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
create function public.admin_save_setting(p_key text, p_value jsonb, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.app_settings; v_reason text; v_kind text := jsonb_typeof(p_value); v_invalid constant text := 'That value isn''t valid for this setting';
begin
  perform private.require_admin();
  v_reason := private.require_reason(p_reason);
  select * into s from public.app_settings where key = p_key for update;
  if not found then raise exception 'Setting not found' using errcode = 'P0002'; end if;
  if p_value is null or v_kind <> jsonb_typeof(s.value) then raise exception '%', v_invalid using errcode = 'P0001'; end if;
  if v_kind = 'number' then
    if (p_value #>> '{}')::numeric not between 1 and 1000 or (p_value #>> '{}')::numeric % 1 <> 0 then
      raise exception 'Enter a whole number from 1 to 1,000' using errcode = 'P0001';
    end if;
  elsif v_kind = 'string' then
    if char_length(trim(p_value #>> '{}')) not between 1 and 200 then raise exception 'Enter 1 to 200 characters' using errcode = 'P0001'; end if;
  elsif v_kind = 'object' then
    -- Same keys, same kinds of value: a switch can be flipped, not invented.
    if exists (select 1 from jsonb_each(p_value) n full join jsonb_each(s.value) o on o.key = n.key
      where o.key is null or n.key is null or jsonb_typeof(o.value) <> jsonb_typeof(n.value)) then
      raise exception '%', v_invalid using errcode = 'P0001';
    end if;
  end if;
  if p_value = s.value then raise exception 'Nothing to change' using errcode = 'P0001'; end if;
  update public.app_settings set value = p_value, updated_by = auth.uid() where key = p_key;
  perform private.log_audit('setting.changed', 'setting', p_key, null, v_reason, jsonb_build_object('before', s.value, 'after', p_value));
end $$;

-- ---------------------------------------------------------------------------
-- Operational figures. Each section appears only for the role that works it.
-- ---------------------------------------------------------------------------
create function public.staff_operations() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := '{}'::jsonb; v_reviewer boolean := private.has_platform_role('reviewer'); v_moderator boolean := private.has_platform_role('moderator');
begin
  if not (v_reviewer or v_moderator or private.has_platform_role('support')) then raise exception 'Not permitted' using errcode = '42501'; end if;
  if v_reviewer then
    v := v || jsonb_build_object('verification', (
      select jsonb_build_object(
        'open', count(*) filter (where status in ('submitted', 'under_review', 'clarification')),
        'clarification', count(*) filter (where status = 'clarification'),
        'unassigned', count(*) filter (where status in ('submitted', 'under_review') and assigned_to is null),
        'overdue', count(*) filter (where status in ('submitted', 'under_review') and created_at < now() - make_interval(days => private.setting_int('verification_sla_days', 3))))
      from public.verification_requests)
      -- Submission to first final decision, over the last 90 days.
      || (select jsonb_build_object('decided', count(*),
          'median_hours', round((percentile_cont(0.5) within group (order by hours))::numeric, 1),
          'p95_hours', round((percentile_cont(0.95) within group (order by hours))::numeric, 1))
        from (select extract(epoch from min(e.created_at) - r.created_at) / 3600 as hours
          from public.verification_requests r join public.verification_events e on e.request_id = r.id and e.to_status in ('verified', 'rejected')
          group by r.id, r.created_at having min(e.created_at) > now() - interval '90 days') d)
      || jsonb_build_object('by_type', (select coalesce(jsonb_agg(jsonb_build_object('type', subject_type, 'count', n) order by n desc, subject_type), '[]'::jsonb)
        from (select subject_type, count(*) as n from public.verification_requests where status in ('submitted', 'under_review', 'clarification') group by subject_type) t)));
  end if;
  if v_moderator then
    v := v || jsonb_build_object(
      'reviews', (select jsonb_build_object('pending', count(*) filter (where status = 'pending'),
          'overdue', count(*) filter (where status = 'pending' and created_at < now() - make_interval(days => private.setting_int('review_sla_days', 2))),
          'median_hours', round((percentile_cont(0.5) within group (order by extract(epoch from decided_at - created_at) / 3600)
            filter (where decided_at > now() - interval '90 days' and status in ('approved', 'rejected')))::numeric, 1))
        from public.review_queue),
      'reports', (select jsonb_build_object('open', count(*) filter (where status in ('open', 'investigating')),
          'safeguarding', count(*) filter (where is_safeguarding and status in ('open', 'investigating')),
          'overdue', count(*) filter (where priority = 'urgent' and status in ('open', 'investigating') and created_at < now() - make_interval(hours => private.setting_int('urgent_report_sla_hours', 24))),
          'median_hours', round((percentile_cont(0.5) within group (order by extract(epoch from resolved_at - created_at) / 3600) filter (where resolved_at > now() - interval '90 days'))::numeric, 1))
        from public.content_reports));
  end if;
  return v || jsonb_build_object('sla', jsonb_build_object('verification_days', private.setting_int('verification_sla_days', 3),
    'review_days', private.setting_int('review_sla_days', 2), 'urgent_report_hours', private.setting_int('urgent_report_sla_hours', 24),
    'support_minutes', least(private.setting_int('support_session_max_minutes', 60), 240)));
end $$;

-- Seeded from src/lib/sports/catalog.ts.
insert into public.taxonomy_sports (name, categories) values
  ('Acrobatics', array['Gymnastics']::text[]),
  ('Aikido', array['Combat Sports']::text[]),
  ('Alpine Skiing', array['Winter Sports']::text[]),
  ('American Football', array['Team Sports']::text[]),
  ('Archery', array['Target Sports']::text[]),
  ('Artistic Gymnastics', array['Gymnastics']::text[]),
  ('Athletics – Decathlon', array['Athletics']::text[]),
  ('Athletics – Discus Throw', array['Athletics']::text[]),
  ('Athletics – Hammer Throw', array['Athletics']::text[]),
  ('Athletics – Heptathlon', array['Athletics']::text[]),
  ('Athletics – High Jump', array['Athletics']::text[]),
  ('Athletics – Hurdles', array['Athletics']::text[]),
  ('Athletics – Javelin Throw', array['Athletics']::text[]),
  ('Athletics – Long Jump', array['Athletics']::text[]),
  ('Athletics – Marathon / Long Distance (All Category)', array['Athletics']::text[]),
  ('Athletics – Others', array['Athletics']::text[]),
  ('Athletics – Pole Vault', array['Athletics']::text[]),
  ('Athletics – Relay', array['Athletics']::text[]),
  ('Athletics – Shot Put', array['Athletics']::text[]),
  ('Athletics – Sprint (All Category)', array['Athletics']::text[]),
  ('Athletics – Triple Jump', array['Athletics']::text[]),
  ('Badminton', array['Racquet & Paddle Sports']::text[]),
  ('Ball Badminton', array['Racquet & Paddle Sports']::text[]),
  ('Baseball', array['Team Sports']::text[]),
  ('Basketball', array['Team Sports']::text[]),
  ('Beach Soccer', array['Beach Sports']::text[]),
  ('Beach Tennis', array['Beach Sports']::text[]),
  ('Beach Volleyball', array['Beach Sports']::text[]),
  ('Best Physique', array['Strength Sports']::text[]),
  ('Blind Cricket', array['Para Sports']::text[]),
  ('BMX', array['Cycling & Racing']::text[]),
  ('Boat Racing (Vallam Kali)', array['Indian Indigenous Sports']::text[]),
  ('Bobsleigh', array['Winter Sports']::text[]),
  ('Bodybuilding', array['Strength Sports']::text[]),
  ('Bowling', array['Target Sports']::text[]),
  ('Boxing', array['Combat Sports']::text[]),
  ('Brazilian Jiu-Jitsu', array['Combat Sports']::text[]),
  ('Bridge', array['Mind & Strategy Sports']::text[]),
  ('Canoeing', array['Paddle & Rowing Sports', 'Water Sports']::text[]),
  ('Canoeing & Kayaking', array['Paddle & Rowing Sports']::text[]),
  ('Carrom', array['Mind & Strategy Sports']::text[]),
  ('Cheerleading', array['Gymnastics']::text[]),
  ('Chess', array['Mind & Strategy Sports']::text[]),
  ('Circle Style Kabaddi', array['Indian Indigenous Sports', 'Team Sports']::text[]),
  ('Cricket', array['Team Sports']::text[]),
  ('Cross Country Races', array['Athletics']::text[]),
  ('CrossFit', array['Strength Sports']::text[]),
  ('Curling', array['Winter Sports']::text[]),
  ('Cycling – BMX', array['Cycling & Racing']::text[]),
  ('Cycling – Mountain Biking', array['Cycling & Racing']::text[]),
  ('Cycling – Road', array['Cycling & Racing']::text[]),
  ('Cycling – Track', array['Cycling & Racing']::text[]),
  ('Darts', array['Target Sports']::text[]),
  ('Decathlon', array['Athletics']::text[]),
  ('Diving', array['Water Sports']::text[]),
  ('Dragon Boat Racing', array['Paddle & Rowing Sports']::text[]),
  ('Dressage', array['Equestrian Sports']::text[]),
  ('Drone Racing', array['Cycling & Racing']::text[]),
  ('Drop Roball', array['Team Sports']::text[]),
  ('E-Sports', array[]::text[]),
  ('Eventing', array['Equestrian Sports']::text[]),
  ('Fencing', array[]::text[]),
  ('Field Hockey', array['Team Sports']::text[]),
  ('Football (Soccer)', array['Team Sports']::text[]),
  ('Freerunning', array['Gymnastics']::text[]),
  ('Freestyle Skiing', array['Winter Sports']::text[]),
  ('Futsal', array['Team Sports']::text[]),
  ('Gaelic Football', array['Team Sports']::text[]),
  ('Go (Board Game)', array['Mind & Strategy Sports']::text[]),
  ('Golf', array['Target Sports']::text[]),
  ('Gully Cricket', array['Indian Indigenous Sports']::text[]),
  ('Gymnastics – Artistic', array['Gymnastics']::text[]),
  ('Gymnastics – Rhythmic', array['Gymnastics']::text[]),
  ('Hammer Throw', array['Athletics']::text[]),
  ('Handball', array['Team Sports']::text[]),
  ('Heptathlon', array['Athletics']::text[]),
  ('High Jump', array['Athletics']::text[]),
  ('Hockey', array[]::text[]),
  ('Horse Racing', array['Equestrian Sports']::text[]),
  ('Hurling', array['Team Sports']::text[]),
  ('Ice Hockey', array['Team Sports', 'Winter Sports']::text[]),
  ('Ice Skating', array['Roller & Skating Sports', 'Winter Sports']::text[]),
  ('Javelin Throw', array['Athletics']::text[]),
  ('Judo', array['Combat Sports']::text[]),
  ('Kabaddi', array['Indian Indigenous Sports', 'Team Sports']::text[]),
  ('Karate', array['Combat Sports']::text[]),
  ('Karting', array['Cycling & Racing']::text[]),
  ('Kayaking', array['Paddle & Rowing Sports', 'Water Sports']::text[]),
  ('Kho-Kho', array['Indian Indigenous Sports', 'Team Sports']::text[]),
  ('Kick Boxing', array['Combat Sports']::text[]),
  ('Kite Surfing', array['Beach Sports']::text[]),
  ('Korf Ball', array[]::text[]),
  ('Lacrosse', array['Team Sports']::text[]),
  ('Lagori (Seven Stones)', array['Indian Indigenous Sports']::text[]),
  ('Long Jump', array['Athletics']::text[]),
  ('Long-Distance Running', array['Athletics']::text[]),
  ('Luge', array['Winter Sports']::text[]),
  ('Mallakhamba', array['Indian Indigenous Sports']::text[]),
  ('Marathon', array['Athletics']::text[]),
  ('Middle-Distance Running', array['Athletics']::text[]),
  ('Mini Golf', array['Target Sports']::text[]),
  ('Mixed Martial Arts (MMA)', array['Combat Sports']::text[]),
  ('MotoGP', array['Cycling & Racing']::text[]),
  ('Motor Racing (F1)', array['Cycling & Racing']::text[]),
  ('Mountain Biking', array['Cycling & Racing']::text[]),
  ('Muay Thai', array['Combat Sports']::text[]),
  ('Netball', array['Team Sports']::text[]),
  ('Nordic Skiing', array['Winter Sports']::text[]),
  ('Orienteering', array['Adventure Sports']::text[]),
  ('Others', array[]::text[]),
  ('Paddle Tennis', array['Racquet & Paddle Sports']::text[]),
  ('Para (Others)', array['Para Sports']::text[]),
  ('Para Athletics', array['Para Sports']::text[]),
  ('Para Swimming', array['Para Sports']::text[]),
  ('Paragliding', array['Adventure Sports']::text[]),
  ('Parkour', array['Gymnastics']::text[]),
  ('Pencak Silat', array['Combat Sports']::text[]),
  ('Pickleball', array['Racquet & Paddle Sports']::text[]),
  ('Pole Vault', array['Athletics']::text[]),
  ('Power Lifting', array['Strength Sports']::text[]),
  ('Qwan Ki Do', array['Combat Sports']::text[]),
  ('Racquetball', array['Racquet & Paddle Sports']::text[]),
  ('Rally Racing', array['Cycling & Racing']::text[]),
  ('Real Tennis', array['Racquet & Paddle Sports']::text[]),
  ('Relay', array['Athletics']::text[]),
  ('Rhythmic Gymnastics', array['Gymnastics']::text[]),
  ('Rock Climbing', array['Adventure Sports']::text[]),
  ('Roll Ball', array['Roller & Skating Sports', 'Team Sports']::text[]),
  ('Roller Hockey', array['Roller & Skating Sports']::text[]),
  ('Roller Sports', array['Roller & Skating Sports']::text[]),
  ('Rope Skipping', array['Roller & Skating Sports']::text[]),
  ('Rowing', array['Paddle & Rowing Sports', 'Water Sports']::text[]),
  ('Rugby League', array['Team Sports']::text[]),
  ('Rugby Sevens', array['Team Sports']::text[]),
  ('Rugby Union', array['Team Sports']::text[]),
  ('Sailing', array['Water Sports']::text[]),
  ('Sambo', array['Combat Sports']::text[]),
  ('Shooting – Pistol', array['Target Sports']::text[]),
  ('Shooting – Rifle', array['Target Sports']::text[]),
  ('Shooting – Shotgun', array['Target Sports']::text[]),
  ('Shot Put', array['Athletics']::text[]),
  ('Show Jumping', array['Equestrian Sports']::text[]),
  ('Silambam', array['Indian Indigenous Sports', 'Combat Sports']::text[]),
  ('Skiing – Alpine', array['Winter Sports']::text[]),
  ('Skiing – Nordic', array['Winter Sports']::text[]),
  ('Skydiving', array['Adventure Sports']::text[]),
  ('Snowboarding', array['Winter Sports']::text[]),
  ('Soft Tennis', array['Racquet & Paddle Sports']::text[]),
  ('Softball', array['Team Sports']::text[]),
  ('Squash', array['Racquet & Paddle Sports']::text[]),
  ('Stand-Up Paddleboarding', array['Paddle & Rowing Sports', 'Water Sports']::text[]),
  ('Strongman', array['Strength Sports']::text[]),
  ('Sumo', array['Combat Sports']::text[]),
  ('Surfing', array['Beach Sports', 'Water Sports']::text[]),
  ('Swimming', array['Water Sports']::text[]),
  ('Table Tennis', array['Racquet & Paddle Sports']::text[]),
  ('Taekwondo', array['Combat Sports']::text[]),
  ('Target Ball', array['Target Sports']::text[]),
  ('Tennis', array['Racquet & Paddle Sports']::text[]),
  ('Trail Running', array['Adventure Sports']::text[]),
  ('Trampolining', array['Gymnastics']::text[]),
  ('Triple Jump', array['Athletics']::text[]),
  ('Tug of War', array[]::text[]),
  ('Ultimate Frisbee', array['Team Sports']::text[]),
  ('Volleyball', array['Team Sports']::text[]),
  ('Water Polo', array['Team Sports', 'Water Sports']::text[]),
  ('Weightlifting', array['Strength Sports']::text[]),
  ('Wheelchair Basketball', array['Para Sports']::text[]),
  ('Wheelchair Racing', array['Para Sports']::text[]),
  ('Windsurfing', array['Water Sports']::text[]),
  ('Woodball', array['Target Sports']::text[]),
  ('Wrestling', array['Combat Sports']::text[]),
  ('Wushu', array[]::text[]),
  ('Yachting', array['Equestrian Sports']::text[]),
  ('Yoga', array['Yoga & Wellness']::text[])
on conflict do nothing;

insert into public.taxonomy_disciplines (sport_id, name)
select s.id, d.name from (values
  ('Swimming', 'Freestyle'),
  ('Swimming', 'Backstroke'),
  ('Swimming', 'Breaststroke'),
  ('Swimming', 'Butterfly'),
  ('Swimming', 'Individual medley'),
  ('Swimming', 'Open water'),
  ('Wrestling', 'Freestyle'),
  ('Wrestling', 'Greco-Roman'),
  ('Cricket', 'T20'),
  ('Cricket', 'One day'),
  ('Cricket', 'Multi-day'),
  ('Badminton', 'Singles'),
  ('Badminton', 'Doubles'),
  ('Badminton', 'Mixed doubles'),
  ('Tennis', 'Singles'),
  ('Tennis', 'Doubles'),
  ('Tennis', 'Mixed doubles'),
  ('Table Tennis', 'Singles'),
  ('Table Tennis', 'Doubles'),
  ('Table Tennis', 'Mixed doubles'),
  ('Table Tennis', 'Team'),
  ('Archery', 'Recurve'),
  ('Archery', 'Compound'),
  ('Taekwondo', 'Kyorugi'),
  ('Taekwondo', 'Poomsae'),
  ('Karate', 'Kata'),
  ('Karate', 'Kumite'),
  ('Judo', 'Individual'),
  ('Judo', 'Kata'),
  ('Boxing', 'Amateur'),
  ('Boxing', 'Professional'),
  ('Fencing', 'Foil'),
  ('Fencing', 'Epee'),
  ('Fencing', 'Sabre'),
  ('Rowing', 'Sculling'),
  ('Rowing', 'Sweep'),
  ('Chess', 'Classical'),
  ('Chess', 'Rapid'),
  ('Chess', 'Blitz'),
  ('Yoga', 'Traditional'),
  ('Yoga', 'Artistic'),
  ('Yoga', 'Rhythmic'),
  ('Shooting – Pistol', '10m air pistol'),
  ('Shooting – Pistol', '25m pistol'),
  ('Shooting – Rifle', '10m air rifle'),
  ('Shooting – Rifle', '50m rifle three positions'),
  ('Shooting – Shotgun', 'Trap'),
  ('Shooting – Shotgun', 'Skeet')
) as d (sport, name) join public.taxonomy_sports s on s.name = d.sport
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
alter table public.taxonomy_sports enable row level security;
alter table public.taxonomy_disciplines enable row level security;
alter table public.support_sessions enable row level security;
revoke all on public.taxonomy_sports, public.taxonomy_disciplines, public.support_sessions from anon, authenticated;
grant select on public.taxonomy_sports, public.taxonomy_disciplines to anon, authenticated;
grant select on public.support_sessions to authenticated;
create policy "public lists" on public.taxonomy_sports for select to anon, authenticated using (true);
create policy "public lists" on public.taxonomy_disciplines for select to anon, authenticated using (true);
create policy "own sessions or admin" on public.support_sessions for select to authenticated
  using ((agent_id = (select auth.uid()) and (select private.has_platform_role('support'))) or (select private.is_admin()));

-- None of the private helpers above appear in a policy, so nobody calls
-- them directly.
revoke all on function private.setting_int(text, integer), private.require_reason(text, integer), private.staff_member_name(uuid),
  private.is_staff_account(uuid), private.check_own_evidence(text[]), private.block_conflicted_review(), private.expire_verifications(),
  private.escalate_urgent_report(), private.try_uuid(text), private.report_organisation(public.content_reports), private.report_member(public.content_reports),
  private.set_org_status(uuid, text, text), private.lock_report(uuid), private.require_admin(), private.like_pattern(text),
  private.audit_rows(jsonb, integer, integer), private.mask_name(text), private.mask_email(text), private.mask_phone(text), private.require_support()
  from public, anon, authenticated;

revoke all on function public.submit_claim(text, text, text, text[]), public.respond_to_clarification(uuid, text, text[]), public.withdraw_verification(uuid),
  public.sweep_expired_verifications(), public.assign_verification(uuid, boolean), public.verification_subject(uuid),
  public.set_organisation_status(uuid, text, text), public.set_member_suspension(uuid, integer, text), public.triage_report(uuid, text),
  public.resolve_report(uuid, text, text, boolean, boolean), public.report_context(uuid), public.admin_search_members(text), public.admin_list_staff(),
  public.admin_set_role(uuid, text, boolean, text, timestamptz), public.admin_save_sport(text, text[], boolean, uuid),
  public.admin_save_discipline(uuid, text, boolean, uuid), public.admin_search_audit(jsonb, integer), public.admin_export_audit(jsonb),
  public.support_find_member(text), public.start_support_session(uuid, text, integer), public.end_support_session(uuid),
  public.support_session_details(uuid), public.admin_save_setting(text, jsonb, text), public.staff_operations()
  from public, anon;
grant execute on function public.submit_claim(text, text, text, text[]), public.respond_to_clarification(uuid, text, text[]), public.withdraw_verification(uuid),
  public.sweep_expired_verifications(), public.assign_verification(uuid, boolean), public.verification_subject(uuid),
  public.set_organisation_status(uuid, text, text), public.set_member_suspension(uuid, integer, text), public.triage_report(uuid, text),
  public.resolve_report(uuid, text, text, boolean, boolean), public.report_context(uuid), public.admin_search_members(text), public.admin_list_staff(),
  public.admin_set_role(uuid, text, boolean, text, timestamptz), public.admin_save_sport(text, text[], boolean, uuid),
  public.admin_save_discipline(uuid, text, boolean, uuid), public.admin_search_audit(jsonb, integer), public.admin_export_audit(jsonb),
  public.support_find_member(text), public.start_support_session(uuid, text, integer), public.end_support_session(uuid),
  public.support_session_details(uuid), public.admin_save_setting(text, jsonb, text), public.staff_operations()
  to authenticated;
