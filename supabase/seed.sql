-- LOCAL DEVELOPMENT ONLY. `supabase start` / `supabase db reset` load this;
-- `supabase db push` never does. Every account below is fictional and uses
-- the password "sportfo-local". See docs/LOCAL_DEVELOPMENT.md.
do $$
declare
  p record;
  v_reg uuid;
  v_profile uuid;
begin
  for p in select * from (values
    ('00000000-0000-4000-8000-000000000001'::uuid, 'admin@local.test',     'Asha Menon',     null::text, null::date),
    ('00000000-0000-4000-8000-000000000002'::uuid, 'athlete@local.test',   'Arjun Rao',      'athlete', '2003-04-12'),
    ('00000000-0000-4000-8000-000000000003'::uuid, 'junior@local.test',    'Diya Shetty',    'athlete', '2012-08-20'),
    ('00000000-0000-4000-8000-000000000004'::uuid, 'guardian@local.test',  'Kavita Shetty',  'academy_coach_parent', null),
    ('00000000-0000-4000-8000-000000000005'::uuid, 'owner@local.test',     'Rahul Nair',     'academy_coach_parent', null),
    ('00000000-0000-4000-8000-000000000006'::uuid, 'coach@local.test',     'Meera Iyer',     'academy_coach_parent', null),
    ('00000000-0000-4000-8000-000000000007'::uuid, 'scout@local.test',     'Vikram Singh',   'talent_analytics', null),
    ('00000000-0000-4000-8000-000000000008'::uuid, 'provider@local.test',  'Dr Neha Kulkarni', 'performance_expert', null),
    ('00000000-0000-4000-8000-000000000009'::uuid, 'sponsor@local.test',   'Farhan Ali',     'sponsor_csr', null),
    ('00000000-0000-4000-8000-000000000010'::uuid, 'moderator@local.test', 'Sunita Das',     null, null),
    ('00000000-0000-4000-8000-000000000011'::uuid, 'athlete2@local.test',  'Priya Reddy',    'athlete', '2001-11-02'),
    ('00000000-0000-4000-8000-000000000012'::uuid, 'outsider@local.test',  'Karan Mehta',    'media_creator', null)
  ) as t (id, email, full_name, reg_type, dob)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated', p.email,
      extensions.crypt('sportfo-local', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
    values (gen_random_uuid(), p.id, p.id::text, 'email', jsonb_build_object('sub', p.id::text, 'email', p.email), now(), now());
    insert into public.sportfo_users (user_id, sportfo_id) values (p.id, 'SF9000' || right(p.id::text, 2));
    if p.reg_type is not null then
      insert into public.registrations (user_id, registration_type, profile_id, display_name, status, registered_at)
      values (p.id, p.reg_type, gen_random_uuid(), p.full_name, 'submitted', now()) returning id into v_reg;
    end if;
    if p.reg_type = 'athlete' then
      insert into public.athlete_profiles (user_id, full_name, date_of_birth, gender, city, state, country, mobile_number, profile_status)
      values (p.id, p.full_name, p.dob, 'female', 'Bengaluru', 'Karnataka', 'India', '+9190000000' || right(p.id::text, 2), 'submitted')
      returning id into v_profile;
      update public.registrations set profile_id = v_profile where id = v_reg;
    elsif p.reg_type = 'academy_coach_parent' then
      insert into public.academy_coach_profiles (user_id, registration_id, academy_coach_name, sports_offered, location)
      values (p.id, v_reg, p.full_name, 'Football (Soccer), Athletics', 'Bengaluru') returning id into v_profile;
      update public.registrations set profile_id = v_profile where id = v_reg;
    end if;
  end loop;
end $$;

update public.sportfo_users set is_admin = true where user_id = '00000000-0000-4000-8000-000000000001';
insert into public.platform_roles (user_id, role) values
  ('00000000-0000-4000-8000-000000000010', 'moderator'), ('00000000-0000-4000-8000-000000000010', 'reviewer'), ('00000000-0000-4000-8000-000000000010', 'support'),
  ('00000000-0000-4000-8000-000000000007', 'scout'), ('00000000-0000-4000-8000-000000000006', 'assessor');

insert into public.athlete_sports (athlete_profile_id, primary_sport, skill_level)
select id, 'Football (Soccer)', null from public.athlete_profiles where user_id::text like '00000000-0000-4000-8000-%';

insert into public.organisations (id, slug, name, kind, tagline, sports, city, state, verification_status, created_by) values
  ('00000000-0000-4000-9000-000000000001', 'lakeside-sports-academy', 'Lakeside Sports Academy', 'academy', 'Football and athletics for every age', array['Football (Soccer)'], 'Bengaluru', 'Karnataka', 'verified', '00000000-0000-4000-8000-000000000005'),
  ('00000000-0000-4000-9000-000000000002', 'hilltop-public-school', 'Hilltop Public School', 'school', null, array['Football (Soccer)'], 'Mysuru', 'Karnataka', 'unverified', '00000000-0000-4000-8000-000000000012'),
  ('00000000-0000-4000-9000-000000000003', 'kaveri-foundation', 'Kaveri Foundation', 'ngo', 'Backing young talent across Karnataka', array['Football (Soccer)'], 'Bengaluru', 'Karnataka', 'verified', '00000000-0000-4000-8000-000000000009');
insert into public.organisation_private (org_id, representative_name, contact_email)
select id, 'Local Representative', 'office@local.test' from public.organisations;
insert into public.organisation_members (org_id, user_id, role) values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000005', 'owner'),
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000006', 'coach'),
  ('00000000-0000-4000-9000-000000000002', '00000000-0000-4000-8000-000000000012', 'owner'),
  ('00000000-0000-4000-9000-000000000003', '00000000-0000-4000-8000-000000000009', 'owner');

insert into public.guardian_links (id, guardian_user_id, child_user_id, relationship, status, verified_at) values
  ('00000000-0000-4000-a000-000000000001', '00000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'mother', 'verified', now());
