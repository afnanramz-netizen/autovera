-- AUTOVÉRA · security checks
--
-- Tries, as different kinds of visitor, everything the security rules are
-- meant to allow and everything they are meant to stop, and reports each
-- result as a row: passed = true or false.
--
-- How to run it
--   Locally:            npm run db:test
--   On a real project:  paste this whole file into Supabase's SQL Editor and
--                       press Run. Read the table it returns: every row
--                       should say passed = true.
--
-- It leaves nothing behind. It makes three temporary accounts and some rows
-- to test with, and then undoes all of it, whether the checks pass or not.
-- No email is sent and no real account is touched.
--
-- Run the four migrations first. Running the vehicle import first is
-- optional: without it the checks make a temporary car of their own.

-- Runs one statement as a given kind of visitor and reports what happened:
-- state 'ok' with the number of rows, or the error's five-character code.
--   42501  permission denied, or a row level security rule said no
--   23505  the row already exists      23514  a value broke a constraint
--   P0001  one of our own limits said no
create or replace function pg_temp.av_try(
  p_role text,
  p_uid uuid,
  p_sql text,
  out state text,
  out n bigint,
  out msg text
)
language plpgsql
as $$
begin
  -- This is how Supabase's web API tells the database who is asking.
  perform set_config(
    'request.jwt.claims',
    case
      when p_uid is null then json_build_object('role', p_role)::text
      else json_build_object('sub', p_uid::text, 'role', p_role, 'aud', 'authenticated')::text
    end,
    true
  );
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), true);
  perform set_config('request.jwt.claim.role', p_role, true);
  execute format('set local role %I', p_role);

  begin
    if p_sql ~* '^\s*select' then
      execute 'select count(*) from (' || p_sql || ') q' into n;
    else
      execute p_sql;
      get diagnostics n = row_count;
    end if;
    state := 'ok';
  exception when others then
    state := sqlstate;
    msg := sqlerrm;
    n := 0;
  end;

  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claim.role', '', true);
end;
$$;

-- Runs one statement and compares the outcome with what should happen.
--   'rows=N'      it works and touches exactly N rows
--   'rows>=N'     it works and touches at least N rows
--   'denied'      it is refused (42501)
--   'blocked'     it is refused, or it runs but touches no rows
--   'error:CODE'  it fails with that code
create or replace function pg_temp.av_expect(
  p_area text,
  p_name text,
  p_role text,
  p_uid uuid,
  p_sql text,
  p_expect text
)
returns jsonb
language plpgsql
as $$
declare
  r record;
  ok boolean;
begin
  select * into r from pg_temp.av_try(p_role, p_uid, p_sql);

  ok := case
    when p_expect like 'rows=%' then
      r.state = 'ok' and r.n = split_part(p_expect, '=', 2)::bigint
    when p_expect like 'rows>=%' then
      r.state = 'ok' and r.n >= split_part(p_expect, '>=', 2)::bigint
    when p_expect = 'denied' then r.state = '42501'
    when p_expect = 'blocked' then
      r.state = '42501' or (r.state = 'ok' and r.n = 0)
    when p_expect like 'error:%' then r.state = split_part(p_expect, ':', 2)
    else false
  end;

  return jsonb_build_object(
    'area', p_area,
    'check', p_name,
    'passed', ok,
    'expected', p_expect,
    'got',
      case
        when r.state = 'ok' then 'ok, ' || r.n || ' row(s)'
        else r.state || ' ' || coalesce(r.msg, '')
      end
  );
end;
$$;

create or replace function pg_temp.av_fact(p_area text, p_name text, p_ok boolean, p_got text)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'area', p_area, 'check', p_name, 'passed', coalesce(p_ok, false),
    'expected', 'true', 'got', coalesce(p_got, '')
  );
$$;

create or replace function pg_temp.autovera_security_checks()
returns table (nr integer, area text, "check" text, passed boolean, expected text, got text)
language plpgsql
as $$
declare
  results jsonb := '[]'::jsonb;
  alice uuid := gen_random_uuid();
  bob uuid := gen_random_uuid();
  boss uuid := gen_random_uuid();
  sneak uuid := gen_random_uuid();
  tag text := replace(gen_random_uuid()::text, '-', '');
  car1 uuid;
  car2 uuid;
  brand uuid;
  n bigint;
  txt text;
  tomorrow text := to_char(current_date + 7, 'YYYY-MM-DD');
