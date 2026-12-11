-- AUTOVÉRA · migration 2 of 3 · security
--
-- Decides, inside the database itself, who may read and write what.
-- The website's own checks are a courtesy; these rules are the lock.
--
-- Three layers, each of which would be enough on its own for most things:
--   1. Permissions: which roles may touch which tables and columns at all.
--   2. Row level security: which ROWS a signed-in visitor may see or change.
--   3. Triggers: rules that hold whatever the first two allow.
--
-- The roles (provided by Supabase):
--   anon           a visitor who is not signed in
--   authenticated  a signed-in visitor, customer or administrator
--   service_role   the secret key, used only from trusted servers
--
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Helper: is the visitor behind this request an administrator?
-- ---------------------------------------------------------------------------
-- "security definer" lets it read the profiles table whatever the caller's
-- own rights are; it only ever answers yes or no about the caller.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Profiles are created and kept in step by the database.
-- ---------------------------------------------------------------------------

-- A new account gets its profile here. The role is always "customer":
-- nothing a visitor sends at sign-up can change that.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    left(new.email, 320),
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- When an account's email changes (after the new address is confirmed), the
-- copy in the profile follows.
create or replace function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = left(new.email, 320)
  where id = new.id;
  return new;
end;
$$;

create or replace trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- Accounts that already existed before this migration get a profile too.
insert into public.profiles (id, email, full_name)
select
  u.id,
  left(u.email, 320),
  nullif(left(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), 120), '')
from auth.users u
on conflict (id) do nothing;

-- A visitor may never change their own role, id, email copy or sign-up
-- date, even if a permission were granted by mistake one day.
create or replace function private.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if new.role is distinct from old.role then
      raise exception 'A role cannot be changed through the web API.'
        using errcode = '42501';
    end if;
    if new.id is distinct from old.id
      or new.email is distinct from old.email
      or new.created_at is distinct from old.created_at
    then
      raise exception 'This part of a profile cannot be changed through the web API.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function private.protect_profile_columns();

-- ---------------------------------------------------------------------------
-- Limits that stop one account from flooding the database.
-- ---------------------------------------------------------------------------

create or replace function private.limit_saved_configurations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.saved_configurations where user_id = new.user_id) >= 50 then
    raise exception 'saved_configuration_limit'
      using errcode = 'P0001', hint = 'At most 50 saved configurations per account.';
  end if;
  return new;
end;
$$;

create or replace trigger saved_configurations_limit
  before insert on public.saved_configurations
  for each row execute function private.limit_saved_configurations();

create or replace function private.limit_wishlists()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.wishlists where user_id = new.user_id) >= 200 then
    raise exception 'wishlist_limit'
      using errcode = 'P0001', hint = 'At most 200 vehicles on a wishlist.';
  end if;
  return new;
end;
$$;

create or replace trigger wishlists_limit
  before insert on public.wishlists
  for each row execute function private.limit_wishlists();

create or replace function private.limit_enquiries()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.enquiries
    where user_id = new.user_id
      and created_at > now() - interval '24 hours'
  ) >= 5 then
    raise exception 'enquiry_limit'
      using errcode = 'P0001', hint = 'At most 5 enquiries per account in 24 hours.';
  end if;
  return new;
end;
$$;

create or replace trigger enquiries_limit
  before insert on public.enquiries
  for each row execute function private.limit_enquiries();

create or replace function private.check_test_drive_booking()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.preferred_date <= current_date then
    raise exception 'booking_date_past'
      using errcode = 'P0001', hint = 'The preferred date must be after today.';
  end if;
  if new.preferred_date > current_date + 365 then
    raise exception 'booking_date_far'
      using errcode = 'P0001', hint = 'The preferred date must be within a year.';
  end if;
  if (
    select count(*)
    from public.test_drive_bookings
    where user_id = new.user_id
      and status in ('pending', 'confirmed')
  ) >= 5 then
    raise exception 'booking_limit'
      using errcode = 'P0001', hint = 'At most 5 open test-drive requests per account.';
  end if;
  return new;
end;
$$;

create or replace trigger test_drive_bookings_check
  before insert on public.test_drive_bookings
  for each row execute function private.check_test_drive_booking();

-- ---------------------------------------------------------------------------
-- Layer 1 · permissions
-- ---------------------------------------------------------------------------
-- Start from nothing, then hand out only what the site needs. This does not
-- depend on whether the project grants access to new tables by default.

revoke all on
  public.profiles,
  public.brands,
  public.vehicles,
  public.vehicle_images,
  public.config_options,
  public.saved_configurations,
  public.wishlists,
  public.enquiries,
  public.test_drive_bookings
from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;

-- The helper schema is closed to everyone except where a rule needs it.
revoke all on schema private from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;
grant usage on schema private to authenticated, service_role;
grant execute on function private.is_admin() to authenticated, service_role;

-- The sign-up service creates accounts, which fires the profile triggers.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema private to supabase_auth_admin;
    grant execute on function private.handle_new_user() to supabase_auth_admin;
    grant execute on function private.handle_user_email_change() to supabase_auth_admin;
  end if;
end;
$$;

-- The catalogue: anyone may read it. Signed-in visitors hold the right to
-- write, but row level security (below) lets only administrators use it.
grant select on
  public.brands, public.vehicles, public.vehicle_images, public.config_options
to anon, authenticated;
grant insert, update, delete on
  public.brands, public.vehicles, public.vehicle_images, public.config_options
to authenticated;

-- Profiles: read, and change three columns only. No insert, no delete, and
-- no column-level right to "role", "email" or "id" at all.
grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url) on public.profiles to authenticated;

-- Customer data. "user_id" is never writable: the database fills it in with
-- the signed-in visitor's own id, so nobody can file a row under another
-- account.
grant select, delete on public.wishlists to authenticated;
grant insert (vehicle_id) on public.wishlists to authenticated;

grant select, delete on public.saved_configurations to authenticated;
grant insert (vehicle_id, configuration_name, configuration_data)
  on public.saved_configurations to authenticated;
grant update (configuration_name, configuration_data)
  on public.saved_configurations to authenticated;

-- "status" is the only column that can be changed after sending, and row
-- level security lets only administrators change it.
grant select, delete on public.enquiries to authenticated;
grant insert (vehicle_id, name, email, phone, message) on public.enquiries to authenticated;
grant update (status) on public.enquiries to authenticated;

grant select, delete on public.test_drive_bookings to authenticated;
grant insert (vehicle_id, preferred_date, preferred_time, contact_name, contact_phone)
  on public.test_drive_bookings to authenticated;
grant update (status) on public.test_drive_bookings to authenticated;

-- The secret key is for trusted servers only and may do everything.
grant all on
  public.profiles,
  public.brands,
  public.vehicles,
  public.vehicle_images,
  public.config_options,
  public.saved_configurations,
  public.wishlists,
  public.enquiries,
  public.test_drive_bookings
to service_role;

-- ---------------------------------------------------------------------------
-- Layer 2 · row level security
-- ---------------------------------------------------------------------------
-- With it switched on, a table shows NO rows to a visitor until a policy
-- says otherwise. (The database's own owner and the secret key are not
-- visitors: they are how the triggers above and trusted servers work.)

alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_images enable row level security;
alter table public.config_options enable row level security;
alter table public.saved_configurations enable row level security;
alter table public.wishlists enable row level security;
alter table public.enquiries enable row level security;
alter table public.test_drive_bookings enable row level security;

-- profiles ------------------------------------------------------------------
drop policy if exists "profiles: read own, admins read all" on public.profiles;
create policy "profiles: read own, admins read all"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- brands --------------------------------------------------------------------
drop policy if exists "brands: anyone can read" on public.brands;
create policy "brands: anyone can read"
  on public.brands for select to anon, authenticated
  using (true);

drop policy if exists "brands: admins add" on public.brands;
create policy "brands: admins add"
  on public.brands for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "brands: admins change" on public.brands;
create policy "brands: admins change"
  on public.brands for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "brands: admins remove" on public.brands;
create policy "brands: admins remove"
  on public.brands for delete to authenticated
  using ((select private.is_admin()));

-- vehicles ------------------------------------------------------------------
drop policy if exists "vehicles: anyone can read" on public.vehicles;
create policy "vehicles: anyone can read"
  on public.vehicles for select to anon, authenticated
  using (true);