begin
  begin
    -- -----------------------------------------------------------------------
    -- Setting the scene (as the database owner)
    -- -----------------------------------------------------------------------
    insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
    values
      (alice, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'check-alice-' || tag || '@example.invalid', '{}', '{"full_name": "  Alice Example  "}'),
      (bob, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'check-bob-' || tag || '@example.invalid', '{}', '{"full_name": "Bob Example"}'),
      (boss, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'check-admin-' || tag || '@example.invalid', '{}', '{"full_name": "Admin Example"}'),
      -- Someone who tries to sign up as an administrator.
      (sneak, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'check-sneak-' || tag || '@example.invalid', '{"role": "admin"}',
        '{"full_name": "Sneak Example", "role": "admin", "is_admin": true}');

    -- The only way to make an administrator: from inside the database.
    update public.profiles set role = 'admin' where id = boss;

    -- Two cars to test with: the imported ones, or temporary ones.
    select id into car1 from public.vehicles order by slug limit 1;
    select id into car2 from public.vehicles order by slug offset 1 limit 1;
    if car2 is null then
      insert into public.brands (name, slug)
      values ('Check Brand ' || tag, 'check-brand-' || tag)
      returning id into brand;
      insert into public.vehicles
        (brand_id, name, slug, model_year, price, fuel_type, transmission, body_type)
      values
        (brand, 'Check Car One', 'check-car-one-' || tag, 2024, 1, 'Petrol', 'Automatic', 'Coupe')
      returning id into car1;
      insert into public.vehicles
        (brand_id, name, slug, model_year, price, fuel_type, transmission, body_type)
      values
        (brand, 'Check Car Two', 'check-car-two-' || tag, 2024, 1, 'Petrol', 'Automatic', 'Coupe')
      returning id into car2;
    end if;

    -- -----------------------------------------------------------------------
    -- Row level security is switched on everywhere
    -- -----------------------------------------------------------------------
    select count(*) into n
    from pg_class c
    join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public'
      and c.relrowsecurity
      and c.relname in (
        'profiles', 'brands', 'vehicles', 'vehicle_images', 'config_options',
        'saved_configurations', 'wishlists', 'enquiries', 'test_drive_bookings'
      );
    results := results || pg_temp.av_fact(
      'Foundations', 'Row level security is on for all nine tables', n = 9, n || ' of 9');

    select count(*) into n
    from pg_class c
    join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public'
      and c.relrowsecurity
      and c.relname in ('notifications', 'account_deletion_requests');
    results := results || pg_temp.av_fact(
      'Foundations', 'Row level security is on for the two dashboard tables', n = 2, n || ' of 2');

    select count(*) into n
    from unnest(array[
      'profiles', 'saved_configurations', 'wishlists', 'enquiries', 'test_drive_bookings',
      'notifications', 'account_deletion_requests'
    ]) t
    where has_table_privilege('anon', 'public.' || t, 'select')
       or has_table_privilege('anon', 'public.' || t, 'insert')
       or has_table_privilege('anon', 'public.' || t, 'update')
       or has_table_privilege('anon', 'public.' || t, 'delete');
    results := results || pg_temp.av_fact(
      'Foundations', 'Signed-out visitors hold no rights on any customer table', n = 0,
      n || ' table(s) with a right');

    results := results || pg_temp.av_fact(
      'Foundations', 'Signed-in visitors hold no right to write the "role" column',
      not has_column_privilege('authenticated', 'public.profiles', 'role', 'update')
        and not has_column_privilege('authenticated', 'public.profiles', 'role', 'insert'),
      'update: ' || has_column_privilege('authenticated', 'public.profiles', 'role', 'update')::text);

    results := results || pg_temp.av_fact(
      'Foundations', 'Signed-in visitors hold no right to write any "user_id" column',
      not has_column_privilege('authenticated', 'public.wishlists', 'user_id', 'insert')
        and not has_column_privilege('authenticated', 'public.saved_configurations', 'user_id', 'insert')
        and not has_column_privilege('authenticated', 'public.saved_configurations', 'user_id', 'update')
        and not has_column_privilege('authenticated', 'public.enquiries', 'user_id', 'insert')
        and not has_column_privilege('authenticated', 'public.test_drive_bookings', 'user_id', 'insert')
        and not has_column_privilege('authenticated', 'public.account_deletion_requests', 'user_id', 'insert')
        and not has_column_privilege('authenticated', 'public.account_deletion_requests', 'user_id', 'update'),
      '');

    results := results || pg_temp.av_fact(
      'Foundations', 'Signed-in visitors hold no right to write a notification, only to mark one as read',
      not has_table_privilege('authenticated', 'public.notifications', 'insert')
        and not has_table_privilege('authenticated', 'public.notifications', 'delete')
        and not has_column_privilege('authenticated', 'public.notifications', 'title', 'update')
        and not has_column_privilege('authenticated', 'public.notifications', 'user_id', 'update')
        and has_column_privilege('authenticated', 'public.notifications', 'read_at', 'update'),
      '');

    results := results || pg_temp.av_fact(
      'Foundations', 'A request''s date, car and contact details cannot be rewritten after sending',
      not has_column_privilege('authenticated', 'public.test_drive_bookings', 'preferred_date', 'update')
        and not has_column_privilege('authenticated', 'public.test_drive_bookings', 'vehicle_id', 'update')
        and not has_column_privilege('authenticated', 'public.test_drive_bookings', 'contact_phone', 'update')
        and not has_column_privilege('authenticated', 'public.test_drive_bookings', 'user_id', 'update'),
      '');

    -- -----------------------------------------------------------------------
    -- Profiles
    -- -----------------------------------------------------------------------
    select p.role || ' / ' || coalesce(p.full_name, '(no name)') into txt
    from public.profiles p where p.id = alice;
    results := results || pg_temp.av_fact(
      'Profiles', 'Signing up creates a customer profile with the name given',
      txt = 'customer / Alice Example', txt);

    select p.role into txt from public.profiles p where p.id = sneak;
    results := results || pg_temp.av_fact(
      'Profiles', 'Asking to be an administrator at sign-up is ignored', txt = 'customer', txt);

    results := results || pg_temp.av_expect('Profiles', 'A signed-out visitor cannot read profiles',
      'anon', null, 'select * from public.profiles', 'blocked');
    results := results || pg_temp.av_expect('Profiles', 'A customer sees their own profile and no other',
      'authenticated', alice, 'select * from public.profiles', 'rows=1');
    results := results || pg_temp.av_expect('Profiles', 'A customer cannot read another customer''s profile',
      'authenticated', alice, format('select * from public.profiles where id = %L', bob), 'rows=0');
    results := results || pg_temp.av_expect('Profiles', 'A customer can change their own name and phone',
      'authenticated', alice,
      format('update public.profiles set full_name = ''Alice Changed'', phone = ''+44 20 0000 0000'' where id = %L', alice),
      'rows=1');
    results := results || pg_temp.av_expect('Profiles', 'A customer cannot make themselves an administrator',
      'authenticated', alice,
      format('update public.profiles set role = ''admin'' where id = %L', alice), 'denied');
    results := results || pg_temp.av_expect('Profiles', 'A customer cannot change the email copy in their profile',
      'authenticated', alice,
      format('update public.profiles set email = ''other@example.invalid'' where id = %L', alice), 'denied');
    results := results || pg_temp.av_expect('Profiles', 'A customer cannot change another customer''s profile',
      'authenticated', alice,
      format('update public.profiles set full_name = ''Hacked'' where id = %L', bob), 'rows=0');
    results := results || pg_temp.av_expect('Profiles', 'A customer cannot create a profile by hand',
      'authenticated', alice,
      format('insert into public.profiles (id, role) values (%L, ''admin'')', gen_random_uuid()), 'denied');
    results := results || pg_temp.av_expect('Profiles', 'A customer cannot delete a profile',
      'authenticated', alice, format('delete from public.profiles where id = %L', alice), 'denied');
    results := results || pg_temp.av_expect('Profiles', 'An administrator can read every profile',
      'authenticated', boss,
      format('select * from public.profiles where id in (%L, %L, %L)', alice, bob, boss), 'rows=3');
    results := results || pg_temp.av_expect('Profiles', 'Even an administrator cannot hand out roles through the web API',
      'authenticated', boss,
      format('update public.profiles set role = ''admin'' where id = %L', alice), 'denied');

    select p.role into txt from public.profiles p where p.id = alice;
    results := results || pg_temp.av_fact(
      'Profiles', 'After all of that, the customer is still a customer', txt = 'customer', txt);

    update auth.users set email = 'check-alice-new-' || tag || '@example.invalid' where id = alice;
    select p.email into txt from public.profiles p where p.id = alice;
    results := results || pg_temp.av_fact(
      'Profiles', 'A confirmed change of email reaches the profile',
      txt = 'check-alice-new-' || tag || '@example.invalid', txt);

    -- -----------------------------------------------------------------------
    -- The catalogue: brands, vehicles, pictures, options
    -- -----------------------------------------------------------------------
    results := results || pg_temp.av_expect('Catalogue', 'A signed-out visitor can read vehicles',
      'anon', null, 'select * from public.vehicles', 'rows>=2');
    results := results || pg_temp.av_expect('Catalogue', 'A signed-out visitor can read brands',
      'anon', null, 'select * from public.brands', 'rows>=1');
    results := results || pg_temp.av_expect('Catalogue', 'A signed-out visitor can read pictures and options',
      'anon', null,
      'select 1 from public.vehicle_images union all select 1 from public.config_options union all select 1',
      'rows>=1');
    results := results || pg_temp.av_expect('Catalogue', 'A signed-out visitor cannot add a brand',
      'anon', null,
      format('insert into public.brands (name, slug) values (''X %s'', ''x-%s'')', tag, tag), 'denied');
    results := results || pg_temp.av_expect('Catalogue', 'A signed-out visitor cannot change a price',
      'anon', null, format('update public.vehicles set price = 1 where id = %L', car1), 'denied');
    results := results || pg_temp.av_expect('Catalogue', 'A signed-out visitor cannot delete a vehicle',
      'anon', null, format('delete from public.vehicles where id = %L', car1), 'denied');
    results := results || pg_temp.av_expect('Catalogue', 'A customer cannot add a brand',
      'authenticated', alice,
      format('insert into public.brands (name, slug) values (''Y %s'', ''y-%s'')', tag, tag), 'denied');
    results := results || pg_temp.av_expect('Catalogue', 'A customer cannot change a price',
      'authenticated', alice, format('update public.vehicles set price = 1 where id = %L', car1), 'rows=0');
    results := results || pg_temp.av_expect('Catalogue', 'A customer cannot delete a vehicle',
      'authenticated', alice, format('delete from public.vehicles where id = %L', car1), 'rows=0');
    results := results || pg_temp.av_expect('Catalogue', 'A customer cannot add a picture or an option',
      'authenticated', alice,
      format('insert into public.vehicle_images (vehicle_id, image_url, display_order) values (%L, ''https://example.invalid/x.jpg'', 999)', car1),
      'denied');
    results := results || pg_temp.av_expect('Catalogue', 'An administrator can add a brand',
      'authenticated', boss,
      format('insert into public.brands (name, slug) values (''Z %s'', ''z-%s'')', tag, tag), 'rows=1');
    results := results || pg_temp.av_expect('Catalogue', 'An administrator can change a vehicle',
      'authenticated', boss,
      format('update public.vehicles set featured = featured where id = %L', car1), 'rows=1');

    -- -----------------------------------------------------------------------
    -- Wishlists
    -- -----------------------------------------------------------------------
    results := results || pg_temp.av_expect('Wishlists', 'A signed-out visitor cannot read wishlists',
      'anon', null, 'select * from public.wishlists', 'blocked');
    results := results || pg_temp.av_expect('Wishlists', 'A signed-out visitor cannot add to a wishlist',
      'anon', null, format('insert into public.wishlists (vehicle_id) values (%L)', car1), 'denied');
    results := results || pg_temp.av_expect('Wishlists', 'A customer can save a vehicle',
      'authenticated', alice, format('insert into public.wishlists (vehicle_id) values (%L)', car1), 'rows=1');
    results := results || pg_temp.av_expect('Wishlists', 'The same vehicle cannot be saved twice',
      'authenticated', alice, format('insert into public.wishlists (vehicle_id) values (%L)', car1), 'error:23505');
    results := results || pg_temp.av_expect('Wishlists', 'The site''s own "add unless already there" request is allowed and adds nothing twice',
      'authenticated', alice,
      format('insert into public.wishlists (vehicle_id) values (%L) on conflict (user_id, vehicle_id) do nothing', car1), 'rows=0');
    results := results || pg_temp.av_expect('Wishlists', 'A customer cannot save a vehicle under someone else''s account',
      'authenticated', alice,
      format('insert into public.wishlists (user_id, vehicle_id) values (%L, %L)', bob, car2), 'denied');
    results := results || pg_temp.av_expect('Wishlists', 'A customer sees their own wishlist',
      'authenticated', alice, 'select * from public.wishlists', 'rows=1');
    results := results || pg_temp.av_expect('Wishlists', 'Another customer sees none of it',
      'authenticated', bob, 'select * from public.wishlists', 'rows=0');
    results := results || pg_temp.av_expect('Wishlists', 'Another customer cannot remove from it',
      'authenticated', bob, 'delete from public.wishlists', 'rows=0');
    results := results || pg_temp.av_expect('Wishlists', 'An administrator can read wishlists',
      'authenticated', boss, format('select * from public.wishlists where user_id = %L', alice), 'rows=1');
    results := results || pg_temp.av_expect('Wishlists', 'A customer can remove their own saved vehicle',
      'authenticated', alice, format('delete from public.wishlists where vehicle_id = %L', car1), 'rows=1');

    -- -----------------------------------------------------------------------
    -- Saved configurations
    -- -----------------------------------------------------------------------
    results := results || pg_temp.av_expect('Configurations', 'A signed-out visitor cannot read saved configurations',
      'anon', null, 'select * from public.saved_configurations', 'blocked');
    results := results || pg_temp.av_expect('Configurations', 'A customer can save a configuration',
      'authenticated', alice,
      format('insert into public.saved_configurations (vehicle_id, configuration_name, configuration_data) values (%L, ''Weekend'', ''{"paint": "midnight-blue"}'')', car1),
      'rows=1');
    results := results || pg_temp.av_expect('Configurations', 'The same name cannot be used twice for one car, whatever the capitals',
      'authenticated', alice,
      format('insert into public.saved_configurations (vehicle_id, configuration_name, configuration_data) values (%L, ''WEEKEND'', ''{}'')', car1),
      'error:23505');
    results := results || pg_temp.av_expect('Configurations', 'A configuration cannot be saved under someone else''s account',
      'authenticated', alice,
      format('insert into public.saved_configurations (user_id, vehicle_id, configuration_name, configuration_data) values (%L, %L, ''Planted'', ''{}'')', bob, car1),
      'denied');
    results := results || pg_temp.av_expect('Configurations', 'An oversized configuration is refused',
      'authenticated', alice,
      format('insert into public.saved_configurations (vehicle_id, configuration_name, configuration_data) values (%L, ''Huge'', jsonb_build_object(''x'', repeat(''a'', 5000)))', car1),
      'error:23514');
    results := results || pg_temp.av_expect('Configurations', 'Another customer cannot read it',
      'authenticated', bob, 'select * from public.saved_configurations', 'rows=0');
    results := results || pg_temp.av_expect('Configurations', 'Another customer cannot change it',
      'authenticated', bob, 'update public.saved_configurations set configuration_name = ''Hacked''', 'rows=0');
    results := results || pg_temp.av_expect('Configurations', 'Another customer cannot delete it',
      'authenticated', bob, 'delete from public.saved_configurations', 'rows=0');
    results := results || pg_temp.av_expect('Configurations', 'Its owner can rename it',
      'authenticated', alice, 'update public.saved_configurations set configuration_name = ''Sunday''', 'rows=1');
    results := results || pg_temp.av_expect('Configurations', 'Its owner cannot hand it to another account',
      'authenticated', alice, format('update public.saved_configurations set user_id = %L', bob), 'denied');
    results := results || pg_temp.av_expect('Configurations', 'Its owner can delete it',
      'authenticated', alice, 'delete from public.saved_configurations', 'rows=1');

    -- -----------------------------------------------------------------------
    -- Enquiries
    -- -----------------------------------------------------------------------
    results := results || pg_temp.av_expect('Enquiries', 'A signed-out visitor cannot read enquiries',
      'anon', null, 'select * from public.enquiries', 'blocked');
    results := results || pg_temp.av_expect('Enquiries', 'A signed-out visitor cannot send an enquiry',
      'anon', null,
      'insert into public.enquiries (name, email, message) values (''Anon'', ''anon@example.invalid'', ''A message long enough.'')',
      'denied');
    results := results || pg_temp.av_expect('Enquiries', 'A customer can send an enquiry',
      'authenticated', alice,
      format('insert into public.enquiries (vehicle_id, name, email, phone, message) values (%L, ''Alice Example'', ''alice@example.invalid'', ''+44 20 0000 0000'', ''Is this car still available?'')', car1),
      'rows=1');
    results := results || pg_temp.av_expect('Enquiries', 'The same message about the same car is not stored twice',
      'authenticated', alice,
      format('insert into public.enquiries (vehicle_id, name, email, message) values (%L, ''Alice Example'', ''alice@example.invalid'', ''  IS THIS CAR STILL AVAILABLE?  '')', car1),
      'error:23505');
    results := results || pg_temp.av_expect('Enquiries', 'A customer cannot send an enquiry in someone else''s name',
      'authenticated', alice,
      format('insert into public.enquiries (user_id, name, email, message) values (%L, ''Bob Example'', ''bob@example.invalid'', ''Planted under another account.'')', bob),
      'denied');
    results := results || pg_temp.av_expect('Enquiries', 'A customer cannot set the status when sending',
      'authenticated', alice,
      'insert into public.enquiries (name, email, message, status) values (''Alice Example'', ''alice@example.invalid'', ''Trying to set the status.'', ''closed'')',
      'denied');
    results := results || pg_temp.av_expect('Enquiries', 'An address that is not an email is refused',
      'authenticated', alice,
      'insert into public.enquiries (name, email, message) values (''Alice Example'', ''not-an-email'', ''A message long enough.'')',
      'error:23514');
    results := results || pg_temp.av_expect('Enquiries', 'A message that is too short is refused',
      'authenticated', alice,
      'insert into public.enquiries (name, email, message) values (''Alice Example'', ''alice@example.invalid'', ''Hi'')',
      'error:23514');
    results := results || pg_temp.av_expect('Enquiries', 'A customer sees their own enquiry',
      'authenticated', alice, 'select * from public.enquiries', 'rows=1');
    results := results || pg_temp.av_expect('Enquiries', 'Another customer sees none of it',
      'authenticated', bob, 'select * from public.enquiries', 'rows=0');
    results := results || pg_temp.av_expect('Enquiries', 'A customer cannot change the status afterwards',
      'authenticated', alice, 'update public.enquiries set status = ''answered''', 'rows=0');
    results := results || pg_temp.av_expect('Enquiries', 'A customer cannot rewrite a sent message',
      'authenticated', alice, 'update public.enquiries set message = ''Something else entirely.''', 'denied');
    results := results || pg_temp.av_expect('Enquiries', 'A customer cannot delete an enquiry',
      'authenticated', alice, 'delete from public.enquiries', 'rows=0');
    results := results || pg_temp.av_expect('Enquiries', 'An administrator can read enquiries',
      'authenticated', boss, format('select * from public.enquiries where user_id = %L', alice), 'rows=1');
    results := results || pg_temp.av_expect('Enquiries', 'An administrator can change the status',
      'authenticated', boss,
      format('update public.enquiries set status = ''answered'' where user_id = %L', alice), 'rows=1');
    results := results || pg_temp.av_expect('Enquiries', 'Even an administrator cannot rewrite a customer''s message',
      'authenticated', boss,
      format('update public.enquiries set message = ''Rewritten by staff.'' where user_id = %L', alice), 'denied');

    -- Four more bring the day's total to five; the sixth must be refused.
    for i in 1..4 loop
      perform pg_temp.av_try('authenticated', alice,
        format('insert into public.enquiries (name, email, message) values (''Alice Example'', ''alice@example.invalid'', ''General question number %s.'')', i));
    end loop;
    results := results || pg_temp.av_expect('Enquiries', 'A sixth enquiry within 24 hours is refused',
      'authenticated', alice,
      'insert into public.enquiries (name, email, message) values (''Alice Example'', ''alice@example.invalid'', ''One enquiry too many today.'')',
      'error:P0001');

    -- The reply to an enquiry (the customer dashboard).
    results := results || pg_temp.av_expect('Enquiries', 'A customer cannot write the reply to their own enquiry',
      'authenticated', alice, 'update public.enquiries set response = ''I answer myself.''', 'rows=0');
    results := results || pg_temp.av_expect('Enquiries', 'Another customer cannot write a reply either',
      'authenticated', bob, 'update public.enquiries set response = ''Planted reply.''', 'rows=0');
    results := results || pg_temp.av_expect('Enquiries', 'An administrator can reply',
      'authenticated', boss,
      format('update public.enquiries set response = ''Thank you. This is the reply.'' where user_id = %L and message = ''General question number 1.''', alice),
      'rows=1');
    select e.status into txt from public.enquiries e
    where e.user_id = alice and e.message = 'General question number 1.';
    results := results || pg_temp.av_fact(
      'Enquiries', 'An enquiry with a reply counts as answered', txt = 'answered', txt);
    results := results || pg_temp.av_expect('Enquiries', 'The customer can read the reply',
      'authenticated', alice, 'select * from public.enquiries where response is not null', 'rows=1');
    results := results || pg_temp.av_expect('Enquiries', 'Another customer cannot read the reply',
      'authenticated', bob, 'select * from public.enquiries where response is not null', 'rows=0');
    results := results || pg_temp.av_expect('Enquiries', 'An empty reply is refused',
      'authenticated', boss,
      format('update public.enquiries set response = ''   '' where user_id = %L and message = ''General question number 2.''', alice),
      'error:23514');

    -- -----------------------------------------------------------------------
    -- Test-drive bookings
    -- -----------------------------------------------------------------------
    results := results || pg_temp.av_expect('Bookings', 'A signed-out visitor cannot read bookings',
      'anon', null, 'select * from public.test_drive_bookings', 'blocked');
    results := results || pg_temp.av_expect('Bookings', 'A signed-out visitor cannot request a test drive',
      'anon', null,
      format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, ''10:00'', ''Anon'', ''+44 20 0000 0000'')', car1, tomorrow),
      'denied');
    results := results || pg_temp.av_expect('Bookings', 'A customer can request a test drive',
      'authenticated', alice,
      format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, ''10:00'', ''Alice Example'', ''+44 20 0000 0000'')', car1, tomorrow),
      'rows=1');
    results := results || pg_temp.av_expect('Bookings', 'A second open request for the same car and day is refused',
      'authenticated', alice,
      format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, ''15:00'', ''Alice Example'', ''+44 20 0000 0000'')', car1, tomorrow),
      'error:23505');
    results := results || pg_temp.av_expect('Bookings', 'A date in the past is refused',
      'authenticated', alice,
      format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, ''10:00'', ''Alice Example'', ''+44 20 0000 0000'')', car2, to_char(current_date - 1, 'YYYY-MM-DD')),
      'error:P0001');
    results := results || pg_temp.av_expect('Bookings', 'A request cannot be filed under someone else''s account',
      'authenticated', alice,
      format('insert into public.test_drive_bookings (user_id, vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, %L, ''10:00'', ''Bob Example'', ''+44 20 0000 0000'')', bob, car2, tomorrow),
      'denied');
    results := results || pg_temp.av_expect('Bookings', 'A customer cannot confirm their own request',
      'authenticated', alice, 'update public.test_drive_bookings set status = ''confirmed''', 'blocked');
    results := results || pg_temp.av_expect('Bookings', 'A customer cannot mark their own request as completed',
      'authenticated', alice, 'update public.test_drive_bookings set status = ''completed''', 'blocked');
    results := results || pg_temp.av_expect('Bookings', 'A customer cannot move a request to another day',
      'authenticated', alice,
      format('update public.test_drive_bookings set preferred_date = %L', to_char(current_date + 30, 'YYYY-MM-DD')),
      'denied');
    results := results || pg_temp.av_expect('Bookings', 'A customer cannot hand a request to another account',
      'authenticated', alice, format('update public.test_drive_bookings set user_id = %L', bob), 'denied');
    results := results || pg_temp.av_expect('Bookings', 'Another customer cannot cancel it',
      'authenticated', bob, 'update public.test_drive_bookings set status = ''cancelled''', 'rows=0');
    results := results || pg_temp.av_expect('Bookings', 'A customer cannot delete a request',
      'authenticated', alice, 'delete from public.test_drive_bookings', 'rows=0');
    results := results || pg_temp.av_expect('Bookings', 'A customer cannot request an already-confirmed booking',
      'authenticated', alice,
      format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone, status) values (%L, %L, ''10:00'', ''Alice Example'', ''+44 20 0000 0000'', ''confirmed'')', car2, tomorrow),
      'denied');
    results := results || pg_temp.av_expect('Bookings', 'A customer sees their own request',
      'authenticated', alice, 'select * from public.test_drive_bookings', 'rows=1');
    results := results || pg_temp.av_expect('Bookings', 'Another customer sees none of it',
      'authenticated', bob, 'select * from public.test_drive_bookings', 'rows=0');
    results := results || pg_temp.av_expect('Bookings', 'An administrator can read and confirm it',
      'authenticated', boss,
      format('update public.test_drive_bookings set status = ''confirmed'' where user_id = %L', alice), 'rows=1');

    -- Withdrawing a request (the customer dashboard).
    results := results || pg_temp.av_expect('Bookings', 'Once confirmed, a request can no longer be cancelled by the customer',
      'authenticated', alice, 'update public.test_drive_bookings set status = ''cancelled''', 'rows=0');
    results := results || pg_temp.av_expect('Bookings', 'A customer can make a second request, for another car',
      'authenticated', alice,
      format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, ''11:00'', ''Alice Example'', ''+44 20 0000 0000'')', car2, tomorrow),
      'rows=1');
    results := results || pg_temp.av_expect('Bookings', 'A customer can cancel their own waiting request',
      'authenticated', alice,
      format('update public.test_drive_bookings set status = ''cancelled'' where vehicle_id = %L', car2), 'rows=1');
    results := results || pg_temp.av_expect('Bookings', 'A cancelled request cannot be reopened by the customer',
      'authenticated', alice,
      format('update public.test_drive_bookings set status = ''pending'' where vehicle_id = %L', car2), 'rows=0');
    select count(*) into n from public.test_drive_bookings b
    where b.user_id = alice and b.updated_at >= b.created_at;
    results := results || pg_temp.av_fact(
      'Bookings', 'Each request records when it last changed', n = 2, n || ' of 2');

    -- Filing and withdrawing over and over is capped: ten requests a day.
    for i in 1..8 loop
      perform pg_temp.av_try('authenticated', alice,
        format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, ''12:00'', ''Alice Example'', ''+44 20 0000 0000'')', car2, to_char(current_date + 40 + i, 'YYYY-MM-DD')));
      perform pg_temp.av_try('authenticated', alice,
        format('update public.test_drive_bookings set status = ''cancelled'' where vehicle_id = %L and status = ''pending''', car2));
    end loop;
    select count(*) into n from public.test_drive_bookings b where b.user_id = alice;
    select t.state || ' ' || coalesce(t.msg, '') into txt
    from pg_temp.av_try('authenticated', alice,
      format('insert into public.test_drive_bookings (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone) values (%L, %L, ''12:00'', ''Alice Example'', ''+44 20 0000 0000'')', car2, to_char(current_date + 60, 'YYYY-MM-DD'))) t;
    results := results || pg_temp.av_fact(
      'Bookings', 'An eleventh request within 24 hours is refused',
      n = 10 and txt = 'P0001 booking_daily_limit', n || ' stored, then: ' || txt);

    -- -----------------------------------------------------------------------
    -- Notifications (the customer dashboard)
    -- -----------------------------------------------------------------------
    select count(*) into n from public.notifications x
    where x.user_id = alice and x.kind = 'booking_received' and x.booking_id is not null;
    results := results || pg_temp.av_fact(
      'Notifications', 'Every test-drive request produced a "request received" notification',
      n = 10, n || ' of 10');

    select count(*) into n from public.notifications x
    where x.user_id = alice and x.kind = 'booking_status';
    select max(x.title) into txt from public.notifications x
    where x.user_id = alice and x.kind = 'booking_status';
    results := results || pg_temp.av_fact(
      'Notifications', 'An administrator confirming a request tells the customer, once; the customer''s own cancellations tell nobody',
      n = 1 and txt = 'Test drive confirmed', n || ' notification(s): ' || coalesce(txt, ''));

    select count(*) into n from public.notifications x
    where x.user_id = alice and x.kind = 'booking_received'
      and x.body like '%not a confirmed appointment%';
    results := results || pg_temp.av_fact(
      'Notifications', 'A "request received" notification says it is not a confirmed appointment',
      n = 10, n || ' of 10');

    select string_agg(x.title, ' | ' order by x.title) into txt from public.notifications x
    where x.user_id = alice and x.kind = 'enquiry_status';
    results := results || pg_temp.av_fact(
      'Notifications', 'A changed status and a reply to an enquiry each tell the customer, once',
      txt = 'AUTOVÉRA replied to your enquiry | Your enquiry has been responded to', txt);

    update auth.users set encrypted_password = 'first-' || tag where id = alice;
    select count(*) into n from public.notifications x
    where x.user_id = alice and x.title = 'Your password was changed';
    results := results || pg_temp.av_fact(
      'Notifications', 'Setting a first password is not reported as a change', n = 0, n || ' notification(s)');
    update auth.users set encrypted_password = 'second-' || tag where id = alice;
    select count(*) into n from public.notifications x
    where x.user_id = alice and x.title = 'Your password was changed';
    results := results || pg_temp.av_fact(
      'Notifications', 'A changed password tells the account''s owner', n = 1, n || ' notification(s)');
    select count(*) into n from public.notifications x
    where x.user_id = alice and x.title = 'Your email address was changed';
    results := results || pg_temp.av_fact(
      'Notifications', 'A changed email address tells the account''s owner', n = 1, n || ' notification(s)');

    select count(*) into n from public.notifications x where x.user_id in (bob, boss, sneak);
    results := results || pg_temp.av_fact(
      'Notifications', 'Nobody else received any of them', n = 0, n || ' stray notification(s)');

    results := results || pg_temp.av_expect('Notifications', 'A signed-out visitor cannot read notifications',
      'anon', null, 'select * from public.notifications', 'blocked');
    results := results || pg_temp.av_expect('Notifications', 'A customer sees their own notifications',
      'authenticated', alice, 'select * from public.notifications', 'rows=15');
    results := results || pg_temp.av_expect('Notifications', 'Another customer sees none of them',
      'authenticated', bob, 'select * from public.notifications', 'rows=0');
    results := results || pg_temp.av_expect('Notifications', 'Not even an administrator can read a customer''s notifications',
      'authenticated', boss, 'select * from public.notifications', 'rows=0');
    results := results || pg_temp.av_expect('Notifications', 'A customer cannot write a notification by hand',
      'authenticated', alice,
      format('insert into public.notifications (user_id, kind, title, body) values (%L, ''account'', ''Made up'', ''Made up.'')', alice),
      'denied');
    results := results || pg_temp.av_expect('Notifications', 'A customer cannot plant a notification on another account',
      'authenticated', alice,
      format('insert into public.notifications (user_id, kind, title, body) values (%L, ''booking_status'', ''Test drive confirmed'', ''Planted.'')', bob),
      'denied');
    results := results || pg_temp.av_expect('Notifications', 'A customer cannot rewrite a notification',
      'authenticated', alice, 'update public.notifications set title = ''Test drive confirmed''', 'denied');
    results := results || pg_temp.av_expect('Notifications', 'A customer cannot call the function that writes notifications',
      'authenticated', alice,
      format('select private.notify(%L, ''account'', ''Made up'', ''Made up.'')', alice), 'denied');
    results := results || pg_temp.av_expect('Notifications', 'Another customer cannot mark them as read',
      'authenticated', bob, 'update public.notifications set read_at = now()', 'rows=0');
    results := results || pg_temp.av_expect('Notifications', 'A customer can mark their own as read',
      'authenticated', alice, 'update public.notifications set read_at = now() where read_at is null', 'rows=15');
    perform pg_temp.av_try('authenticated', alice,
      'update public.notifications set read_at = ''2001-01-01T00:00:00Z''');
    select count(*) into n from public.notifications x
    where x.user_id = alice and (x.read_at is null or x.read_at < now() - interval '1 hour');
    results := results || pg_temp.av_fact(
      'Notifications', 'The time a notification was read is the real one, and cannot be rewritten',
      n = 0, n || ' with a wrong time');
    results := results || pg_temp.av_expect('Notifications', 'A customer cannot delete notifications',
      'authenticated', alice, 'delete from public.notifications', 'denied');

    -- -----------------------------------------------------------------------
    -- Account deletion requests (the customer dashboard)
    -- -----------------------------------------------------------------------
    results := results || pg_temp.av_expect('Account deletion', 'A signed-out visitor cannot read deletion requests',
      'anon', null, 'select * from public.account_deletion_requests', 'blocked');
    results := results || pg_temp.av_expect('Account deletion', 'A signed-out visitor cannot file one',
      'anon', null, 'insert into public.account_deletion_requests (reason) values (''Anon'')', 'denied');
    results := results || pg_temp.av_expect('Account deletion', 'A customer cannot delete their own profile or account directly',
      'authenticated', alice, format('delete from public.profiles where id = %L', alice), 'denied');
    results := results || pg_temp.av_expect('Account deletion', 'A customer can ask for their account to be deleted',
      'authenticated', alice,
      'insert into public.account_deletion_requests (reason) values (''No longer needed.'')', 'rows=1');
    results := results || pg_temp.av_expect('Account deletion', 'A second open request is refused',
      'authenticated', alice,
      'insert into public.account_deletion_requests (reason) values (''Again.'')', 'error:23505');
    results := results || pg_temp.av_expect('Account deletion', 'A customer cannot ask for another account to be deleted',
      'authenticated', alice,
      format('insert into public.account_deletion_requests (user_id, reason) values (%L, ''Planted.'')', bob), 'denied');
    results := results || pg_temp.av_expect('Account deletion', 'A customer cannot set the status when asking',
      'authenticated', bob,
      'insert into public.account_deletion_requests (reason, status) values (''Skip the queue.'', ''declined'')', 'denied');
    results := results || pg_temp.av_expect('Account deletion', 'A customer sees their own request',
      'authenticated', alice, 'select * from public.account_deletion_requests', 'rows=1');
    results := results || pg_temp.av_expect('Account deletion', 'Another customer sees none of it',
      'authenticated', bob, 'select * from public.account_deletion_requests', 'rows=0');
    results := results || pg_temp.av_expect('Account deletion', 'Another customer cannot withdraw it',
      'authenticated', bob, 'update public.account_deletion_requests set status = ''withdrawn''', 'rows=0');
    results := results || pg_temp.av_expect('Account deletion', 'A customer cannot decide their own request',
      'authenticated', alice, 'update public.account_deletion_requests set status = ''declined''', 'blocked');
    results := results || pg_temp.av_expect('Account deletion', 'A customer cannot remove the request''s record',
      'authenticated', alice, 'delete from public.account_deletion_requests', 'denied');
    results := results || pg_temp.av_expect('Account deletion', 'An administrator can read the request',
      'authenticated', boss,
      format('select * from public.account_deletion_requests where user_id = %L', alice), 'rows=1');
    results := results || pg_temp.av_expect('Account deletion', 'Its owner can withdraw it',
      'authenticated', alice, 'update public.account_deletion_requests set status = ''withdrawn''', 'rows=1');
    results := results || pg_temp.av_expect('Account deletion', 'A withdrawn request cannot be reopened; a new one can be made',
      'authenticated', alice, 'update public.account_deletion_requests set status = ''pending''', 'rows=0');
    select count(*) into n from public.notifications x
    where x.user_id = alice and x.title = 'Account deletion requested';
    results := results || pg_temp.av_fact(
      'Account deletion', 'Asking is acknowledged with a notification', n = 1, n || ' notification(s)');

    -- -----------------------------------------------------------------------
    -- The helper functions
    -- -----------------------------------------------------------------------
    results := results || pg_temp.av_expect('Helpers', 'A signed-out visitor cannot call the administrator check',
      'anon', null, 'select private.is_admin()', 'denied');
    results := results || pg_temp.av_expect('Helpers', 'For a customer the administrator check says no',
      'authenticated', alice, 'select 1 where private.is_admin()', 'rows=0');
    results := results || pg_temp.av_expect('Helpers', 'For an administrator it says yes',
      'authenticated', boss, 'select 1 where private.is_admin()', 'rows=1');
    results := results || pg_temp.av_expect('Helpers', 'A customer cannot run the sign-up function by hand',
      'authenticated', alice, 'select private.handle_new_user()', 'blocked');

    -- -----------------------------------------------------------------------
    -- File storage
    -- -----------------------------------------------------------------------
    select string_agg(b.id || '=' || b.public::text, ', ' order by b.id) into txt
    from storage.buckets b where b.id in ('avatars', 'vehicle-images', 'vehicle-models');
    results := results || pg_temp.av_fact(
      'Storage', 'The three buckets exist; avatars is private',
      txt = 'avatars=false, vehicle-images=true, vehicle-models=true', txt);

    select count(*) into n from storage.buckets b
    where b.id in ('avatars', 'vehicle-images', 'vehicle-models')
      and b.file_size_limit is not null
      and coalesce(array_length(b.allowed_mime_types, 1), 0) > 0;
    results := results || pg_temp.av_fact(
      'Storage', 'Every bucket limits file size and file type', n = 3, n || ' of 3');

    results := results || pg_temp.av_expect('Storage', 'A customer can upload a picture into their own avatar folder',
      'authenticated', alice,
      format('insert into storage.objects (bucket_id, name) values (''avatars'', %L)', alice::text || '/avatar.png'),
      'rows=1');
    results := results || pg_temp.av_expect('Storage', 'A customer cannot upload into another customer''s avatar folder',
      'authenticated', alice,
      format('insert into storage.objects (bucket_id, name) values (''avatars'', %L)', bob::text || '/avatar.png'),
      'denied');
    results := results || pg_temp.av_expect('Storage', 'A file that is not a picture is refused as an avatar',
      'authenticated', alice,
      format('insert into storage.objects (bucket_id, name) values (''avatars'', %L)', alice::text || '/script.html'),
      'denied');
    results := results || pg_temp.av_expect('Storage', 'A signed-out visitor cannot upload an avatar',
      'anon', null,
      format('insert into storage.objects (bucket_id, name) values (''avatars'', %L)', alice::text || '/anon.png'),
      'denied');
    results := results || pg_temp.av_expect('Storage', 'Another customer cannot see the picture',
      'authenticated', bob, 'select * from storage.objects where bucket_id = ''avatars''', 'rows=0');
    results := results || pg_temp.av_expect('Storage', 'Another customer cannot replace the picture',
      'authenticated', bob,
      'update storage.objects set metadata = ''{}''::jsonb where bucket_id = ''avatars''', 'rows=0');

    -- Supabase refuses any plain database command that deletes stored files:
    -- only its storage service may, and it says so with a switch. The checks
    -- set that same switch, for this run only, so that what answers is our
    -- own rule and not that guard. Nothing real is removed: the only file
    -- row touched is the one made a few lines up, and it is undone below
    -- with everything else.
    perform set_config('storage.allow_delete_query', 'true', true);
    results := results || pg_temp.av_expect('Storage', 'Another customer cannot delete the picture',
      'authenticated', bob,
      format('delete from storage.objects where bucket_id = ''avatars'' and name = %L', alice::text || '/avatar.png'),
      'rows=0');
    results := results || pg_temp.av_expect('Storage', 'A signed-out visitor cannot delete the picture',
      'anon', null,
      format('delete from storage.objects where bucket_id = ''avatars'' and name = %L', alice::text || '/avatar.png'),
      'blocked');
    results := results || pg_temp.av_expect('Storage', 'Its owner can delete the picture',
      'authenticated', alice,
      format('delete from storage.objects where bucket_id = ''avatars'' and name = %L', alice::text || '/avatar.png'),
      'rows=1');
    perform set_config('storage.allow_delete_query', 'false', true);
    results := results || pg_temp.av_expect('Storage', 'A customer cannot upload a vehicle picture',
      'authenticated', alice,
      format('insert into storage.objects (bucket_id, name) values (''vehicle-images'', ''check-%s.jpg'')', tag),
      'denied');
    results := results || pg_temp.av_expect('Storage', 'A customer cannot upload a 3D model',
      'authenticated', alice,
      format('insert into storage.objects (bucket_id, name) values (''vehicle-models'', ''check-%s.glb'')', tag),
      'denied');
    results := results || pg_temp.av_expect('Storage', 'An administrator can upload a vehicle picture',
      'authenticated', boss,
      format('insert into storage.objects (bucket_id, name) values (''vehicle-images'', ''check-%s.jpg'')', tag),
      'rows=1');

    -- -----------------------------------------------------------------------
    -- What happens when an administrator deletes an account
    -- -----------------------------------------------------------------------
    -- Done here as the database owner, the way Supabase's own Authentication
    -- page does it. (No customer can: see "Account deletion" above.)
    perform pg_temp.av_try('authenticated', alice,
      format('insert into public.wishlists (vehicle_id) values (%L)', car2));
    perform pg_temp.av_try('authenticated', alice,
      format('insert into public.saved_configurations (vehicle_id, configuration_name, configuration_data) values (%L, ''Kept until the end'', ''{}'')', car2));
    select
      (select count(*) from public.wishlists w where w.user_id = alice)
      + (select count(*) from public.saved_configurations c where c.user_id = alice)
      + (select count(*) from public.enquiries e where e.user_id = alice)
      + (select count(*) from public.test_drive_bookings b where b.user_id = alice)
      + (select count(*) from public.notifications x where x.user_id = alice)
      + (select count(*) from public.account_deletion_requests d where d.user_id = alice)
    into n;
    results := results || pg_temp.av_fact(
      'Deleting an account', 'Before: the account holds rows in all six customer tables',
      n >= 30, n || ' rows');

    delete from auth.users where id = alice;
    select
      (select count(*) from public.profiles p where p.id = alice)
      + (select count(*) from public.wishlists w where w.user_id = alice)
      + (select count(*) from public.saved_configurations c where c.user_id = alice)
      + (select count(*) from public.enquiries e where e.user_id = alice)
      + (select count(*) from public.test_drive_bookings b where b.user_id = alice)
      + (select count(*) from public.notifications x where x.user_id = alice)
      + (select count(*) from public.account_deletion_requests d where d.user_id = alice)
    into n;
    results := results || pg_temp.av_fact(
      'Deleting an account', 'After: the profile and everything that belonged to it are gone, with nothing left pointing at them',
      n = 0, n || ' rows left');
    select count(*) into n from public.vehicles v where v.id in (car1, car2);
    results := results || pg_temp.av_fact(
      'Deleting an account', 'The vehicles the account had saved, configured and asked about are untouched',
      n = 2, n || ' of 2');
    select count(*) into n from public.profiles p where p.id in (bob, boss, sneak);
    results := results || pg_temp.av_fact(
      'Deleting an account', 'Every other account is untouched', n = 3, n || ' of 3');

    -- Undo everything the checks did. The results are kept in a variable,
    -- which survives.
    raise exception 'autovera_undo';
  exception when others then
    reset role;
    if sqlerrm <> 'autovera_undo' then
      results := results || jsonb_build_object(
        'area', 'Runner', 'check', 'The checks ran to the end', 'passed', false,
        'expected', 'no unexpected error', 'got', sqlstate || ' ' || sqlerrm);
    end if;
  end;

  return query
  select
    t.ord::integer,
    t.r ->> 'area',
    t.r ->> 'check',
    (t.r ->> 'passed')::boolean,
    t.r ->> 'expected',
    t.r ->> 'got'
  from jsonb_array_elements(results) with ordinality as t (r, ord)
  order by t.ord;
end;
$$;

select * from pg_temp.autovera_security_checks();