drop policy if exists "vehicles: admins add" on public.vehicles;
create policy "vehicles: admins add"
  on public.vehicles for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "vehicles: admins change" on public.vehicles;
create policy "vehicles: admins change"
  on public.vehicles for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "vehicles: admins remove" on public.vehicles;
create policy "vehicles: admins remove"
  on public.vehicles for delete to authenticated
  using ((select private.is_admin()));

-- vehicle_images ------------------------------------------------------------
drop policy if exists "vehicle_images: anyone can read" on public.vehicle_images;
create policy "vehicle_images: anyone can read"
  on public.vehicle_images for select to anon, authenticated
  using (true);

drop policy if exists "vehicle_images: admins add" on public.vehicle_images;
create policy "vehicle_images: admins add"
  on public.vehicle_images for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "vehicle_images: admins change" on public.vehicle_images;
create policy "vehicle_images: admins change"
  on public.vehicle_images for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "vehicle_images: admins remove" on public.vehicle_images;
create policy "vehicle_images: admins remove"
  on public.vehicle_images for delete to authenticated
  using ((select private.is_admin()));

-- config_options ------------------------------------------------------------
drop policy if exists "config_options: anyone can read" on public.config_options;
create policy "config_options: anyone can read"
  on public.config_options for select to anon, authenticated
  using (true);

drop policy if exists "config_options: admins add" on public.config_options;
create policy "config_options: admins add"
  on public.config_options for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "config_options: admins change" on public.config_options;
create policy "config_options: admins change"
  on public.config_options for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "config_options: admins remove" on public.config_options;
create policy "config_options: admins remove"
  on public.config_options for delete to authenticated
  using ((select private.is_admin()));

-- saved_configurations ------------------------------------------------------
drop policy if exists "saved_configurations: read own, admins read all" on public.saved_configurations;
create policy "saved_configurations: read own, admins read all"
  on public.saved_configurations for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "saved_configurations: add own" on public.saved_configurations;
create policy "saved_configurations: add own"
  on public.saved_configurations for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "saved_configurations: change own" on public.saved_configurations;
create policy "saved_configurations: change own"
  on public.saved_configurations for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "saved_configurations: remove own" on public.saved_configurations;
create policy "saved_configurations: remove own"
  on public.saved_configurations for delete to authenticated
  using (user_id = (select auth.uid()));

-- wishlists -----------------------------------------------------------------
drop policy if exists "wishlists: read own, admins read all" on public.wishlists;
create policy "wishlists: read own, admins read all"
  on public.wishlists for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "wishlists: add own" on public.wishlists;
create policy "wishlists: add own"
  on public.wishlists for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "wishlists: remove own" on public.wishlists;
create policy "wishlists: remove own"
  on public.wishlists for delete to authenticated
  using (user_id = (select auth.uid()));

-- enquiries -----------------------------------------------------------------
drop policy if exists "enquiries: read own, admins read all" on public.enquiries;
create policy "enquiries: read own, admins read all"
  on public.enquiries for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "enquiries: send own" on public.enquiries;
create policy "enquiries: send own"
  on public.enquiries for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "enquiries: admins change" on public.enquiries;
create policy "enquiries: admins change"
  on public.enquiries for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "enquiries: admins remove" on public.enquiries;
create policy "enquiries: admins remove"
  on public.enquiries for delete to authenticated
  using ((select private.is_admin()));

-- test_drive_bookings -------------------------------------------------------
drop policy if exists "test_drive_bookings: read own, admins read all" on public.test_drive_bookings;
create policy "test_drive_bookings: read own, admins read all"
  on public.test_drive_bookings for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "test_drive_bookings: request own" on public.test_drive_bookings;
create policy "test_drive_bookings: request own"
  on public.test_drive_bookings for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "test_drive_bookings: admins change" on public.test_drive_bookings;
create policy "test_drive_bookings: admins change"
  on public.test_drive_bookings for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists "test_drive_bookings: admins remove" on public.test_drive_bookings;
create policy "test_drive_bookings: admins remove"
  on public.test_drive_bookings for delete to authenticated
  using ((select private.is_admin()));
