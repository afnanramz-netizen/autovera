-- AUTOVÉRA · the whole database in one file
--
-- WRITTEN BY A SCRIPT: do not edit by hand. Change the files it is made
-- from and run `npm run db:bundle`.
--
-- How to use it: open your Supabase project, go to SQL Editor, paste this
-- whole file and press Run. It creates the tables, the security rules and
-- the storage buckets, then imports the vehicle catalogue. The last result
-- it shows is a count of what was imported.
--
-- Safe to run more than once.
--
-- Made from, in this order:
--   supabase/migrations/20261212100000_tables.sql
--   supabase/migrations/20261212100100_security.sql
--   supabase/migrations/20261212100200_storage.sql
--   supabase/migrations/20261213100000_customer_dashboard.sql
--   supabase/migrations/20261214100000_admin_command_center.sql
--   supabase/seed.sql

-- ===========================================================================
-- supabase/migrations/20261212100000_tables.sql
-- ===========================================================================

-- AUTOVÉRA · migration 1 of 3 · tables
--
-- Creates the nine tables, their constraints and their indexes.
-- Security (who may read and write what) is in migration 2. Until that has
-- run, nobody outside the database can use these tables.
--
-- Safe to run more than once: nothing here is created twice or dropped.

-- Helper functions live in "private", a schema the web API does not expose,
-- so nobody can call them from a browser.
create schema if not exists private;

-- Stamps a row with the time of its latest change.
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- A. profiles: one row per account, created automatically at sign-up.
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  -- A copy of the account's email, kept in step by the database (migration 2).
  email text,
  phone text,
  -- The picture's place in the "avatars" storage bucket: "<user id>/<file>".
  avatar_url text,
  role text not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_role_check check (role in ('customer', 'admin')),
  constraint profiles_full_name_check
    check (full_name is null or char_length(btrim(full_name)) between 1 and 120),
  constraint profiles_email_check
    check (email is null or char_length(email) <= 320),
  constraint profiles_phone_check
    check (phone is null or phone ~ '^[0-9+() .-]{6,24}$'),
  constraint profiles_avatar_url_check
    check (avatar_url is null or char_length(avatar_url) <= 500)
);

comment on table public.profiles is
  'One row per account. Created by a trigger when someone signs up.';
comment on column public.profiles.role is
  'customer or admin. Can only be changed from inside the database, never through the web API.';

-- Finding the administrators is a common question; there are few of them.
create index if not exists profiles_admin_idx
  on public.profiles (id) where role = 'admin';

create or replace trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- B. brands
-- ---------------------------------------------------------------------------
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  logo_url text,
  description text,
  created_at timestamptz not null default now(),
  constraint brands_name_key unique (name),
  constraint brands_slug_key unique (slug),
  constraint brands_name_check check (char_length(btrim(name)) between 1 and 80),
  constraint brands_slug_check
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80)
);

-- ---------------------------------------------------------------------------
-- C. vehicles
-- ---------------------------------------------------------------------------
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete restrict,
  -- The model's name without the make, e.g. "911 GT3 RS".
  name text not null,
  slug text not null,
  -- The id the site's code and visitors' browsers already use, e.g. "atv-001".
  legacy_id text,
  model_year smallint not null,
  -- Illustrative demo price in US dollars. Not an offer of sale.
  price numeric(12, 2) not null,
  description text not null default '',
  -- Everything else the listing knows: engine, drivetrain, highlights, ...
  specifications jsonb not null default '{}'::jsonb,
  category text,
  fuel_type text not null,
  transmission text not null,
  body_type text not null,
  horsepower integer,
  -- Newton metres.
  torque integer,
  -- Kilometres per hour.
  top_speed integer,
  -- Seconds from 0 to 100 km/h.
  acceleration numeric(4, 2),
  -- Address of the web-ready 3D file. Showing it is only allowed when
  -- model_3d ->> 'status' is 'tested'.
  model_3d_url text,
  -- The 3D model's full record: what it really shows, readiness flags,
  -- supported options, and the credit its licence requires.
  model_3d jsonb,
  availability_status text not null default 'Available',
  featured boolean not null default false,
  -- True only when the figures were checked against the manufacturer's data.
  specs_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicles_slug_key unique (slug),
  constraint vehicles_legacy_id_key unique (legacy_id),
  constraint vehicles_name_check check (char_length(btrim(name)) between 1 and 120),
  constraint vehicles_slug_check
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  constraint vehicles_model_year_check check (model_year between 1886 and 2100),
  constraint vehicles_price_check check (price >= 0),
  constraint vehicles_specifications_check
    check (jsonb_typeof(specifications) = 'object'),
  constraint vehicles_fuel_type_check
    check (fuel_type in ('Petrol', 'Mild Hybrid', 'Hybrid', 'Plug-in Hybrid', 'Electric')),
  constraint vehicles_transmission_check
    check (transmission in ('Dual-Clutch', 'Automatic', 'Automated Manual')),
  constraint vehicles_body_type_check
    check (body_type in ('Coupe', 'Convertible', 'Sedan', 'SUV')),
  constraint vehicles_horsepower_check check (horsepower is null or horsepower > 0),
  constraint vehicles_torque_check check (torque is null or torque > 0),
  constraint vehicles_top_speed_check check (top_speed is null or top_speed > 0),
  constraint vehicles_acceleration_check
    check (acceleration is null or acceleration > 0),
  constraint vehicles_model_3d_check
    check (model_3d is null or jsonb_typeof(model_3d) = 'object'),
  -- A 3D file never goes without the record that says what it shows and
  -- whom to credit.
  constraint vehicles_model_3d_url_check
    check (model_3d_url is null or model_3d is not null),
  constraint vehicles_availability_status_check
    check (availability_status in ('Available', 'Reserved', 'Arriving Soon'))
);

create index if not exists vehicles_brand_id_idx on public.vehicles (brand_id);
create index if not exists vehicles_category_idx on public.vehicles (category);
create index if not exists vehicles_body_type_idx on public.vehicles (body_type);
create index if not exists vehicles_availability_idx
  on public.vehicles (availability_status);
create index if not exists vehicles_featured_idx
  on public.vehicles (featured) where featured;
create index if not exists vehicles_price_idx on public.vehicles (price);

create or replace trigger vehicles_set_updated_at
  before update on public.vehicles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- D. vehicle_images
-- ---------------------------------------------------------------------------
create table if not exists public.vehicle_images (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  image_url text not null,
  alt_text text not null default '',
  -- 0 is the cover picture shown on cards.
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint vehicle_images_order_key unique (vehicle_id, display_order),
  constraint vehicle_images_image_url_check
    check (char_length(image_url) between 1 and 1000),
  constraint vehicle_images_display_order_check check (display_order >= 0)
);

-- ---------------------------------------------------------------------------
-- E. config_options: what the Configurator offers for a vehicle.
-- ---------------------------------------------------------------------------
create table if not exists public.config_options (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  -- Which option this is a choice for: paint, finish, wheels, calipers, ...
  category text not null,
  -- The choice as visitors read it, e.g. "Midnight Blue".
  option_name text not null,
  -- The choice as it is saved and put in share links, e.g. "midnight-blue".
  option_value text not null,
  price_adjustment numeric(12, 2) not null default 0,
  asset_url text,
  is_available boolean not null default true,
  -- Extra facts about the choice: its swatch colour, whether it is the
  -- model's own.
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint config_options_choice_key unique (vehicle_id, category, option_value),
  constraint config_options_category_check
    check (category ~ '^[a-z][a-z0-9_-]{0,39}$'),
  constraint config_options_option_name_check
    check (char_length(btrim(option_name)) between 1 and 120),
  constraint config_options_option_value_check
    check (option_value ~ '^[a-z0-9][a-z0-9_-]{0,79}$'),
  constraint config_options_metadata_check check (jsonb_typeof(metadata) = 'object')
);

-- ---------------------------------------------------------------------------
-- F. saved_configurations
-- ---------------------------------------------------------------------------
create table if not exists public.saved_configurations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  -- The choices, as { option: choice }, e.g. { "paint": "midnight-blue" }.
  configuration_data jsonb not null default '{}'::jsonb,
  configuration_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_configurations_data_check
    check (
      jsonb_typeof(configuration_data) = 'object'
      and octet_length(configuration_data::text) <= 4000
    ),
  constraint saved_configurations_name_check
    check (char_length(btrim(configuration_name)) between 1 and 60)
);

-- One name per car per customer, whatever the capital letters.
create unique index if not exists saved_configurations_owner_name_key
  on public.saved_configurations (user_id, vehicle_id, lower(configuration_name));
create index if not exists saved_configurations_vehicle_id_idx
  on public.saved_configurations (vehicle_id);

create or replace trigger saved_configurations_set_updated_at
  before update on public.saved_configurations
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- G. wishlists
-- ---------------------------------------------------------------------------
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- A car is on someone's wishlist once, not twice.
  constraint wishlists_owner_vehicle_key unique (user_id, vehicle_id)
);

create index if not exists wishlists_vehicle_id_idx on public.wishlists (vehicle_id);

-- ---------------------------------------------------------------------------
-- H. enquiries
-- ---------------------------------------------------------------------------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- Null for a general enquiry. Kept (as null) if the car is later removed.
  vehicle_id uuid references public.vehicles (id) on delete set null,
  name text not null,
  email text not null,
  phone text,
  message text not null,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  constraint enquiries_name_check check (char_length(btrim(name)) between 2 and 120),
  constraint enquiries_email_check
    check (char_length(email) <= 320 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint enquiries_phone_check
    check (phone is null or phone ~ '^[0-9+() .-]{6,24}$'),
  constraint enquiries_message_check
    check (char_length(btrim(message)) between 10 and 2000),
  constraint enquiries_status_check
    check (status in ('new', 'in_progress', 'answered', 'closed'))
);

create index if not exists enquiries_user_created_idx
  on public.enquiries (user_id, created_at desc);
create index if not exists enquiries_vehicle_id_idx on public.enquiries (vehicle_id);
create index if not exists enquiries_status_idx on public.enquiries (status);
-- The same message about the same car is only stored once per customer.
create unique index if not exists enquiries_no_repeat_key
  on public.enquiries (
    user_id,
    coalesce(vehicle_id, '00000000-0000-0000-0000-000000000000'::uuid),
    md5(lower(btrim(message)))
  );

-- ---------------------------------------------------------------------------
-- I. test_drive_bookings
-- ---------------------------------------------------------------------------
create table if not exists public.test_drive_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- A car with bookings cannot be deleted by accident.
  vehicle_id uuid not null references public.vehicles (id) on delete restrict,
  preferred_date date not null,
  preferred_time time not null,
  contact_name text not null,
  contact_phone text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  constraint test_drive_bookings_contact_name_check
    check (char_length(btrim(contact_name)) between 2 and 120),
  constraint test_drive_bookings_contact_phone_check
    check (contact_phone ~ '^[0-9+() .-]{6,24}$'),
  constraint test_drive_bookings_status_check
    check (status in ('pending', 'confirmed', 'completed', 'cancelled'))
);

create index if not exists test_drive_bookings_user_created_idx
  on public.test_drive_bookings (user_id, created_at desc);
create index if not exists test_drive_bookings_vehicle_date_idx
  on public.test_drive_bookings (vehicle_id, preferred_date);
create index if not exists test_drive_bookings_status_idx
  on public.test_drive_bookings (status);
-- One open request per customer, car and day.
create unique index if not exists test_drive_bookings_one_open_key
  on public.test_drive_bookings (user_id, vehicle_id, preferred_date)
  where status in ('pending', 'confirmed');

-- ===========================================================================
-- supabase/migrations/20261212100100_security.sql
-- ===========================================================================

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

-- ===========================================================================
-- supabase/migrations/20261212100200_storage.sql
-- ===========================================================================

-- AUTOVÉRA · migration 3 of 3 · file storage
--
-- Three "buckets" (folders for uploaded files) and the rules for each.
--
--   vehicle-images   pictures of cars       public to view, administrators upload
--   vehicle-models   3D model files         public to view, administrators upload
--   avatars          customers' pictures    private: only the owner (and
--                                           administrators) can see or change
--
-- Each bucket also limits the size and the kind of file it accepts, and the
-- storage service enforces that itself on every upload.
--
-- The site's existing 3D models stay where they are (public/models/cars in
-- the code). "vehicle-models" is ready for a later, deliberate move.
--
-- Safe to run more than once.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'vehicle-images', 'vehicle-images', true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  ),
  (
    'vehicle-models', 'vehicle-models', true,
    52428800, -- 50 MB
    array['model/gltf-binary', 'model/gltf+json']
  ),
  (
    'avatars', 'avatars', false,
    2097152, -- 2 MB
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Rules on the files themselves. Storage keeps one row per file in
-- storage.objects, already protected by row level security: with no rule,
-- nobody can list, upload, replace or delete anything.
--
-- Files in a PUBLIC bucket can always be fetched by their web address; that
-- needs no rule. The "read" rules below are about listing and managing.

-- vehicle-images and vehicle-models: administrators manage them.
drop policy if exists "catalogue files: admins read" on storage.objects;
create policy "catalogue files: admins read"
  on storage.objects for select to authenticated
  using (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

drop policy if exists "catalogue files: admins upload" on storage.objects;
create policy "catalogue files: admins upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

drop policy if exists "catalogue files: admins replace" on storage.objects;
create policy "catalogue files: admins replace"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  )
  with check (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

drop policy if exists "catalogue files: admins delete" on storage.objects;
create policy "catalogue files: admins delete"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('vehicle-images', 'vehicle-models')
    and (select private.is_admin())
  );

-- avatars: every file lives in a folder named after its owner's id,
-- "<user id>/<file>". A visitor can only touch files in their own folder.
drop policy if exists "avatars: owner and admins read" on storage.objects;
create policy "avatars: owner and admins read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select private.is_admin())
    )
  );

drop policy if exists "avatars: owner uploads" on storage.objects;
create policy "avatars: owner uploads"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

drop policy if exists "avatars: owner replaces" on storage.objects;
create policy "avatars: owner replaces"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'webp')
  );

drop policy if exists "avatars: owner deletes" on storage.objects;
create policy "avatars: owner deletes"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ===========================================================================
-- supabase/migrations/20261213100000_customer_dashboard.sql
-- ===========================================================================

-- AUTOVÉRA · migration 4 · the customer dashboard
--
-- Adds what the customer dashboard needs on top of the first three files:
--
--   A. Enquiries and test-drive requests remember when they last changed,
--      and an enquiry has a place for AUTOVÉRA's reply.
--   B. A customer may withdraw their own test-drive request while it is
--      still waiting. They can change nothing else about it.
--   C. notifications: short messages for one customer. Only the database
--      writes them, and only when something real has happened.
--   D. account_deletion_requests: a customer asks for their account to be
--      deleted, and an administrator carries it out. Nothing here deletes
--      an account by itself.
--
-- Run the first three migrations before this one.
-- Safe to run more than once: nothing is created twice or dropped.

-- ---------------------------------------------------------------------------
-- A. When a request last changed, and the reply to an enquiry
-- ---------------------------------------------------------------------------

-- The date of the last change. Rows that already exist get the date they
-- were made, once, when the column first appears.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'enquiries' and column_name = 'updated_at'
  ) then
    alter table public.enquiries add column updated_at timestamptz;
    update public.enquiries set updated_at = created_at;
    alter table public.enquiries alter column updated_at set default now();
    alter table public.enquiries alter column updated_at set not null;
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'test_drive_bookings' and column_name = 'updated_at'
  ) then
    alter table public.test_drive_bookings add column updated_at timestamptz;
    update public.test_drive_bookings set updated_at = created_at;
    alter table public.test_drive_bookings alter column updated_at set default now();
    alter table public.test_drive_bookings alter column updated_at set not null;
  end if;
end;
$$;

create or replace trigger enquiries_set_updated_at
  before update on public.enquiries
  for each row execute function private.set_updated_at();

create or replace trigger test_drive_bookings_set_updated_at
  before update on public.test_drive_bookings
  for each row execute function private.set_updated_at();

-- AUTOVÉRA's reply to an enquiry. Empty until an administrator writes one.
alter table public.enquiries add column if not exists response text;

alter table public.enquiries drop constraint if exists enquiries_response_check;
alter table public.enquiries add constraint enquiries_response_check
  check (response is null or char_length(btrim(response)) between 1 and 4000);

comment on column public.enquiries.response is
  'The reply to this enquiry. Written by an administrator; the customer can read it.';

-- An enquiry with a reply counts as answered.
create or replace function private.enquiry_reply_sets_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.response is not null
    and new.response is distinct from old.response
    and new.status in ('new', 'in_progress')
  then
    new.status := 'answered';
  end if;
  return new;
end;
$$;

create or replace trigger enquiries_reply_sets_status
  before update on public.enquiries
  for each row execute function private.enquiry_reply_sets_status();

-- ---------------------------------------------------------------------------
-- B. Withdrawing a test-drive request
-- ---------------------------------------------------------------------------

-- Withdrawing frees a place among the five open requests, so one account
-- could otherwise file and withdraw without end. This caps the day.
create or replace function private.limit_test_drive_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.test_drive_bookings
    where user_id = new.user_id
      and created_at > now() - interval '24 hours'
  ) >= 10 then
    raise exception 'booking_daily_limit'
      using errcode = 'P0001', hint = 'At most 10 test-drive requests per account in 24 hours.';
  end if;
  return new;
end;
$$;

create or replace trigger test_drive_bookings_daily_limit
  before insert on public.test_drive_bookings
  for each row execute function private.limit_test_drive_requests();

-- The only change a customer may make: their own request, from "pending"
-- to "cancelled". The right to write is limited to the "status" column
-- already (migration 2), so the date, the car and the owner stay as sent.
-- Confirming and completing remain an administrator's job.
drop policy if exists "test_drive_bookings: withdraw own pending" on public.test_drive_bookings;
create policy "test_drive_bookings: withdraw own pending"
  on public.test_drive_bookings for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'cancelled');

-- An administrator may write the reply as well as the status. Row level
-- security (migration 2) lets nobody else change an enquiry.
grant update (response) on public.enquiries to authenticated;

-- ---------------------------------------------------------------------------
-- C. notifications
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- What kind of event this is about.
  kind text not null,
  title text not null,
  body text not null,
  -- The request or enquiry it is about, so the page can link to it.
  booking_id uuid references public.test_drive_bookings (id) on delete cascade,
  enquiry_id uuid references public.enquiries (id) on delete cascade,
  -- Empty until its owner has read it.
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_kind_check
    check (kind in ('booking_received', 'booking_status', 'enquiry_status', 'account')),
  constraint notifications_title_check
    check (char_length(btrim(title)) between 1 and 120),
  constraint notifications_body_check
    check (char_length(btrim(body)) between 1 and 600)
);

comment on table public.notifications is
  'Messages for one customer. Written only by database triggers, when something real happens.';

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (user_id) where read_at is null;
create index if not exists notifications_booking_id_idx
  on public.notifications (booking_id) where booking_id is not null;
create index if not exists notifications_enquiry_id_idx
  on public.notifications (enquiry_id) where enquiry_id is not null;

-- Writes one notification. Called only by the triggers below; nobody can
-- call it through the web API.
--
-- A notification is a courtesy. If one cannot be written for any reason,
-- the thing it reports (a request, a password change) still goes through.
create or replace function private.notify(
  p_user uuid,
  p_kind text,
  p_title text,
  p_body text,
  p_booking uuid default null,
  p_enquiry uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, title, body, booking_id, enquiry_id)
  values (p_user, p_kind, left(p_title, 120), left(p_body, 600), p_booking, p_enquiry);

  -- An account keeps its 200 most recent notifications.
  delete from public.notifications n
  where n.user_id = p_user
    and n.id in (
      select o.id
      from public.notifications o
      where o.user_id = p_user
      order by o.created_at desc, o.id
      offset 200
    );
exception when others then
  null;
end;
$$;

-- "Porsche 911 GT3 RS", for the sentences below.
create or replace function private.vehicle_label(p_vehicle uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select b.name || ' ' || v.name
      from public.vehicles v
      join public.brands b on b.id = v.brand_id
      where v.id = p_vehicle
    ),
    'vehicle'
  );
$$;

-- A new test-drive request: say that it arrived, and that it is a request.
create or replace function private.notify_booking_received()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pending' then
    perform private.notify(
      new.user_id,
      'booking_received',
      'Test-drive request received',
      format(
        'Your request for the %s on %s at %s has been stored and is waiting for a reply. It is a request, not a confirmed appointment.',
        private.vehicle_label(new.vehicle_id),
        to_char(new.preferred_date, 'FMDD Mon YYYY'),
        to_char(new.preferred_time, 'HH24:MI')
      ),
      new.id,
      null
    );
  end if;
  return new;
end;
$$;

create or replace trigger test_drive_bookings_notify_received
  after insert on public.test_drive_bookings
  for each row execute function private.notify_booking_received();

-- A request's status changed. A customer who withdraws their own request
-- did it themselves and is not told about it.
create or replace function private.notify_booking_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  car text := private.vehicle_label(new.vehicle_id);
  day text := to_char(new.preferred_date, 'FMDD Mon YYYY');
  hour text := to_char(new.preferred_time, 'HH24:MI');
begin
  if (select auth.uid()) is not distinct from new.user_id then
    return new;
  end if;

  if new.status = 'confirmed' then
    perform private.notify(new.user_id, 'booking_status', 'Test drive confirmed',
      format('Your test drive of the %s on %s at %s has been confirmed.', car, day, hour),
      new.id, null);
  elsif new.status = 'completed' then
    perform private.notify(new.user_id, 'booking_status', 'Test drive completed',
      format('Your test drive of the %s on %s has been marked as completed.', car, day),
      new.id, null);
  elsif new.status = 'cancelled' then
    perform private.notify(new.user_id, 'booking_status', 'Test-drive request cancelled',
      format('Your request for the %s on %s at %s has been cancelled by AUTOVÉRA.', car, day, hour),
      new.id, null);
  elsif new.status = 'pending' then
    perform private.notify(new.user_id, 'booking_status', 'Test-drive request reopened',
      format('Your request for the %s on %s at %s is waiting for a reply again.', car, day, hour),
      new.id, null);
  end if;
  return new;
end;
$$;

create or replace trigger test_drive_bookings_notify_status
  after update of status on public.test_drive_bookings
  for each row
  when (old.status is distinct from new.status)
  execute function private.notify_booking_status();

-- An enquiry was replied to, or its status changed.
create or replace function private.notify_enquiry_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  subject text := case
    when new.vehicle_id is null then 'your general enquiry'
    else 'your enquiry about the ' || private.vehicle_label(new.vehicle_id)
  end;
begin
  if new.response is not null and new.response is distinct from old.response then
    perform private.notify(new.user_id, 'enquiry_status', 'AUTOVÉRA replied to your enquiry',
      format('There is a reply to %s.', subject), null, new.id);
  elsif new.status is distinct from old.status then
    if new.status = 'in_progress' then
      perform private.notify(new.user_id, 'enquiry_status', 'Your enquiry is being looked at',
        format('AUTOVÉRA has started work on %s.', subject), null, new.id);
    elsif new.status = 'answered' then
      perform private.notify(new.user_id, 'enquiry_status', 'Your enquiry has been responded to',
        format('AUTOVÉRA has responded to %s.', subject), null, new.id);
    elsif new.status = 'closed' then
      perform private.notify(new.user_id, 'enquiry_status', 'Your enquiry has been closed',
        format('AUTOVÉRA has closed %s.', subject), null, new.id);
    end if;
  end if;
  return new;
end;
$$;

create or replace trigger enquiries_notify_status
  after update on public.enquiries
  for each row
  when (old.status is distinct from new.status or old.response is distinct from new.response)
  execute function private.notify_enquiry_status();

-- The account itself: a changed password or email address.
create or replace function private.notify_password_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(new.id, 'account', 'Your password was changed',
    'The password for your AUTOVÉRA account was changed. If that was not you, reset your password straight away.');
  return new;
end;
$$;

create or replace trigger on_auth_user_password_changed
  after update of encrypted_password on auth.users
  for each row
  when (
    old.encrypted_password is not null
    and old.encrypted_password is distinct from new.encrypted_password
  )
  execute function private.notify_password_changed();

create or replace function private.notify_email_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(new.id, 'account', 'Your email address was changed',
    'The email address you sign in with was changed. If that was not you, reset your password straight away.');
  return new;
end;
$$;

-- Its name puts it after "on_auth_user_email_changed" (migration 2), which
-- copies the new address into the profile first.
create or replace trigger on_auth_user_email_changed_notify
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.notify_email_changed();

-- Marking as read is the one change a customer may make, and the time
-- recorded is the real one, whatever was sent.
create or replace function private.protect_notification_read()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.read_at := coalesce(old.read_at, now());
  end if;
  return new;
end;
$$;

create or replace trigger notifications_protect_read
  before update on public.notifications
  for each row execute function private.protect_notification_read();

-- ---------------------------------------------------------------------------
-- D. account_deletion_requests
-- ---------------------------------------------------------------------------
-- A customer cannot delete an account from the website: that would need a
-- key the website must never hold. They ask here instead. An administrator
-- then deletes the account in Supabase's own Authentication page, and the
-- database removes everything that belonged to it (every customer table
-- points at the profile with "on delete cascade"). The request goes with it.
create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  -- Why, if the customer wishes to say.
  reason text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint account_deletion_requests_status_check
    check (status in ('pending', 'withdrawn', 'declined')),
  constraint account_deletion_requests_reason_check
    check (reason is null or char_length(btrim(reason)) between 1 and 500)
);

comment on table public.account_deletion_requests is
  'A customer''s request to have their account deleted. Carried out by an administrator, never by the website.';

-- One open request per account.
create unique index if not exists account_deletion_requests_one_open_key
  on public.account_deletion_requests (user_id) where status = 'pending';
create index if not exists account_deletion_requests_status_idx
  on public.account_deletion_requests (status);

create or replace trigger account_deletion_requests_set_updated_at
  before update on public.account_deletion_requests
  for each row execute function private.set_updated_at();

create or replace function private.limit_deletion_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.account_deletion_requests
    where user_id = new.user_id
      and created_at > now() - interval '24 hours'
  ) >= 3 then
    raise exception 'deletion_request_limit'
      using errcode = 'P0001', hint = 'At most 3 deletion requests per account in 24 hours.';
  end if;
  return new;
end;
$$;

create or replace trigger account_deletion_requests_limit
  before insert on public.account_deletion_requests
  for each row execute function private.limit_deletion_requests();

create or replace function private.notify_deletion_requested()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(new.user_id, 'account', 'Account deletion requested',
    'Your request to delete your AUTOVÉRA account has been stored. Nothing has been deleted yet, and you can withdraw the request from your account settings.');
  return new;
end;
$$;

create or replace trigger account_deletion_requests_notify
  after insert on public.account_deletion_requests
  for each row execute function private.notify_deletion_requested();

-- ---------------------------------------------------------------------------
-- Permissions and row level security for the two new tables
-- ---------------------------------------------------------------------------
revoke all on public.notifications, public.account_deletion_requests
from public, anon, authenticated;

-- None of the new helpers can be called through the web API.
revoke all on function
  private.enquiry_reply_sets_status(),
  private.limit_test_drive_requests(),
  private.notify(uuid, text, text, text, uuid, uuid),
  private.vehicle_label(uuid),
  private.notify_booking_received(),
  private.notify_booking_status(),
  private.notify_enquiry_status(),
  private.notify_password_changed(),
  private.notify_email_changed(),
  private.protect_notification_read(),
  private.limit_deletion_requests(),
  private.notify_deletion_requested()
from public, anon, authenticated;

-- The sign-in service changes passwords and email addresses, which fires
-- the two account triggers.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function private.notify_password_changed() to supabase_auth_admin;
    grant execute on function private.notify_email_changed() to supabase_auth_admin;
  end if;
end;
$$;

-- Notifications: read, and mark as read. Nothing else, and no right to
-- write one at all.
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Deletion requests: read, file one (with an optional reason), and change
-- the status. Row level security decides which change.
grant select on public.account_deletion_requests to authenticated;
grant insert (reason) on public.account_deletion_requests to authenticated;
grant update (status) on public.account_deletion_requests to authenticated;

grant all on public.notifications, public.account_deletion_requests to service_role;

alter table public.notifications enable row level security;
alter table public.account_deletion_requests enable row level security;

-- notifications ---------------------------------------------------------------
-- Private to their owner: not even an administrator reads them.
drop policy if exists "notifications: read own" on public.notifications;
create policy "notifications: read own"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "notifications: mark own as read" on public.notifications;
create policy "notifications: mark own as read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- account_deletion_requests -----------------------------------------------------
drop policy if exists "account_deletion_requests: read own, admins read all" on public.account_deletion_requests;
create policy "account_deletion_requests: read own, admins read all"
  on public.account_deletion_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

drop policy if exists "account_deletion_requests: ask for own" on public.account_deletion_requests;
create policy "account_deletion_requests: ask for own"
  on public.account_deletion_requests for insert to authenticated
  with check (user_id = (select auth.uid()));

-- A customer may withdraw their own open request, and that is all.
drop policy if exists "account_deletion_requests: withdraw own" on public.account_deletion_requests;
create policy "account_deletion_requests: withdraw own"
  on public.account_deletion_requests for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'withdrawn');

drop policy if exists "account_deletion_requests: admins change" on public.account_deletion_requests;
create policy "account_deletion_requests: admins change"
  on public.account_deletion_requests for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ===========================================================================
-- supabase/migrations/20261214100000_admin_command_center.sql
-- ===========================================================================

-- AUTOVÉRA · migration 5 · the Admin Command Center
--
-- Adds what the administrator's pages (/admin) need on top of migrations 1-4:
--
--   A. Vehicles: a listing can be marked "Sold"; the parts of a listing that
--      must never change through the web API (its address, its built-in id,
--      its 3D model record) are locked, and a built-in listing cannot be
--      deleted from the web.
--   B. vehicle_images: a picture's address must be a secure web address.
--   C. admin_activity: a log of what administrators do. Written only by
--      database triggers, readable only by administrators, never editable.
--   D. enquiry_notes: internal notes on an enquiry. Administrators only.
--   E. admin_preferences: each administrator's own dashboard settings.
--   F. Report functions the dashboard calls: counts, trends, rankings, the
--      customer list, and re-ordering a listing's pictures. Each one checks
--      for itself that the caller is an administrator.
--
-- Run migrations 1-4 before this one.
-- Safe to run more than once: nothing is created twice or dropped.

-- ---------------------------------------------------------------------------
-- A. Vehicles
-- ---------------------------------------------------------------------------

-- "Sold" joins the three availability values the site already knows.
alter table public.vehicles drop constraint if exists vehicles_availability_status_check;
alter table public.vehicles add constraint vehicles_availability_status_check
  check (availability_status in ('Available', 'Reserved', 'Arriving Soon', 'Sold'));

alter table public.vehicles drop constraint if exists vehicles_description_check;
alter table public.vehicles add constraint vehicles_description_check
  check (char_length(description) <= 5000);

-- Lists in the admin pages are sorted by date added and searched often.
create index if not exists vehicles_created_idx on public.vehicles (created_at desc);
create index if not exists profiles_created_idx on public.profiles (created_at desc);
create index if not exists enquiries_created_idx on public.enquiries (created_at desc);
create index if not exists test_drive_bookings_created_idx
  on public.test_drive_bookings (created_at desc);
create index if not exists test_drive_bookings_date_idx
  on public.test_drive_bookings (preferred_date);

-- Three things about a listing are fixed for good as far as the web API is
-- concerned, even for an administrator:
--   * its address (slug) and its built-in id (legacy_id): wishlists, saved
--     configurations, links and the site's code all point at them;
--   * its 3D model record and file address: the model's licence credit and
--     what it really shows are written by hand, not through a form;
--   * a listing that is part of the site's built-in catalogue cannot be
--     deleted: the pages in the code would go on showing a car that the
--     database no longer knew.
-- Migrations and the SQL Editor are not the web API and are not restricted.
create or replace function private.protect_vehicle_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.legacy_id is not null
        or new.model_3d is not null
        or new.model_3d_url is not null
      then
        raise exception 'A new listing cannot carry a built-in id or a 3D model through the web API.'
          using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.id is distinct from old.id
        or new.slug is distinct from old.slug
        or new.legacy_id is distinct from old.legacy_id
        or new.created_at is distinct from old.created_at
        or new.model_3d is distinct from old.model_3d
        or new.model_3d_url is distinct from old.model_3d_url
      then
        raise exception 'A listing''s address, built-in id and 3D model cannot be changed through the web API.'
          using errcode = '42501';
      end if;
    elsif tg_op = 'DELETE' then
      if old.legacy_id is not null then
        raise exception 'A built-in listing cannot be deleted through the web API.'
          using errcode = '42501';
      end if;
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace trigger vehicles_protect_columns
  before insert or update or delete on public.vehicles
  for each row execute function private.protect_vehicle_columns();

-- ---------------------------------------------------------------------------
-- B. Pictures
-- ---------------------------------------------------------------------------
alter table public.vehicle_images drop constraint if exists vehicle_images_image_url_scheme_check;
alter table public.vehicle_images add constraint vehicle_images_image_url_scheme_check
  check (image_url ~ '^https://');

alter table public.vehicle_images drop constraint if exists vehicle_images_alt_text_check;
alter table public.vehicle_images add constraint vehicle_images_alt_text_check
  check (char_length(alt_text) <= 300);

-- ---------------------------------------------------------------------------
-- C. admin_activity
-- ---------------------------------------------------------------------------
create table if not exists public.admin_activity (
  id uuid primary key default gen_random_uuid(),
  -- Who did it. Empty when it was done in the SQL Editor, and after that
  -- administrator's account has been deleted.
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  -- One sentence. Never a customer's name, email address or message.
  description text not null,
  target_type text,
  -- The record it was about. No foreign key: the record may be gone.
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint admin_activity_action_check
    check (action in (
      'vehicle_created', 'vehicle_updated', 'vehicle_deleted', 'vehicle_sold',
      'vehicle_images_changed', 'brand_created',
      'enquiry_status_changed', 'enquiry_replied', 'enquiry_note_added',
      'booking_status_changed', 'deletion_request_updated',
      'role_changed', 'settings_updated'
    )),
  constraint admin_activity_description_check
    check (char_length(btrim(description)) between 1 and 300),
  constraint admin_activity_target_type_check
    check (
      target_type is null
      or target_type in ('vehicle', 'brand', 'enquiry', 'booking', 'customer', 'deletion_request', 'settings')
    ),
  constraint admin_activity_details_check check (jsonb_typeof(details) = 'object')
);

comment on table public.admin_activity is
  'What administrators did, one row each. Written only by database triggers; nobody can change or delete a row through the web API.';

create index if not exists admin_activity_created_idx
  on public.admin_activity (created_at desc);
create index if not exists admin_activity_admin_idx
  on public.admin_activity (admin_id, created_at desc);
create index if not exists admin_activity_target_idx
  on public.admin_activity (target_type, target_id);

-- Writes one line of the log. Called only by the triggers below.
--
-- Only an administrator's own actions through the web API are recorded.
-- Work done in the SQL Editor (the vehicle import, for one) is not, unless
-- the caller says it matters (p_console: a change of someone's role).
-- A customer's own actions are never an administrator's.
create or replace function private.log_admin_action(
  p_action text,
  p_description text,
  p_target_type text default null,
  p_target_id uuid default null,
  p_details jsonb default '{}'::jsonb,
  p_console boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null then
    if not p_console then
      return;
    end if;
  elsif not (select private.is_admin()) then
    return;
  end if;

  insert into public.admin_activity (admin_id, action, description, target_type, target_id, details)
  values (actor, p_action, left(p_description, 300), p_target_type, p_target_id, coalesce(p_details, '{}'::jsonb));
end;
$$;

-- vehicles -------------------------------------------------------------------
create or replace function private.log_vehicle_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  watched text[] := array[
    'brand_id', 'name', 'model_year', 'price', 'description', 'specifications',
    'category', 'fuel_type', 'transmission', 'body_type', 'horsepower',
    'torque', 'top_speed', 'acceleration', 'availability_status', 'featured',
    'specs_verified'
  ];
  col text;
  changed text[] := '{}';
  before_row jsonb;
  after_row jsonb;
  brand_name text;
  label text;
  extra jsonb := '{}'::jsonb;
begin
  if tg_op = 'DELETE' then
    select b.name into brand_name from public.brands b where b.id = old.brand_id;
    perform private.log_admin_action(
      'vehicle_deleted',
      format('Deleted the %s %s from the catalogue.', coalesce(brand_name, ''), old.name),
      'vehicle', old.id, jsonb_build_object('year', old.model_year));
    return old;
  end if;

  select b.name into brand_name from public.brands b where b.id = new.brand_id;
  label := btrim(coalesce(brand_name, '') || ' ' || new.name);

  if tg_op = 'INSERT' then
    perform private.log_admin_action(
      'vehicle_created',
      format('Added the %s to the catalogue.', label),
      'vehicle', new.id, jsonb_build_object('year', new.model_year));
    return new;
  end if;

  before_row := to_jsonb(old);
  after_row := to_jsonb(new);
  foreach col in array watched loop
    if before_row -> col is distinct from after_row -> col then
      changed := changed || col;
    end if;
  end loop;
  if cardinality(changed) = 0 then
    return new;
  end if;

  if 'price' = any (changed) then
    extra := extra || jsonb_build_object('price', jsonb_build_object('from', old.price, 'to', new.price));
  end if;
  if 'availability_status' = any (changed) then
    extra := extra || jsonb_build_object(
      'availability', jsonb_build_object('from', old.availability_status, 'to', new.availability_status));
  end if;

  if 'availability_status' = any (changed) and new.availability_status = 'Sold' then
    perform private.log_admin_action(
      'vehicle_sold',
      format('Marked the %s as sold.', label),
      'vehicle', new.id, jsonb_build_object('fields', to_jsonb(changed)) || extra);
  else
    perform private.log_admin_action(
      'vehicle_updated',
      format('Updated the %s (%s).', label, array_to_string(changed, ', ')),
      'vehicle', new.id, jsonb_build_object('fields', to_jsonb(changed)) || extra);
  end if;
  return new;
end;
$$;

create or replace trigger vehicles_log_change
  after insert or update or delete on public.vehicles
  for each row execute function private.log_vehicle_change();

-- vehicle pictures -------------------------------------------------------------
create or replace function private.log_vehicle_image_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  vehicle uuid := case when tg_op = 'DELETE' then old.vehicle_id else new.vehicle_id end;
begin
  -- Deleting a whole listing removes its pictures too, and that is already
  -- logged once as the listing being deleted. By the time its pictures go,
  -- the listing itself is already gone.
  if tg_op = 'DELETE'
    and not exists (select 1 from public.vehicles v where v.id = old.vehicle_id)
  then
    return old;
  end if;

  perform private.log_admin_action(
    'vehicle_images_changed',
    format(
      '%s a photograph %s the %s.',
      case when tg_op = 'INSERT' then 'Added' else 'Removed' end,
      case when tg_op = 'INSERT' then 'to' else 'from' end,
      private.vehicle_label(vehicle)),
    'vehicle', vehicle,
    jsonb_build_object('change', case when tg_op = 'INSERT' then 'added' else 'removed' end));
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create or replace trigger vehicle_images_log_change
  after insert or delete on public.vehicle_images
  for each row execute function private.log_vehicle_image_change();

-- brands -------------------------------------------------------------------------
create or replace function private.log_brand_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.log_admin_action(
    'brand_created', format('Added the brand %s.', new.name), 'brand', new.id);
  return new;
end;
$$;

create or replace trigger brands_log_created
  after insert on public.brands
  for each row execute function private.log_brand_created();

-- enquiries ------------------------------------------------------------------------
create or replace function private.enquiry_status_label(p_status text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 'new' then 'New'
    when 'in_progress' then 'In progress'
    when 'answered' then 'Responded'
    when 'closed' then 'Closed'
    else p_status
  end;
$$;

create or replace function private.log_enquiry_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  subject text := case
    when new.vehicle_id is null then 'a general enquiry'
    else 'an enquiry about the ' || private.vehicle_label(new.vehicle_id)
  end;
begin
  if new.response is distinct from old.response and new.response is not null then
    perform private.log_admin_action(
      'enquiry_replied',
      format('Replied to %s.', subject),
      'enquiry', new.id,
      jsonb_build_object('status_from', old.status, 'status_to', new.status));
  elsif new.status is distinct from old.status then
    perform private.log_admin_action(
      'enquiry_status_changed',
      format('Changed %s from %s to %s.', subject,
        private.enquiry_status_label(old.status), private.enquiry_status_label(new.status)),
      'enquiry', new.id,
      jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end;
$$;

create or replace trigger enquiries_log_change
  after update on public.enquiries
  for each row
  when (old.status is distinct from new.status or old.response is distinct from new.response)
  execute function private.log_enquiry_change();

-- test-drive requests --------------------------------------------------------------
create or replace function private.log_booking_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.log_admin_action(
    'booking_status_changed',
    format('Changed a test-drive request for the %s from %s to %s.',
      private.vehicle_label(new.vehicle_id), initcap(old.status), initcap(new.status)),
    'booking', new.id,
    jsonb_build_object('from', old.status, 'to', new.status));
  return new;
end;
$$;

create or replace trigger test_drive_bookings_log_change
  after update of status on public.test_drive_bookings
  for each row
  when (old.status is distinct from new.status)
  execute function private.log_booking_change();

-- account-deletion requests ----------------------------------------------------------
create or replace function private.log_deletion_request_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.log_admin_action(
    'deletion_request_updated',
    format('Changed an account-deletion request from %s to %s.', old.status, new.status),
    'deletion_request', new.id,
    jsonb_build_object('from', old.status, 'to', new.status));
  return new;
end;
$$;

create or replace trigger account_deletion_requests_log_change
  after update of status on public.account_deletion_requests
  for each row
  when (old.status is distinct from new.status)
  execute function private.log_deletion_request_change();

-- roles ---------------------------------------------------------------------------------
-- Nobody can change a role through the web API (migration 2). A change made
-- in the SQL Editor is the one way, and it is always written down.
create or replace function private.log_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.log_admin_action(
    'role_changed',
    format('Changed an account''s role from %s to %s.', old.role, new.role),
    'customer', new.id,
    jsonb_build_object('from', old.role, 'to', new.role),
    true);
  return new;
end;
$$;

create or replace trigger profiles_log_role_change
  after update of role on public.profiles
  for each row
  when (old.role is distinct from new.role)
  execute function private.log_role_change();

-- ---------------------------------------------------------------------------
-- D. enquiry_notes
-- ---------------------------------------------------------------------------
create table if not exists public.enquiry_notes (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  admin_id uuid default auth.uid() references public.profiles (id) on delete set null,
  note text not null,
  created_at timestamptz not null default now(),
  constraint enquiry_notes_note_check
    check (char_length(btrim(note)) between 1 and 2000)
);

comment on table public.enquiry_notes is
  'Internal notes on an enquiry. Only administrators can read or write them; the customer never sees them. Notes are never edited or removed.';

create index if not exists enquiry_notes_enquiry_idx
  on public.enquiry_notes (enquiry_id, created_at);

create or replace function private.log_enquiry_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  vehicle uuid;
begin
  select e.vehicle_id into vehicle from public.enquiries e where e.id = new.enquiry_id;
  perform private.log_admin_action(
    'enquiry_note_added',
    case when vehicle is null
      then 'Added an internal note to a general enquiry.'
      else format('Added an internal note to an enquiry about the %s.', private.vehicle_label(vehicle))
    end,
    'enquiry', new.enquiry_id);
  return new;
end;
$$;

create or replace trigger enquiry_notes_log
  after insert on public.enquiry_notes
  for each row execute function private.log_enquiry_note();

-- ---------------------------------------------------------------------------
-- E. admin_preferences
-- ---------------------------------------------------------------------------
create table if not exists public.admin_preferences (
  user_id uuid primary key default auth.uid()
    references public.profiles (id) on delete cascade,
  -- Rows per page in the administrator's lists.
  page_size smallint not null default 20,
  -- The time span the analytics page opens with.
  analytics_range text not null default '90d',
  -- How the vehicle list is drawn.
  vehicle_view text not null default 'table',
  updated_at timestamptz not null default now(),
  constraint admin_preferences_page_size_check check (page_size in (10, 20, 50)),
  constraint admin_preferences_range_check
    check (analytics_range in ('30d', '90d', '12m', 'all')),
  constraint admin_preferences_view_check check (vehicle_view in ('table', 'grid'))
);

create or replace trigger admin_preferences_set_updated_at
  before update on public.admin_preferences
  for each row execute function private.set_updated_at();

create or replace function private.log_preferences_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.log_admin_action(
    'settings_updated', 'Updated dashboard preferences.', 'settings', null,
    jsonb_build_object(
      'page_size', new.page_size,
      'analytics_range', new.analytics_range,
      'vehicle_view', new.vehicle_view));
  return new;
end;
$$;

create or replace trigger admin_preferences_log
  after insert or update on public.admin_preferences
  for each row execute function private.log_preferences_change();

-- ---------------------------------------------------------------------------
-- F. Report functions
-- ---------------------------------------------------------------------------
-- Each starts by asking the database whether the caller is an administrator,
-- and refuses (42501) if not. They are the only way the dashboard asks for
-- totals: the database adds the numbers up and sends back a few lines, not
-- every row.

create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'admin_only' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'vehicles', (
      select jsonb_build_object(
        'total', count(*),
        'available', count(*) filter (where availability_status = 'Available'),
        'reserved', count(*) filter (where availability_status = 'Reserved'),
        'arriving', count(*) filter (where availability_status = 'Arriving Soon'),
        'sold', count(*) filter (where availability_status = 'Sold'),
        'featured', count(*) filter (where featured),
        'brands', count(distinct brand_id))
      from public.vehicles),
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'admins', (select count(*) from public.profiles where role = 'admin'),
    'enquiries', (
      select jsonb_build_object(
        'total', count(*),
        'new', count(*) filter (where status = 'new'),
        'in_progress', count(*) filter (where status = 'in_progress'),
        'answered', count(*) filter (where status = 'answered'),
        'closed', count(*) filter (where status = 'closed'))
      from public.enquiries),
    'bookings', (
      select jsonb_build_object(
        'total', count(*),
        'pending', count(*) filter (where status = 'pending'),
        'confirmed', count(*) filter (where status = 'confirmed'),
        'completed', count(*) filter (where status = 'completed'),
        'cancelled', count(*) filter (where status = 'cancelled'),
        'upcoming', count(*) filter (
          where status in ('pending', 'confirmed') and preferred_date >= current_date))
      from public.test_drive_bookings),
    'wishlist_items', (select count(*) from public.wishlists),
    'deletion_requests_pending', (
      select count(*) from public.account_deletion_requests where status = 'pending')
  );
end;
$$;

-- New enquiries, test-drive requests and sign-ups, counted per day, week or
-- month since a date (or since the beginning when no date is given).
create or replace function public.admin_trends(
  p_since timestamptz default null,
  p_bucket text default 'week'
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if p_bucket not in ('day', 'week', 'month') then
    raise exception 'bad_bucket' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'enquiries', (
      select coalesce(jsonb_agg(jsonb_build_object('day', q.d, 'n', q.n) order by q.d), '[]'::jsonb)
      from (
        select date_trunc(p_bucket, e.created_at at time zone 'UTC')::date as d, count(*) as n
        from public.enquiries e
        where p_since is null or e.created_at >= p_since
        group by 1) q),
    'bookings', (
      select coalesce(jsonb_agg(jsonb_build_object('day', q.d, 'n', q.n) order by q.d), '[]'::jsonb)
      from (
        select date_trunc(p_bucket, b.created_at at time zone 'UTC')::date as d, count(*) as n
        from public.test_drive_bookings b
        where p_since is null or b.created_at >= p_since
        group by 1) q),
    'signups', (
      select coalesce(jsonb_agg(jsonb_build_object('day', q.d, 'n', q.n) order by q.d), '[]'::jsonb)
      from (
        select date_trunc(p_bucket, p.created_at at time zone 'UTC')::date as d, count(*) as n
        from public.profiles p
        where p.role = 'customer' and (p_since is null or p.created_at >= p_since)
        group by 1) q)
  );
end;
$$;

-- Which cars people save, ask about and book; and how the stock divides.
create or replace function public.admin_rankings(p_limit integer default 5)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 5), 1), 20);
begin
  if not (select private.is_admin()) then
    raise exception 'admin_only' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'saved', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.n desc, q.name), '[]'::jsonb)
      from (
        select v.id, v.slug, b.name as brand, v.name, count(*) as n
        from public.wishlists w
        join public.vehicles v on v.id = w.vehicle_id
        join public.brands b on b.id = v.brand_id
        group by v.id, v.slug, b.name, v.name
        order by n desc, v.name
        limit lim) q),
    'enquired', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.n desc, q.name), '[]'::jsonb)
      from (
        select v.id, v.slug, b.name as brand, v.name, count(*) as n
        from public.enquiries e
        join public.vehicles v on v.id = e.vehicle_id
        join public.brands b on b.id = v.brand_id
        group by v.id, v.slug, b.name, v.name
        order by n desc, v.name
        limit lim) q),
    'booked', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.n desc, q.name), '[]'::jsonb)
      from (
        select v.id, v.slug, b.name as brand, v.name, count(*) as n
        from public.test_drive_bookings t
        join public.vehicles v on v.id = t.vehicle_id
        join public.brands b on b.id = v.brand_id
        group by v.id, v.slug, b.name, v.name
        order by n desc, v.name
        limit lim) q),
    'brands', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.vehicles desc, q.name), '[]'::jsonb)
      from (
        select b.name, b.slug,
          count(v.id) as vehicles,
          count(v.id) filter (where v.availability_status = 'Available') as available
        from public.brands b
        join public.vehicles v on v.brand_id = b.id
        group by b.id, b.name, b.slug) q),
    'categories', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.n desc, q.name), '[]'::jsonb)
      from (
        select coalesce(v.category, 'uncategorised') as name, count(*) as n
        from public.vehicles v group by 1) q),
    'body_types', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.n desc, q.name), '[]'::jsonb)
      from (
        select v.body_type as name, count(*) as n
        from public.vehicles v group by 1) q),
    'fuel_types', (
      select coalesce(jsonb_agg(to_jsonb(q) order by q.n desc, q.name), '[]'::jsonb)
      from (
        select v.fuel_type as name, count(*) as n
        from public.vehicles v group by 1) q)
  );
end;
$$;

-- The customer list: one page of accounts with their counts. It reads the
-- sign-in service's own table for one fact only (is the email address
-- confirmed), so it runs with the database owner's rights and checks for
-- itself that the caller is an administrator. No password, token or
-- sign-in record is ever read or returned.
create or replace function public.admin_customers(
  p_search text default null,
  p_role text default null,
  p_sort text default 'newest',
  p_limit integer default 20,
  p_offset integer default 0,
  p_id uuid default null
)
returns table (
  id uuid,
  full_name text,
  email text,
  phone text,
  role text,
  created_at timestamptz,
  email_confirmed boolean,
  wishlist_count bigint,
  enquiry_count bigint,
  booking_count bigint,
  deletion_pending boolean,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  term text := nullif(btrim(left(coalesce(p_search, ''), 80)), '');
  pattern text;
begin
  if not (select private.is_admin()) then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  if p_role is not null and p_role not in ('customer', 'admin') then
    raise exception 'bad_role' using errcode = '22023';
  end if;
  if p_sort not in ('newest', 'oldest', 'name') then
    raise exception 'bad_sort' using errcode = '22023';
  end if;
  if term is not null then
    pattern := '%' || replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.email,
    p.phone,
    p.role,
    p.created_at,
    (u.email_confirmed_at is not null),
    (select count(*) from public.wishlists w where w.user_id = p.id),
    (select count(*) from public.enquiries e where e.user_id = p.id),
    (select count(*) from public.test_drive_bookings t where t.user_id = p.id),
    exists (
      select 1 from public.account_deletion_requests d
      where d.user_id = p.id and d.status = 'pending'),
    count(*) over ()
  from public.profiles p
  left join auth.users u on u.id = p.id
  where (p_id is null or p.id = p_id)
    and (p_role is null or p.role = p_role)
    and (
      pattern is null
      or p.full_name ilike pattern escape '\'
      or p.email ilike pattern escape '\'
    )
  order by
    case when p_sort = 'name' then lower(coalesce(nullif(p.full_name, ''), p.email)) end asc,
    case when p_sort = 'oldest' then p.created_at end asc,
    case when p_sort = 'newest' then p.created_at end desc,
    p.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Puts a listing's pictures in a new order, all at once. The pictures'
-- positions are unique per listing, so changing them one by one would
-- collide: this moves them out of the way first, inside one transaction.
-- It must be given every picture of the listing, each exactly once.
create or replace function public.admin_reorder_vehicle_images(
  p_vehicle uuid,
  p_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'admin_only' using errcode = '42501';
  end if;

  if p_ids is null
    or cardinality(p_ids) = 0
    or (select count(distinct x) from unnest(p_ids) x) <> cardinality(p_ids)
    or exists (
      select 1 from unnest(p_ids) x
      where not exists (
        select 1 from public.vehicle_images i where i.id = x and i.vehicle_id = p_vehicle))
    or (select count(*) from public.vehicle_images i where i.vehicle_id = p_vehicle)
      <> cardinality(p_ids)
  then
    raise exception 'bad_image_order' using errcode = '22023';
  end if;

  update public.vehicle_images
  set display_order = display_order + 100000
  where vehicle_id = p_vehicle;

  update public.vehicle_images i
  set display_order = o.position - 1
  from unnest(p_ids) with ordinality as o (id, position)
  where i.id = o.id and i.vehicle_id = p_vehicle;

  perform private.log_admin_action(
    'vehicle_images_changed',
    format('Changed the order of the photographs of the %s.', private.vehicle_label(p_vehicle)),
    'vehicle', p_vehicle, jsonb_build_object('change', 'reordered'));
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissions and row level security for the new tables and functions
-- ---------------------------------------------------------------------------
revoke all on
  public.admin_activity,
  public.enquiry_notes,
  public.admin_preferences
from public, anon, authenticated;

-- None of the new helpers can be called through the web API.
revoke all on function
  private.protect_vehicle_columns(),
  private.log_admin_action(text, text, text, uuid, jsonb, boolean),
  private.log_vehicle_change(),
  private.log_vehicle_image_change(),
  private.log_brand_created(),
  private.enquiry_status_label(text),
  private.log_enquiry_change(),
  private.log_booking_change(),
  private.log_deletion_request_change(),
  private.log_role_change(),
  private.log_enquiry_note(),
  private.log_preferences_change()
from public, anon, authenticated;

-- The five functions the dashboard calls. Only a signed-in visitor can call
-- them at all, and each refuses anyone who is not an administrator.
revoke all on function
  public.admin_overview(),
  public.admin_trends(timestamptz, text),
  public.admin_rankings(integer),
  public.admin_customers(text, text, text, integer, integer, uuid),
  public.admin_reorder_vehicle_images(uuid, uuid[])
from public, anon, authenticated;

grant execute on function
  public.admin_overview(),
  public.admin_trends(timestamptz, text),
  public.admin_rankings(integer),
  public.admin_customers(text, text, text, integer, integer, uuid),
  public.admin_reorder_vehicle_images(uuid, uuid[])
to authenticated, service_role;

-- The log: read only. Nobody can write a line, change one or remove one
-- through the web API.
grant select on public.admin_activity to authenticated;
-- Notes: read, and add. A note is never edited or removed.
grant select on public.enquiry_notes to authenticated;
grant insert (enquiry_id, note) on public.enquiry_notes to authenticated;
-- Preferences: an administrator's own, three columns.
grant select on public.admin_preferences to authenticated;
grant insert (page_size, analytics_range, vehicle_view) on public.admin_preferences to authenticated;
grant update (page_size, analytics_range, vehicle_view) on public.admin_preferences to authenticated;

grant all on
  public.admin_activity,
  public.enquiry_notes,
  public.admin_preferences
to service_role;

alter table public.admin_activity enable row level security;
alter table public.enquiry_notes enable row level security;
alter table public.admin_preferences enable row level security;

-- admin_activity ---------------------------------------------------------------
drop policy if exists "admin_activity: admins read" on public.admin_activity;
create policy "admin_activity: admins read"
  on public.admin_activity for select to authenticated
  using ((select private.is_admin()));

-- enquiry_notes ----------------------------------------------------------------
drop policy if exists "enquiry_notes: admins read" on public.enquiry_notes;
create policy "enquiry_notes: admins read"
  on public.enquiry_notes for select to authenticated
  using ((select private.is_admin()));

drop policy if exists "enquiry_notes: admins add" on public.enquiry_notes;
create policy "enquiry_notes: admins add"
  on public.enquiry_notes for insert to authenticated
  with check (
    (select private.is_admin())
    and admin_id = (select auth.uid())
  );

-- admin_preferences --------------------------------------------------------------
drop policy if exists "admin_preferences: own, admins only, read" on public.admin_preferences;
create policy "admin_preferences: own, admins only, read"
  on public.admin_preferences for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_admin()));

drop policy if exists "admin_preferences: own, admins only, add" on public.admin_preferences;
create policy "admin_preferences: own, admins only, add"
  on public.admin_preferences for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_admin()));

drop policy if exists "admin_preferences: own, admins only, change" on public.admin_preferences;
create policy "admin_preferences: own, admins only, change"
  on public.admin_preferences for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_admin()))
  with check (user_id = (select auth.uid()) and (select private.is_admin()));

-- ===========================================================================
-- supabase/seed.sql
-- ===========================================================================

-- AUTOVÉRA · vehicle import
--
-- WRITTEN BY A SCRIPT: do not edit by hand. To change it, change the vehicle
-- data in the code and run `npm run db:seed:build`.
--
-- Copies the site's 44 demonstration listings into the database:
-- 14 brands, 44 vehicles, 195 pictures, and 124 Configurator
-- choices for the 4 cars that have a tested 3D model.
--
-- Every listing is a DEMONSTRATION: prices and mileage are illustrative and
-- the specifications have not been checked against the manufacturers' data
-- (specs_verified is false on every row).
--
-- Run the three migrations first. Safe to run more than once: rows are
-- matched by their slug and updated, never added twice.

begin;

-- Brands ---------------------------------------------------------------------
insert into public.brands (name, slug)
values
  ('Porsche', 'porsche'),
  ('Lamborghini', 'lamborghini'),
  ('Ferrari', 'ferrari'),
  ('Mercedes-Benz', 'mercedes-benz'),
  ('Range Rover', 'range-rover'),
  ('BMW', 'bmw'),
  ('Audi', 'audi'),
  ('Bugatti', 'bugatti'),
  ('Rolls-Royce', 'rolls-royce'),
  ('McLaren', 'mclaren'),
  ('Bentley', 'bentley'),
  ('Aston Martin', 'aston-martin'),
  ('Lexus', 'lexus'),
  ('Maserati', 'maserati')
on conflict (slug) do update
set name = excluded.name;

-- Vehicles -------------------------------------------------------------------
insert into public.vehicles (
  brand_id, name, slug, legacy_id, model_year, price, description,
  specifications, category, fuel_type, transmission, body_type, horsepower,
  torque, top_speed, acceleration, model_3d_url, model_3d,
  availability_status, featured, specs_verified
)
select
  b.id, v.name, v.slug, v.legacy_id, v.model_year::smallint, v.price::numeric,
  v.description, v.specifications::jsonb, v.category, v.fuel_type,
  v.transmission, v.body_type, v.horsepower::integer, v.torque::integer,
  v.top_speed::integer, v.acceleration::numeric, v.model_3d_url,
  v.model_3d::jsonb, v.availability_status, v.featured::boolean,
  v.specs_verified::boolean
from (
values
  ('porsche', '911 GT3 RS', 'porsche-911-gt3-rs', 'atv-001', 2023, 241300, 'The GT3 RS is the most track-focused 911 of its generation. A 9,000 rpm flat-six, active aerodynamics and a chassis you can adjust from the steering wheel make it as close to a GT3 race car as a road car gets.', '{"tagline":"A racing car that happens to wear number plates.","engine":"4.0-litre naturally aspirated flat-six","engineShort":"4.0L Flat-6","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed PDK dual-clutch","mileageKm":1450,"exteriorColor":"Black","highlights":{"design":["Swan-neck rear wing with a drag reduction system","Carbon-fibre bonnet, wings and roof"],"performance":["Naturally aspirated engine that revs to 9,000 rpm","Up to 860 kg of downforce at 285 km/h"],"interior":["Full carbon bucket seats trimmed in Race-Tex","Rotary dials on the wheel for damping and differential"]},"features":["Active aerodynamics with DRS","Porsche Ceramic Composite Brakes","Adjustable track suspension","Front-axle lift system","Clubsport package with roll cage"]}'::jsonb, 'sports-cars', 'Petrol', 'Dual-Clutch', 'Coupe', 518, 465, 296, 3.2, '/models/cars/porsche-911/porsche-911-carrera-4s.glb', '{"path":"/models/cars/porsche-911/porsche-911-carrera-4s.glb","format":"glb","fileBytes":1910748,"triangles":475042,"label":"911 Carrera 4S","name":"Porsche 911 Carrera 4S","matchesListing":false,"differenceFromListing":"The listed car is a 911 GT3 RS. We do not have an exact 3D model of it yet, so this view shows a 911 Carrera 4S: the same model line, but a different version with different bodywork.","dimensions":{"length":4.379,"width":1.976,"height":1.256},"status":"tested","testedOn":"2026-12-11","explorerAvailable":true,"configuratorAvailable":true,"hasInterior":false,"interiorViewAvailable":false,"interiorViews":[],"customization":{"paintColor":{"support":"supported","materials":["paint"],"note":"The body paint is its own part with a plain colour, so any colour can be applied."},"paintFinish":{"support":"supported","materials":["paint"],"note":"Gloss, metallic and matte are set through the paint''s metallic, roughness and clearcoat values. The paint also carries a small roughness texture, which has to be switched off for a matte finish."},"wheels":{"support":"partial","materials":["wheel_rim"],"note":"Only the inner rim and the hub can be recoloured. The spokes stay bright metal, because in this model they are one part with the brake discs. Swapping to a different wheel design is not supported: no alternative wheel models exist.","visitorNote":"On this model the colour applies to the inner rim and the hub. The spokes stay bright metal, because they are one part with the brake discs."},"caliperColor":{"support":"supported","materials":["caliper"],"note":"The brake calipers are their own part."},"interiorColor":{"support":"unsupported","materials":[],"note":"This model is exterior only: it has no seats, dashboard or other interior parts, and its windows are opaque."},"interiorMaterial":{"support":"unsupported","materials":[],"note":"This model is exterior only: it has no seats, dashboard or other interior parts, and its windows are opaque."}},"originals":{"paint":{"label":"Silver","hex":"#8e8e8d","finish":"metallic"},"wheels":{"label":"Black","hex":"#191919"},"calipers":{"label":"Yellow","hex":"#ffbe00"},"interior":null},"credit":{"title":"(FREE) Porsche 911 Carrera 4S","author":"Karol Miklas","authorUrl":"https://sketchfab.com/karolmiklas","sourceUrl":"https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0/","shareAlike":true,"changes":"Parts regrouped into 14 named pieces, a duplicate body shell and the ground-shadow plane removed, window glass made opaque, the car centred, and the file compressed for the web.","creditsPath":"/models/cars/porsche-911/CREDITS.txt"},"notes":["The model is a 911 Carrera 4S. The listing is a 911 GT3 RS, so the 3D view must be labelled as a Carrera 4S.","Exterior only. Never offer an interior view.","Doors, bonnet and boot are not separate parts, so nothing opens. The wheels do not spin."],"visitorNotes":["Exterior only: the cabin is not modelled and the windows are opaque.","Doors, bonnet and boot do not open, and the wheels do not turn."]}'::jsonb, 'Available', true, false),
  ('lamborghini', 'Huracán Tecnica', 'lamborghini-huracan-tecnica', 'atv-002', 2023, 249900, 'The Tecnica pairs the 640 cv engine of the Huracán STO with rear-wheel drive and rear-wheel steering. It is the Huracán for drivers who want track precision and everyday composure in one car.', '{"tagline":"The V10 at its most expressive.","engine":"5.2-litre naturally aspirated V10","engineShort":"5.2L V10","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed LDF dual-clutch","mileageKm":2100,"exteriorColor":"Orange","highlights":{"design":["Y-shaped front bumper with an integrated air curtain","Carbon-fibre engine cover and hexagonal exhausts"],"performance":["Naturally aspirated V10 with an 8,500 rpm red line","Rear-wheel steering and torque vectoring"],"interior":["Height-adjustable sport seats in Alcantara","Driver-focused digital cockpit with telemetry"]},"features":["Carbon-ceramic brakes","Rear-wheel steering","ANIMA drive modes: Strada, Sport, Corsa","Magnetorheological suspension","20-inch alloy wheels"]}'::jsonb, 'supercars', 'Petrol', 'Dual-Clutch', 'Coupe', 631, 565, 325, 3.2, '/models/cars/lamborghini-huracan/lamborghini-huracan-coupe.glb', '{"path":"/models/cars/lamborghini-huracan/lamborghini-huracan-coupe.glb","format":"glb","fileBytes":1354100,"triangles":346187,"label":"Huracán coupé","name":"Lamborghini Huracán coupé","matchesListing":false,"differenceFromListing":"The listed car is a Huracán Tecnica. We do not have an exact 3D model of it yet, so this view shows the original Huracán coupé, which has different bodywork.","dimensions":{"length":4.459,"width":2.222,"height":1.186},"status":"tested","testedOn":"2026-12-11","explorerAvailable":true,"configuratorAvailable":true,"hasInterior":true,"interiorViewAvailable":true,"interiorViews":[{"id":"cabin","label":"Cabin","description":"From between the seats, looking forward over the dashboard.","position":[0,0.98,-0.42],"lookAt":[0,0.78,0.6]},{"id":"driver","label":"Driver''s seat","description":"From the driver''s seat, looking over the steering wheel.","position":[0.36,0.98,-0.3],"lookAt":[0.36,0.8,0.6]},{"id":"console","label":"Centre console","description":"Looking down at the centre console between the seats.","position":[0,0.95,-0.3],"lookAt":[0,0.5,0.3]},{"id":"seats","label":"Seats","description":"From the dashboard, looking back at the two seats.","position":[0,1,0.42],"lookAt":[0,0.62,-0.5]}],"customization":{"paintColor":{"support":"supported","materials":["paint"],"note":"The body paint is its own part with a plain colour, so any colour can be applied."},"paintFinish":{"support":"supported","materials":["paint"],"note":"Gloss, metallic and matte are set through the paint''s metallic, roughness and clearcoat values."},"wheels":{"support":"partial","materials":["wheel_rim"],"note":"Wheel colour and finish can be changed. Swapping to a different wheel design is not supported: no alternative wheel models exist, and the four wheels are one merged part."},"caliperColor":{"support":"supported","materials":["caliper"],"note":"The brake calipers are their own part."},"interiorColor":{"support":"supported","materials":["interior_leather"],"note":"The leather areas (the seat cushions, backrests and head restraints) are their own part. The dark plastics (dashboard, centre console, steering wheel, door panels) and the metal trim (the shells on the backs of the seats) are separate parts and can be coloured too."},"interiorMaterial":{"support":"partial","materials":["interior_leather","interior_dark","interior_trim"],"note":"Only the surface finish can change, for example smooth leather to a matte suede look. Patterned materials such as carbon weave, perforated leather or stitching are not supported, because the model has no texture coordinates to place a pattern. The Configurator does not offer the metal seat-back shells (interior_trim): they can be recoloured, but no camera view shows them.","visitorNote":"The suede effect changes how the seats catch the light, and shows most on darker colours. The model cannot show a fabric grain, stitching or perforation."}},"originals":{"paint":{"label":"Orange","hex":"#d94a08","finish":"metallic"},"wheels":{"label":"Silver","hex":"#9ea3a8"},"calipers":{"label":"Red","hex":"#e51f05"},"interior":{"seats":{"label":"Tan","hex":"#733312"},"cabin":{"label":"Black","hex":"#0d0d0d","material":"interior_dark"}}},"credit":{"title":"Lamborghini huracan","author":"jkazulyblanco","authorUrl":"https://sketchfab.com/jkazulyblanco","sourceUrl":"https://sketchfab.com/3d-models/lamborghini-huracan-dc5d8c922ada44cc87d4bd4f7d147929","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","shareAlike":false,"changes":"All textures replaced by plain colour materials, parts regrouped into 20 named pieces, interior materials cleaned up, scaled to real size, and the file compressed for the web.","creditsPath":"/models/cars/lamborghini-huracan/CREDITS.txt"},"notes":["The model is the original Huracán coupé shape. The listing is a Huracán Tecnica, so the 3D view must be labelled as a Huracán coupé.","The only one of the four models with a real interior. It looks right through the windows, and the seats recolour correctly.","Interior view: checked from inside the cabin in the browser after a material fix in Blender. The dashboard, centre console, instrument cluster, steering wheel and door panels are each one clean dark surface (interior_dark); the earlier patchwork of two materials is gone. It is a plain interior: there are no dials, screens, buttons or air vents, because that detail was in the photo textures that were removed. The metal trim (interior_trim) is now only the shells on the backs of the seats and one small part at the base of each seat.","Doors, bonnet and engine cover are not separate parts, so nothing opens. The wheels do not spin."],"visitorNotes":["The cabin is modelled but simplified: it has no dials, screens, buttons or air vents.","Doors, bonnet and engine cover do not open, and the wheels do not turn."]}'::jsonb, 'Available', true, false),
  ('ferrari', '488 GTB', 'ferrari-488-gtb', 'atv-003', 2018, 262000, 'The 488 GTB brought turbocharging back to Ferrari''s mid-engined berlinetta and lost none of the drama. Its V8 responds almost instantly, and the sculpted flanks feed air to the intercoolers while recalling the 308 GTB.', '{"tagline":"The turbocharged V8 that redefined the mid-engined Ferrari.","engine":"3.9-litre twin-turbocharged V8","engineShort":"3.9L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed F1 dual-clutch","mileageKm":11400,"exteriorColor":"Red","highlights":{"design":["Scalloped side intakes inspired by the 308 GTB","Blown rear spoiler integrated into the bodywork"],"performance":["670 cv with near-zero turbo lag","Side Slip Angle Control for confident cornering"],"interior":["Driver-centred cockpit with steering-wheel controls","Hand-stitched leather sport seats"]},"features":["Carbon-ceramic brakes","Manettino drive-mode selector","Magnetorheological dampers","Front-axle lift system","Scuderia Ferrari wing shields"]}'::jsonb, 'supercars', 'Petrol', 'Dual-Clutch', 'Coupe', 661, 760, 330, 3, '/models/cars/ferrari-488/ferrari-488-gtb.glb', '{"path":"/models/cars/ferrari-488/ferrari-488-gtb.glb","format":"glb","fileBytes":2037204,"triangles":579382,"label":"488 GTB with aftermarket body kit","name":"Ferrari 488 GTB with aftermarket body kit","matchesListing":false,"differenceFromListing":"The listed car is a standard 488 GTB. This 3D model is a 488 GTB wearing an aftermarket body kit that is not a factory fitment: a carbon bonnet, a fixed rear wing, a front splitter and side skirts.","dimensions":{"length":4.621,"width":2.247,"height":1.24},"status":"tested","testedOn":"2026-12-11","explorerAvailable":true,"configuratorAvailable":true,"hasInterior":false,"interiorViewAvailable":false,"interiorViews":[],"customization":{"paintColor":{"support":"supported","materials":["paint"],"note":"The body paint is its own part with a plain colour, so any colour can be applied. The carbon bonnet, wing, splitter and skirts are a separate part and keep their own colour.","visitorNote":"The carbon bonnet, rear wing, front splitter and side skirts keep their own dark finish."},"paintFinish":{"support":"supported","materials":["paint"],"note":"Gloss, metallic and matte are set through the paint''s metallic, roughness and clearcoat values."},"wheels":{"support":"partial","materials":["wheel_rim"],"note":"Wheel colour and finish can be changed. Swapping to a different wheel design is not supported: no alternative wheel models exist, and the four wheels are one merged part."},"caliperColor":{"support":"supported","materials":["caliper"],"note":"The brake calipers are their own part."},"interiorColor":{"support":"unsupported","materials":[],"note":"This model is exterior only: it has no seats, dashboard or other interior parts, and its windows are opaque."},"interiorMaterial":{"support":"unsupported","materials":[],"note":"This model is exterior only: it has no seats, dashboard or other interior parts, and its windows are opaque."}},"originals":{"paint":{"label":"Deep Red","hex":"#890d12","finish":"gloss"},"wheels":{"label":"Dark Grey","hex":"#505050"},"calipers":{"label":"Yellow","hex":"#f8eb03"},"interior":null},"credit":{"title":"Ferrari 488GTB 2015","author":"Jayakrishnan Marath","authorUrl":"https://sketchfab.com/jayhystic22","sourceUrl":"https://sketchfab.com/3d-models/ferrari-488gtb-2015-f523b51c1c4a4a8d8b04773aa54efde9","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","shareAlike":false,"changes":"All textures replaced by plain colour materials, the paint changed to a deeper red, detail reduced from 1.46 million to 579,382 triangles, parts regrouped into 19 named pieces, scaled to real size, and the file compressed for the web.","creditsPath":"/models/cars/ferrari-488/CREDITS.txt"},"notes":["The model is not a stock 488 GTB: it has a carbon bonnet, a fixed rear wing, a front splitter and side skirts. The 3D view must be labelled as a 488 GTB with aftermarket body kit.","Exterior only. Never offer an interior view.","The carbon parts are a plain dark colour: the model has no texture coordinates, so a carbon weave pattern cannot be shown.","Doors, bonnet and engine cover are not separate parts, so nothing opens. The wheels do not spin."],"visitorNotes":["Exterior only: the cabin is not modelled and the windows are opaque.","The carbon parts are shown in a plain dark finish, without a weave pattern.","Doors, bonnet and engine cover do not open, and the wheels do not turn."]}'::jsonb, 'Available', true, false),
  ('mercedes-benz', 'AMG GT R', 'mercedes-amg-gt-r', 'atv-004', 2020, 165000, 'The GT R is the hardest-edged AMG GT, shaped by thousands of laps of the Nürburgring. A long bonnet, a front-mid-mounted V8 and rear-wheel steering give it a character quite unlike its mid-engined rivals.', '{"tagline":"Developed in the Green Hell.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed AMG SPEEDSHIFT dual-clutch","mileageKm":9700,"exteriorColor":"Matte grey","highlights":{"design":["Panamericana grille with vertical chrome bars","Wide rear track with a fixed rear wing"],"performance":["Hand-built V8 with dry-sump lubrication","Nine-stage AMG traction control"],"interior":["AMG Performance seats in Nappa leather and microfibre","V8-inspired centre console layout"]},"features":["Active rear-wheel steering","Active underbody aerodynamics","AMG coil-over suspension","AMG Performance exhaust","Burmester surround sound"]}'::jsonb, 'sports-cars', 'Petrol', 'Dual-Clutch', 'Coupe', 577, 700, 318, 3.6, '/models/cars/mercedes-amg-gt/mercedes-amg-gt-r.glb', '{"path":"/models/cars/mercedes-amg-gt/mercedes-amg-gt-r.glb","format":"glb","fileBytes":1173960,"triangles":521304,"label":"AMG GT R","name":"Mercedes-AMG GT R","matchesListing":true,"differenceFromListing":null,"dimensions":{"length":4.551,"width":1.976,"height":1.302},"status":"tested","testedOn":"2026-12-11","explorerAvailable":true,"configuratorAvailable":true,"hasInterior":false,"interiorViewAvailable":false,"interiorViews":[],"customization":{"paintColor":{"support":"supported","materials":["paint"],"note":"The body paint is its own part with a plain colour, so any colour can be applied."},"paintFinish":{"support":"supported","materials":["paint"],"note":"Gloss, metallic and matte are set through the paint''s metallic, roughness and clearcoat values."},"wheels":{"support":"partial","materials":["wheel_rim"],"note":"Wheel colour and finish can be changed. Swapping to a different wheel design is not supported: no alternative wheel models exist, and the four wheels are one merged part."},"caliperColor":{"support":"unsupported","materials":[],"note":"This model has no brake calipers or brake discs behind the wheels."},"interiorColor":{"support":"unsupported","materials":[],"note":"This model is exterior only: it has no seats, dashboard or other interior parts, and its windows are opaque."},"interiorMaterial":{"support":"unsupported","materials":[],"note":"This model is exterior only: it has no seats, dashboard or other interior parts, and its windows are opaque."}},"originals":{"paint":{"label":"Green","hex":"#70bb5a","finish":"metallic"},"wheels":{"label":"Grey","hex":"#7c7c7e"},"calipers":null,"interior":null},"credit":{"title":"AMG Merc GT","author":"KrystofKlestil","authorUrl":"https://sketchfab.com/KrystofKlestil","sourceUrl":"https://sketchfab.com/3d-models/amg-merc-gt-a100d545462848549dfb707764e697a4","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0/","shareAlike":false,"changes":"Showroom floor removed, a damaged front wheel replaced with a mirror copy, parts regrouped into 11 named pieces with plain colour materials, lamp covers recoloured, turned and scaled to real size, and the file compressed for the web.","creditsPath":"/models/cars/mercedes-amg-gt/CREDITS.txt"},"notes":["Exterior only: the cabin is empty and the windows are opaque. Never offer an interior view.","Headlights and tail lights are covers only, with nothing modelled behind them.","There are no brake discs or calipers behind the wheels.","Doors, bonnet and boot are not separate parts, so nothing opens. The wheels do not spin."],"visitorNotes":["Exterior only: the cabin is not modelled and the windows are opaque.","There are no brake discs or calipers behind the wheels, and the lamps are covers with nothing modelled behind them.","Doors, bonnet and boot do not open, and the wheels do not turn."]}'::jsonb, 'Available', true, false),
  ('range-rover', 'Autobiography', 'range-rover-autobiography', 'atv-005', 2021, 148500, 'Autobiography is the Range Rover at full specification: a supercharged V8, air suspension and a cabin finished like a private lounge. It is equally at ease outside a hotel and on a mountain track.', '{"tagline":"The original luxury SUV, in its most complete form.","engine":"5.0-litre supercharged V8","engineShort":"5.0L Supercharged V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed automatic","mileageKm":18600,"exteriorColor":"Black","highlights":{"design":["Floating roof and continuous waistline","Pixel-laser LED headlights with signature running lights"],"performance":["Supercharged V8 with effortless mid-range pull","Terrain Response 2 with electronic air suspension"],"interior":["Semi-aniline leather with 24-way heated and cooled seats","Executive Class rear seats with power recline"]},"features":["Electronic air suspension","Meridian Signature sound system","Panoramic sliding roof","Four-zone climate control","Adaptive cruise with steering assist"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 518, 625, 225, 5.4, null, null, 'Available', true, false),
  ('ferrari', 'F8 Tributo', 'ferrari-f8-tributo', 'atv-006', 2021, 329000, 'The F8 Tributo celebrates Ferrari''s multi-award-winning V8 with 720 cv and aerodynamics taken from the 488 Pista. It is lighter and sharper than the car it replaced, and easier to drive at the limit.', '{"tagline":"A tribute to the most awarded V8 of its era.","engine":"3.9-litre twin-turbocharged V8","engineShort":"3.9L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed F1 dual-clutch","mileageKm":3200,"exteriorColor":"Red","highlights":{"design":["S-Duct front aerodynamics derived from Formula 1","Louvred Lexan rear screen recalling the F40"],"performance":["720 cv from the most powerful V8 in a series Ferrari of its time","Ferrari Dynamic Enhancer for controlled slides"],"interior":["New-generation steering wheel and round air vents","Optional passenger display"]},"features":["Carbon-ceramic brakes","Side Slip Control 6.1","Adaptive front lighting","Carbon-fibre racing seats","Front-axle lift system"]}'::jsonb, 'supercars', 'Petrol', 'Dual-Clutch', 'Coupe', 710, 770, 340, 2.9, null, null, 'Available', false, false),
  ('lamborghini', 'Urus', 'lamborghini-urus', 'atv-007', 2021, 229000, 'The Urus brought Lamborghini performance to the SUV. A twin-turbo V8, active chassis systems and a cabin for five make it the most versatile car the marque has built, at home on a circuit, a motorway or a gravel track.', '{"tagline":"A super sports car with room for five.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed automatic","mileageKm":12800,"exteriorColor":"Yellow","highlights":{"design":["Coupé-like roofline with Y-shaped light signatures","Hexagonal wheel arches and front air intakes"],"performance":["650 cv and 0 to 100 km/h in 3.6 seconds","Six drive modes, from Strada to Sabbia"],"interior":["Flip-up start button and Tamburo drive-mode selector","Twin touchscreens with a digital driver display"]},"features":["Carbon-ceramic brakes","Adaptive air suspension","Active torque vectoring","Rear-wheel steering","Bang & Olufsen 3D sound"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 641, 850, 305, 3.6, null, null, 'Available', false, false),
  ('mercedes-benz', 'Maybach S 580', 'mercedes-maybach-s-580', 'atv-008', 2022, 198700, 'The Maybach S-Class stretches the S-Class wheelbase to create one of the most comfortable rear cabins on the road. Silence, space and craftsmanship are the priorities, with a mild-hybrid V8 providing discreet pace.', '{"tagline":"The rear seat is the best seat.","engine":"4.0-litre twin-turbocharged V8 with 48 V mild-hybrid assist","engineShort":"4.0L V8 Mild Hybrid","drivetrain":"All-wheel drive","transmissionDetail":"9G-TRONIC 9-speed automatic","mileageKm":6300,"exteriorColor":"Dark burgundy","highlights":{"design":["Maybach grille with fine vertical chrome bars","Extended wheelbase with a long rear door"],"performance":["V8 with an integrated starter-generator","AIRMATIC air suspension with a dedicated Maybach mode"],"interior":["Reclining executive rear seats with massage","Nappa leather, open-pore wood and ambient lighting"]},"features":["Executive rear seat package","Burmester 4D surround sound","Rear-axle steering","Active road-noise compensation","Rear refrigerator compartment"]}'::jsonb, 'luxury-sedans', 'Mild Hybrid', 'Automatic', 'Sedan', 496, 700, 250, 4.8, null, null, 'Available', false, false),
  ('mercedes-benz', 'AMG G 63', 'mercedes-amg-g-63', 'atv-009', 2023, 187500, 'The G 63 keeps the upright shape the G-Class has worn since 1979 and adds the full AMG treatment. It will climb almost anything, yet reaches 100 km/h faster than many sports cars and is finished like a limousine inside.', '{"tagline":"An off-road icon with a hand-built V8.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"AMG SPEEDSHIFT TCT 9-speed automatic","mileageKm":1900,"exteriorColor":"Black","highlights":{"design":["Upright silhouette with exposed door hinges","Panamericana grille and side-exit exhausts"],"performance":["Three locking differentials and low-range gearing","AMG RIDE CONTROL adaptive damping"],"interior":["Nappa leather with diamond quilting","Widescreen cockpit with twin 12.3-inch displays"]},"features":["Three locking differentials","AMG Performance exhaust","Adaptive damping","Burmester surround sound","360-degree camera"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 577, 850, 220, 4.5, null, null, 'Reserved', false, false),
  ('porsche', 'Taycan 4S', 'porsche-taycan-4s', 'atv-010', 2022, 118500, 'The Taycan proved that an electric car can drive like a Porsche. An 800-volt architecture brings fast charging and repeatable performance, and the low centre of gravity gives it remarkable poise.', '{"tagline":"Unmistakably a Porsche, entirely electric.","engine":"Dual electric motors with a 93.4 kWh battery","engineShort":"Dual Motor · 93.4 kWh","drivetrain":"All-wheel drive","transmissionDetail":"2-speed automatic on the rear axle","mileageKm":8900,"exteriorColor":"Red","highlights":{"design":["Low, wide stance with four-point LED headlights","Full-width rear light strip"],"performance":["800-volt system for charging at up to 270 kW","Two-speed rear gearbox for launch and efficiency"],"interior":["Curved 16.8-inch digital instrument display","Leather-free interior option"]},"features":["Performance Battery Plus","Adaptive air suspension","Porsche Surface Coated Brakes","Panoramic fixed glass roof","Sport Chrono package"]}'::jsonb, 'electric-performance', 'Electric', 'Automatic', 'Sedan', 563, 650, 250, 4, null, null, 'Available', false, false),
  ('bmw', 'M4 Competition', 'bmw-m4-competition', 'atv-011', 2022, 84900, 'The M4 Competition combines a 510 hp straight-six with a chassis tuned for precision. It is practical enough for daily use and capable enough for a track day, which is exactly what an M car should be.', '{"tagline":"The everyday sports coupé with a race-bred engine.","engine":"3.0-litre twin-turbocharged inline-six","engineShort":"3.0L Twin-Turbo I6","drivetrain":"Rear-wheel drive","transmissionDetail":"8-speed M Steptronic automatic","mileageKm":7200,"exteriorColor":"Matte grey","highlights":{"design":["Tall frameless kidney grille","Carbon-fibre roof and flared arches"],"performance":["S58 engine with strong pull to 7,200 rpm","M Traction Control with ten stages"],"interior":["M Carbon bucket seats","M-specific digital cockpit with head-up display"]},"features":["M Carbon exterior package","Adaptive M suspension","M Drive Professional","Harman Kardon surround sound","Laserlight headlights"]}'::jsonb, 'sports-cars', 'Petrol', 'Automatic', 'Coupe', 503, 650, 250, 3.9, null, null, 'Available', false, false),
  ('bmw', 'M5 Competition', 'bmw-m5-competition', 'atv-012', 2019, 96400, 'The M5 Competition hides 625 hp beneath the calm lines of a 5 Series. M xDrive all-wheel drive, which can send all power to the rear, makes that performance usable in any weather.', '{"tagline":"A business sedan with supercar acceleration.","engine":"4.4-litre twin-turbocharged V8","engineShort":"4.4L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed M Steptronic automatic","mileageKm":24300,"exteriorColor":"Grey","highlights":{"design":["Subtle M bodywork with a carbon-fibre roof","Black kidney grille and quad exhausts"],"performance":["M xDrive with a selectable rear-wheel-drive mode","0 to 100 km/h in 3.3 seconds"],"interior":["Merino leather M multifunction seats","Red M1 and M2 preset buttons on the wheel"]},"features":["M xDrive all-wheel drive","M Sport exhaust","Adaptive M suspension","Bowers & Wilkins Diamond sound","Driving Assistant Professional"]}'::jsonb, 'luxury-sedans', 'Petrol', 'Automatic', 'Sedan', 617, 750, 250, 3.3, null, null, 'Available', false, false),
  ('audi', 'R8 V10 Performance', 'audi-r8-v10-performance', 'atv-013', 2020, 189900, 'The R8 shares its naturally aspirated V10 with Audi''s GT3 race car. Quattro all-wheel drive and a civilised cabin make it one of the easiest supercars to live with, without muting the engine''s voice.', '{"tagline":"The usable supercar, with a V10 soundtrack.","engine":"5.2-litre naturally aspirated V10","engineShort":"5.2L V10","drivetrain":"All-wheel drive","transmissionDetail":"7-speed S tronic dual-clutch","mileageKm":5600,"exteriorColor":"Grey","highlights":{"design":["Wide single-frame grille with honeycomb mesh","Signature side blades and visible engine bay"],"performance":["V10 that revs to 8,700 rpm","Quattro drive with mechanical limited-slip differential"],"interior":["Audi virtual cockpit centred on the driver","Fine Nappa leather with diamond stitching"]},"features":["Carbon-ceramic brakes","Audi magnetic ride","Dynamic steering","Laser LED headlights","Bang & Olufsen sound system"]}'::jsonb, 'supercars', 'Petrol', 'Dual-Clutch', 'Coupe', 612, 580, 331, 3.1, null, null, 'Available', false, false),
  ('audi', 'e-tron GT quattro', 'audi-e-tron-gt-quattro', 'atv-014', 2022, 104900, 'The e-tron GT is Audi''s electric grand tourer: low, wide and built to cover long distances quickly. Electric quattro drive reacts in milliseconds, and 800-volt technology keeps charging stops short.', '{"tagline":"Gran turismo, reimagined for the electric age.","engine":"Dual electric motors with a 93.4 kWh battery","engineShort":"Dual Motor · 93.4 kWh","drivetrain":"All-wheel drive","transmissionDetail":"2-speed automatic on the rear axle","mileageKm":3900,"exteriorColor":"Dark grey","highlights":{"design":["Sculpted quattro blisters over each wheel","Inverted single-frame grille in body colour"],"performance":["Boost mode for full power at launch","800-volt charging at up to 270 kW"],"interior":["Low sports seating position with a monoposto dash","Recycled-material upholstery option"]},"features":["Electric quattro all-wheel drive","Three-chamber air suspension","Matrix LED headlights","Panoramic glass roof","e-tron sport sound"]}'::jsonb, 'electric-performance', 'Electric', 'Automatic', 'Sedan', 522, 640, 245, 4.1, null, null, 'Arriving Soon', false, false),
  ('bugatti', 'Chiron', 'bugatti-chiron', 'atv-015', 2019, 3200000, 'The Chiron followed the Veyron as Bugatti''s flagship. Its quad-turbocharged W16 sends close to 1,500 horsepower to all four wheels, in a cabin finished to the standard of a grand tourer.', '{"tagline":"Sixteen cylinders, four turbochargers, one benchmark.","engine":"8.0-litre quad-turbocharged W16","engineShort":"8.0L Quad-Turbo W16","drivetrain":"All-wheel drive","transmissionDetail":"7-speed dual-clutch","mileageKm":1200,"exteriorColor":"Red and black","highlights":{"design":["Signature C-shaped line that sweeps around the cabin","Horseshoe grille flanked by eight-eye LED headlights"],"performance":["8.0-litre W16 engine with four turbochargers","Top speed electronically limited to 420 km/h"],"interior":["Leather, aluminium and carbon fibre throughout","Slim centre console with four rotary dials"]},"features":["Permanent all-wheel drive","Carbon-fibre monocoque","Carbon-ceramic brakes","Rear wing that doubles as an air brake","Adaptive chassis with selectable drive modes"]}'::jsonb, 'hypercars', 'Petrol', 'Dual-Clutch', 'Coupe', 1479, 1600, 420, 2.4, null, null, 'Available', false, false),
  ('rolls-royce', 'Cullinan', 'rolls-royce-cullinan', 'atv-016', 2022, 389000, 'The Cullinan is the first SUV from Rolls-Royce. It pairs a twin-turbocharged V12 and all-wheel drive with the hush and ride comfort the marque is known for.', '{"tagline":"Effortless, everywhere.","engine":"6.75-litre twin-turbocharged V12","engineShort":"6.75L Twin-Turbo V12","drivetrain":"All-wheel drive","transmissionDetail":"8-speed automatic","mileageKm":6800,"exteriorColor":"Blue","highlights":{"design":["Upright Pantheon grille with the Spirit of Ecstasy","Rear-hinged coach doors"],"performance":["6.75-litre twin-turbocharged V12","Self-levelling air suspension with an off-road setting"],"interior":["Hand-finished wood and leather throughout","Raised rear seating with a clear view ahead"]},"features":["All-wheel drive","Four-wheel steering","Self-levelling air suspension","Power-closing coach doors","Two-piece split tailgate"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 563, 850, 250, 5.2, null, null, 'Available', false, false),
  ('mclaren', '720S', 'mclaren-720s', 'atv-017', 2019, 289000, 'Built around a carbon-fibre tub, the 720S set a new pace for the supercar class when it arrived. A twin-turbocharged V8 and hydraulically linked suspension give it both speed and surprising ride comfort.', '{"tagline":"Light, fierce and startlingly quick.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed SSG dual-clutch","mileageKm":5400,"exteriorColor":"Dark blue","highlights":{"design":["Dihedral doors that cut into the roof","Headlight sockets that also channel cooling air"],"performance":["4.0-litre twin-turbocharged V8","Proactive Chassis Control II hydraulic suspension"],"interior":["Folding driver display with a slim track mode","Glazed roof pillars for excellent visibility"]},"features":["Carbon-fibre Monocage II chassis","Carbon-ceramic brakes","Active rear wing and air brake","Variable Drift Control","Dihedral doors"]}'::jsonb, 'supercars', 'Petrol', 'Dual-Clutch', 'Coupe', 710, 770, 341, 2.9, null, null, 'Available', false, false),
  ('bentley', 'Continental GT', 'bentley-continental-gt', 'atv-018', 2016, 139000, 'The Continental GT blends a hand-finished cabin with twelve-cylinder pace and all-wheel-drive security. It is built to cross a continent in a day and feel unhurried while doing it.', '{"tagline":"The grand tourer by which others are measured.","engine":"6.0-litre twin-turbocharged W12","engineShort":"6.0L Twin-Turbo W12","drivetrain":"All-wheel drive","transmissionDetail":"8-speed automatic","mileageKm":31200,"exteriorColor":"Black","highlights":{"design":["Muscular rear haunches and a long, low bonnet","Matrix grille with twin round headlights"],"performance":["6.0-litre twin-turbocharged W12","Permanent all-wheel drive"],"interior":["Hand-stitched leather and wood veneer","Knurled metal controls and organ-stop air vents"]},"features":["Permanent all-wheel drive","Air suspension with adaptive damping","Four-seat cabin","Hand-finished wood veneers","Heated front seats"]}'::jsonb, 'grand-tourers', 'Petrol', 'Automatic', 'Coupe', 582, 720, 318, 4.5, null, null, 'Available', false, false),
  ('aston-martin', 'DBS Superleggera', 'aston-martin-dbs-superleggera', 'atv-019', 2020, 285000, 'The DBS Superleggera sat at the top of the Aston Martin range: a twin-turbocharged V12 in carbon-fibre bodywork. It is a super GT, as comfortable on a long motorway as on a mountain road.', '{"tagline":"A brute in a tailored suit.","engine":"5.2-litre twin-turbocharged V12","engineShort":"5.2L Twin-Turbo V12","drivetrain":"Rear-wheel drive","transmissionDetail":"8-speed ZF automatic","mileageKm":8300,"exteriorColor":"White","highlights":{"design":["Carbon-fibre body panels","Wide hexagonal grille and clamshell bonnet"],"performance":["5.2-litre twin-turbocharged V12 with 900 Nm of torque","Rear-mounted eight-speed automatic gearbox"],"interior":["Sports seats in leather and Alcantara","2+2 seating layout"]},"features":["Carbon-ceramic brakes","Adaptive damping","Mechanical limited-slip differential","Quad exhaust","Carbon-fibre bodywork"]}'::jsonb, 'grand-tourers', 'Petrol', 'Automatic', 'Coupe', 715, 900, 340, 3.4, null, null, 'Available', false, false),
  ('ferrari', 'SF90 Stradale', 'ferrari-sf90-stradale', 'atv-020', 2021, 549000, 'The SF90 Stradale joins a twin-turbocharged V8 to three electric motors for a combined 1,000 cv. It can drive on electric power alone, or use all four wheels to launch harder than any road Ferrari before it.', '{"tagline":"Ferrari''s first series-production plug-in hybrid.","engine":"4.0-litre twin-turbocharged V8 with three electric motors","engineShort":"4.0L V8 Plug-in Hybrid","drivetrain":"All-wheel drive","transmissionDetail":"8-speed dual-clutch","mileageKm":2900,"exteriorColor":"Red","highlights":{"design":["Cab-forward shape with a low, compact nose","Active rear flap that lowers to add downforce"],"performance":["V8 engine plus three electric motors","Electric front axle for all-wheel drive and torque vectoring"],"interior":["16-inch curved digital instrument cluster","Touch controls on the steering wheel"]},"features":["Plug-in hybrid system","eManettino drive modes","Electric all-wheel drive","Carbon-ceramic brakes","Eight-speed dual-clutch gearbox"]}'::jsonb, 'supercars', 'Plug-in Hybrid', 'Dual-Clutch', 'Coupe', 986, 800, 340, 2.5, null, null, 'Available', false, false),
  ('lexus', 'LC 500', 'lexus-lc-500', 'atv-021', 2021, 94500, 'The LC 500 is Lexus at its most expressive. A naturally aspirated V8 and a ten-speed automatic sit beneath bodywork that stays remarkably close to the original show car.', '{"tagline":"A concept car that made it to the road.","engine":"5.0-litre naturally aspirated V8","engineShort":"5.0L V8","drivetrain":"Rear-wheel drive","transmissionDetail":"10-speed automatic","mileageKm":14600,"exteriorColor":"Silver","highlights":{"design":["Spindle grille with a flowing mesh pattern","Floating roofline with flush door handles"],"performance":["5.0-litre naturally aspirated V8","Ten-speed automatic gearbox"],"interior":["Hand-stitched leather and Alcantara","Driver-focused cockpit with magnesium paddle shifters"]},"features":["Adaptive Variable Suspension","Active exhaust","Drive Mode Select","LED headlights","2+2 seating"]}'::jsonb, 'grand-tourers', 'Petrol', 'Automatic', 'Coupe', 471, 540, 270, 4.7, null, null, 'Available', false, false),
  ('maserati', 'MC20', 'maserati-mc20', 'atv-022', 2022, 235000, 'The MC20 marked a new chapter for Maserati. Its Nettuno V6 uses pre-chamber combustion technology derived from Formula 1, mounted in a carbon-fibre monocoque.', '{"tagline":"Maserati''s return to the mid-engined supercar.","engine":"3.0-litre twin-turbocharged Nettuno V6","engineShort":"3.0L Twin-Turbo V6","drivetrain":"Rear-wheel drive","transmissionDetail":"8-speed dual-clutch","mileageKm":3700,"exteriorColor":"White","highlights":{"design":["Butterfly doors","Clean upper surfaces, with the aerodynamics worked into the underbody"],"performance":["3.0-litre twin-turbocharged Nettuno V6","Carbon-fibre monocoque for low weight"],"interior":["Minimal cabin with two digital displays","Drive mode selector on the centre tunnel"]},"features":["Carbon-fibre monocoque","Butterfly doors","Eight-speed dual-clutch gearbox","Selectable drive modes","Digital rear-view mirror"]}'::jsonb, 'supercars', 'Petrol', 'Dual-Clutch', 'Coupe', 621, 730, 325, 2.9, null, null, 'Available', false, false),
  ('bentley', 'Bentayga V8', 'bentley-bentayga', 'atv-023', 2021, 198000, 'The Bentayga brought Bentley''s hand-built interior to the luxury SUV. The V8 model is often seen as the driver''s pick of the range, with strong performance and a more agile feel.', '{"tagline":"Bentley craftsmanship, raised.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed automatic","mileageKm":11900,"exteriorColor":"Green","highlights":{"design":["Matrix grille and elliptical tail lights","Sculpted flanks with a strong shoulder line"],"performance":["4.0-litre twin-turbocharged V8","Air suspension with selectable drive modes"],"interior":["Hand-stitched leather and wood veneer","Four, five or seven-seat layouts"]},"features":["All-wheel drive","Air suspension","Selectable drive modes","Panoramic sunroof","Digital driver display"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 542, 770, 290, 4.5, null, null, 'Reserved', false, false),
  ('mclaren', 'P1', 'mclaren-p1', 'atv-024', 2015, 1850000, 'The P1 combined a twin-turbocharged V8 with an electric motor to fill every gap in the power delivery. Production was limited to 375 cars, each shaped almost entirely by airflow.', '{"tagline":"One third of the hybrid hypercar trinity.","engine":"3.8-litre twin-turbocharged V8 with an electric motor","engineShort":"3.8L V8 Plug-in Hybrid","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed dual-clutch","mileageKm":4100,"exteriorColor":"Dark red","highlights":{"design":["Shrink-wrapped carbon-fibre bodywork","Large active rear wing with a drag reduction system"],"performance":["Combined 916 PS from the V8 and electric motor","Race mode lowers the car and extends the rear wing"],"interior":["Exposed carbon-fibre cabin with lightweight seats","Steering wheel buttons for DRS and electric boost"]},"features":["Carbon-fibre MonoCage chassis","Plug-in hybrid system","Active aerodynamics with DRS","Carbon-ceramic brakes","RaceActive Chassis Control"]}'::jsonb, 'hypercars', 'Plug-in Hybrid', 'Dual-Clutch', 'Coupe', 903, 900, 350, 2.8, null, null, 'Reserved', false, false),
  ('porsche', 'Panamera 4S', 'porsche-panamera-4s', 'atv-025', 2021, 118900, 'The Panamera carries the feel of a 911 into a luxury sedan. The 4S pairs a twin-turbocharged V6 with all-wheel drive and a cabin built for long distances.', '{"tagline":"A sports car with four doors and four seats.","engine":"2.9-litre twin-turbocharged V6","engineShort":"2.9L Twin-Turbo V6","drivetrain":"All-wheel drive","transmissionDetail":"8-speed PDK dual-clutch","mileageKm":16800,"exteriorColor":"White","highlights":{"design":["Sloping roofline inspired by the 911","Full-width rear light strip"],"performance":["2.9-litre twin-turbocharged V6","Eight-speed PDK dual-clutch gearbox"],"interior":["Wide central touchscreen and a rising centre console","Individual rear seats"]},"features":["All-wheel drive","Porsche Active Suspension Management","Adaptive rear spoiler","LED headlights","Sport Chrono package"]}'::jsonb, 'luxury-sedans', 'Petrol', 'Dual-Clutch', 'Sedan', 434, 550, 295, 4.3, null, null, 'Reserved', false, false),
  ('lamborghini', 'Aventador SVJ', 'lamborghini-aventador-svj', 'atv-026', 2020, 575000, 'SVJ stands for Superveloce Jota. Active aerodynamics and a 770 cv naturally aspirated V12 made it the fastest and most focused version of Lamborghini''s flagship.', '{"tagline":"The most extreme Aventador.","engine":"6.5-litre naturally aspirated V12","engineShort":"6.5L V12","drivetrain":"All-wheel drive","transmissionDetail":"7-speed ISR automated manual","mileageKm":2600,"exteriorColor":"Yellow","highlights":{"design":["Large carbon-fibre rear wing","High-mounted exhaust outlets"],"performance":["6.5-litre naturally aspirated V12","ALA active aerodynamics with aero vectoring"],"interior":["Carbon-fibre sports seats","Flip-up cover over the start button"]},"features":["ALA active aerodynamics","Four-wheel steering","All-wheel drive","Carbon-ceramic brakes","Pushrod suspension with magnetic dampers"]}'::jsonb, 'supercars', 'Petrol', 'Automated Manual', 'Coupe', 759, 720, 350, 2.8, null, null, 'Available', false, false),
  ('aston-martin', 'DBX707', 'aston-martin-dbx707', 'atv-027', 2023, 245000, 'The DBX707 takes Aston Martin''s SUV and turns everything up. A reworked twin-turbocharged V8 with 707 PS and a wet-clutch gearbox make it one of the quickest SUVs of its time.', '{"tagline":"An SUV with supercar numbers.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"9-speed wet-clutch automatic","mileageKm":4800,"exteriorColor":"Dark grey","highlights":{"design":["Enlarged front grille and extra cooling intakes","Quad exhaust and a deep rear diffuser"],"performance":["707 PS from a 4.0-litre twin-turbocharged V8","Nine-speed wet-clutch automatic gearbox"],"interior":["Sports seats in leather and Alcantara","Drive mode controls on the centre console"]},"features":["Carbon-ceramic brakes","Air suspension","Electronic active anti-roll control","All-wheel drive with an electronic rear differential","Panoramic glass roof"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 697, 900, 310, 3.3, null, null, 'Arriving Soon', false, false),
  ('maserati', 'GranTurismo Sport', 'maserati-granturismo', 'atv-028', 2016, 89500, 'The original GranTurismo is one of the most admired grand tourers of its time. Its naturally aspirated V8 is as much a reason to own one as the design.', '{"tagline":"A Pininfarina shape with a V8 voice.","engine":"4.7-litre naturally aspirated V8","engineShort":"4.7L V8","drivetrain":"Rear-wheel drive","transmissionDetail":"6-speed ZF automatic","mileageKm":28400,"exteriorColor":"White","highlights":{"design":["Bodywork designed by Pininfarina","Long bonnet with a concave trident grille"],"performance":["4.7-litre naturally aspirated V8","Sport mode opens the exhaust valves"],"interior":["Four full-size seats","Leather upholstery throughout"]},"features":["Skyhook adaptive suspension","Brembo brakes","Limited-slip differential","Sport exhaust","Four-seat cabin"]}'::jsonb, 'grand-tourers', 'Petrol', 'Automatic', 'Coupe', 454, 520, 298, 4.8, null, null, 'Available', false, false),
  ('rolls-royce', 'Ghost', 'rolls-royce-ghost', 'atv-029', 2022, 345000, 'The second-generation Ghost was designed around a simpler, calmer idea of luxury: fewer flourishes, more substance. A V12, all-wheel drive and four-wheel steering sit beneath a very quiet cabin.', '{"tagline":"Rolls-Royce, pared back.","engine":"6.75-litre twin-turbocharged V12","engineShort":"6.75L Twin-Turbo V12","drivetrain":"All-wheel drive","transmissionDetail":"8-speed automatic","mileageKm":5200,"exteriorColor":"Blue","highlights":{"design":["Clean, minimal surfaces","Pantheon grille with subtle downlighting"],"performance":["6.75-litre twin-turbocharged V12","Planar suspension system for a smoother ride"],"interior":["Illuminated fascia on the passenger side","Rear-hinged coach doors with power assistance"]},"features":["All-wheel drive","Four-wheel steering","Planar suspension system","Power-assisted doors","Starlight headliner"]}'::jsonb, 'luxury-sedans', 'Petrol', 'Automatic', 'Sedan', 563, 850, 250, 4.8, null, null, 'Available', false, false),
  ('mclaren', 'Senna', 'mclaren-senna', 'atv-030', 2019, 1150000, 'Named after Ayrton Senna, this was McLaren''s most track-focused road car of its era. Every surface exists to manage air, and production was limited to 500 cars.', '{"tagline":"Form follows downforce.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed dual-clutch","mileageKm":1900,"exteriorColor":"White","highlights":{"design":["Huge active rear wing","Glass panels set into the lower doors"],"performance":["800 PS twin-turbocharged V8","Up to 800 kg of downforce"],"interior":["Carbon-fibre shell seats","Switches mounted in the roof to save space"]},"features":["Carbon-fibre Monocage III chassis","Active front and rear aerodynamics","RaceActive Chassis Control II","Carbon-ceramic brakes","Dihedral doors"]}'::jsonb, 'hypercars', 'Petrol', 'Dual-Clutch', 'Coupe', 789, 800, 335, 2.8, null, null, 'Available', false, false),
  ('ferrari', '812 Superfast', 'ferrari-812-superfast', 'atv-031', 2019, 365000, 'The 812 Superfast carries Ferrari''s front-engined V12 tradition forward. Its 6.5-litre engine revs to almost 9,000 rpm, and rear-wheel steering keeps the long bonnet agile.', '{"tagline":"Eight hundred horsepower, no turbochargers.","engine":"6.5-litre naturally aspirated V12","engineShort":"6.5L V12","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed F1 dual-clutch","mileageKm":7600,"exteriorColor":"Black","highlights":{"design":["Long bonnet and fastback tail","Sculpted flanks that channel air along the body"],"performance":["6.5-litre naturally aspirated V12","Rear-wheel steering for sharper turn-in"],"interior":["Driver-focused cockpit","Controls grouped on the steering wheel"]},"features":["Seven-speed dual-clutch gearbox","Rear-wheel steering","Electric power steering","Carbon-ceramic brakes","Side Slip Control"]}'::jsonb, 'grand-tourers', 'Petrol', 'Dual-Clutch', 'Coupe', 789, 718, 340, 2.9, null, null, 'Available', false, false),
  ('bmw', 'iX xDrive50', 'bmw-ix-xdrive50', 'atv-032', 2022, 86500, 'The iX was designed from the start as an electric car. Two motors give it all-wheel drive, and a body structure that uses carbon-fibre reinforced plastic helps offset the weight of its large battery.', '{"tagline":"BMW''s electric technology flagship.","engine":"Dual electric motors with a 111.5 kWh battery","engineShort":"Dual Motor · 111.5 kWh","drivetrain":"All-wheel drive","transmissionDetail":"Single-speed automatic","mileageKm":9800,"exteriorColor":"Black","highlights":{"design":["Tall, closed kidney grille that hides sensors","Frameless doors and slim headlights"],"performance":["Dual electric motors with 523 PS","DC fast charging at up to 195 kW"],"interior":["Curved display that joins two screens","Hexagonal steering wheel"]},"features":["Electric all-wheel drive","Adaptive air suspension","BMW Curved Display","Panoramic glass roof","Adaptive energy recuperation"]}'::jsonb, 'electric-performance', 'Electric', 'Automatic', 'SUV', 516, 765, 200, 4.6, null, null, 'Arriving Soon', false, false),
  ('aston-martin', 'Vantage F1 Edition', 'aston-martin-vantage-f1-edition', 'atv-033', 2022, 172000, 'The F1 Edition is a sharper Vantage developed alongside the official Formula 1 safety car. More power, firmer suspension and a fixed rear wing make it the most focused version of its generation.', '{"tagline":"Inspired by Formula 1''s safety car.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"8-speed ZF automatic","mileageKm":6100,"exteriorColor":"Green","highlights":{"design":["Full-width fixed rear wing","Front splitter and dive planes"],"performance":["535 PS twin-turbocharged V8","Retuned suspension and steering"],"interior":["Sports seats in leather and Alcantara","Contrast stitching and stripe details"]},"features":["Fixed aerodynamic kit","Electronic rear differential","Adaptive damping","21-inch wheels","Eight-speed automatic gearbox"]}'::jsonb, 'sports-cars', 'Petrol', 'Automatic', 'Coupe', 528, 685, 314, 3.6, null, null, 'Available', false, false),
  ('porsche', 'Cayenne Turbo Coupé', 'porsche-cayenne-turbo-coupe', 'atv-034', 2021, 139500, 'The Cayenne Coupé adds a lower, sloping roof to Porsche''s SUV. In Turbo form a twin-turbocharged V8 gives it sports car acceleration with room for four.', '{"tagline":"The Cayenne with a faster roofline.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed Tiptronic S automatic","mileageKm":13200,"exteriorColor":"Black","highlights":{"design":["Sloping roofline with an adaptive rear spoiler","Fixed panoramic glass roof"],"performance":["4.0-litre twin-turbocharged V8","Three-chamber adaptive air suspension"],"interior":["Sports seats with integrated headrests","Individual rear seats"]},"features":["All-wheel drive","Adaptive air suspension","Porsche Surface Coated Brakes","Sport Chrono package","Panoramic glass roof"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 541, 770, 286, 3.9, null, null, 'Available', false, false),
  ('ferrari', 'LaFerrari', 'ferrari-laferrari', 'atv-035', 2015, 3650000, 'LaFerrari was the first Ferrari road car to use hybrid power, pairing a 6.3-litre V12 with an electric motor derived from Formula 1 KERS. Production of the coupé was limited to around 500 cars.', '{"tagline":"The definitive Ferrari of its decade.","engine":"6.3-litre V12 with a HY-KERS electric motor","engineShort":"6.3L V12 Hybrid","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed dual-clutch","mileageKm":2300,"exteriorColor":"Red","highlights":{"design":["Carbon-fibre body shaped in the wind tunnel","Butterfly doors"],"performance":["V12 and electric motor with a combined 963 cv","Active aerodynamics front and rear"],"interior":["Fixed seats moulded into the carbon tub","Adjustable pedal box and steering wheel"]},"features":["HY-KERS hybrid system","Carbon-fibre monocoque","Active aerodynamics","Carbon-ceramic brakes","Seven-speed dual-clutch gearbox"]}'::jsonb, 'hypercars', 'Hybrid', 'Dual-Clutch', 'Coupe', 950, 900, 350, 2.9, null, null, 'Available', false, false),
  ('maserati', 'Ghibli S Q4', 'maserati-ghibli-s-q4', 'atv-036', 2019, 62500, 'The Ghibli brings Maserati style to the executive class. The S Q4 adds a twin-turbocharged V6 and an all-wheel-drive system that favours the rear wheels until more grip is needed.', '{"tagline":"An Italian alternative to the usual business sedan.","engine":"3.0-litre twin-turbocharged V6","engineShort":"3.0L Twin-Turbo V6","drivetrain":"All-wheel drive","transmissionDetail":"8-speed ZF automatic","mileageKm":34500,"exteriorColor":"Black","highlights":{"design":["Frameless doors and a coupé-like profile","Trident grille with slim headlights"],"performance":["3.0-litre twin-turbocharged V6","Q4 all-wheel drive"],"interior":["Leather upholstery with an analogue clock","Central touchscreen infotainment"]},"features":["Q4 all-wheel drive","Skyhook adaptive suspension","Eight-speed automatic gearbox","Limited-slip differential","Leather upholstery"]}'::jsonb, 'luxury-sedans', 'Petrol', 'Automatic', 'Sedan', 424, 580, 286, 4.7, null, null, 'Available', false, false),
  ('bmw', 'M8 Competition', 'bmw-m8-competition', 'atv-037', 2020, 129900, 'The M8 Competition sits at the top of the BMW M range. It shares its twin-turbocharged V8 with the M5 and adds a lower, wider coupé body built for fast grand touring.', '{"tagline":"M power in its most luxurious form.","engine":"4.4-litre twin-turbocharged V8","engineShort":"4.4L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed M Steptronic automatic","mileageKm":15700,"exteriorColor":"Blue","highlights":{"design":["Low, wide stance with a carbon-fibre roof","Quad exhaust and rear diffuser"],"performance":["4.4-litre twin-turbocharged V8","M xDrive with a rear-wheel-drive mode"],"interior":["M sport seats in Merino leather","M Mode button for road, sport and track"]},"features":["M xDrive all-wheel drive","Active M Differential","Adaptive M suspension","M Sport exhaust","Carbon-fibre roof"]}'::jsonb, 'grand-tourers', 'Petrol', 'Automatic', 'Coupe', 617, 750, 250, 3.2, null, null, 'Available', false, false),
  ('range-rover', 'Sport SVR', 'range-rover-sport-svr', 'atv-038', 2019, 104500, 'The SVR was developed by Special Vehicle Operations as the performance flagship of the Range Rover Sport line. A supercharged V8 and a retuned chassis sit alongside real off-road ability.', '{"tagline":"The loudest, fastest Range Rover Sport of its generation.","engine":"5.0-litre supercharged V8","engineShort":"5.0L Supercharged V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed automatic","mileageKm":27800,"exteriorColor":"Grey","highlights":{"design":["Deeper bumpers with larger air intakes","Quad exhaust outlets"],"performance":["5.0-litre supercharged V8","Active exhaust and sport-tuned air suspension"],"interior":["SVR performance seats","Four individual sports seats"]},"features":["All-wheel drive with Terrain Response 2","Air suspension","Active exhaust","Brembo brakes","Panoramic roof"]}'::jsonb, 'luxury-suvs', 'Petrol', 'Automatic', 'SUV', 567, 700, 283, 4.5, null, null, 'Available', false, false),
  ('lexus', 'LFA', 'lexus-lfa', 'atv-039', 2012, 895000, 'The LFA took around a decade to develop and only 500 were built. Its 4.8-litre V10, developed with Yamaha, is still regarded as one of the best-sounding engines ever fitted to a road car.', '{"tagline":"A V10 that revs to 9,000 rpm.","engine":"4.8-litre naturally aspirated V10","engineShort":"4.8L V10","drivetrain":"Rear-wheel drive","transmissionDetail":"6-speed automated sequential gearbox","mileageKm":8700,"exteriorColor":"White","highlights":{"design":["Body made from carbon-fibre reinforced plastic","Three exhaust outlets stacked in a triangle"],"performance":["4.8-litre naturally aspirated V10","Gearbox mounted at the rear for better balance"],"interior":["Digital rev counter with a moving centre ring","Driver-focused cockpit in leather and carbon fibre"]},"features":["Carbon-fibre chassis and body","Carbon-ceramic brakes","Speed-sensitive rear wing","Six-speed automated sequential gearbox","Rear transaxle layout"]}'::jsonb, 'supercars', 'Petrol', 'Automated Manual', 'Coupe', 552, 480, 325, 3.7, null, null, 'Reserved', false, false),
  ('bentley', 'Continental GTC V8', 'bentley-continental-gtc', 'atv-040', 2021, 259000, 'The convertible Continental GT keeps the coupé''s pace and refinement and adds a multi-layer fabric roof. With the roof raised it is very nearly as quiet as the hardtop.', '{"tagline":"The Continental GT, open to the sky.","engine":"4.0-litre twin-turbocharged V8","engineShort":"4.0L Twin-Turbo V8","drivetrain":"All-wheel drive","transmissionDetail":"8-speed dual-clutch","mileageKm":7400,"exteriorColor":"Light blue","highlights":{"design":["Tailored fabric roof","Cut-crystal effect LED headlights"],"performance":["4.0-litre twin-turbocharged V8","Active all-wheel drive"],"interior":["Hand-finished leather and wood veneer","Neck warmers for open-air driving"]},"features":["Power-folding fabric roof","Air suspension","Active all-wheel drive","Neck warmers","Eight-speed dual-clutch gearbox"]}'::jsonb, 'grand-tourers', 'Petrol', 'Dual-Clutch', 'Convertible', 542, 770, 318, 4.1, null, null, 'Available', false, false),
  ('audi', 'RS 7 Sportback', 'audi-rs-7-sportback', 'atv-041', 2021, 128500, 'The RS 7 Sportback wraps RS performance in a sleek five-door body. A twin-turbocharged V8 with mild-hybrid assistance and quattro all-wheel drive make it very quick in any weather.', '{"tagline":"A four-door coupé with a V8 punch.","engine":"4.0-litre twin-turbocharged V8 with 48 V mild-hybrid assist","engineShort":"4.0L V8 Mild Hybrid","drivetrain":"All-wheel drive","transmissionDetail":"8-speed tiptronic automatic","mileageKm":12400,"exteriorColor":"Grey","highlights":{"design":["Wide body with flared wheel arches","Sloping Sportback tailgate and full-width light strip"],"performance":["4.0-litre twin-turbocharged V8","quattro all-wheel drive with a sport differential"],"interior":["RS sport seats with honeycomb stitching","Twin touchscreens with haptic feedback"]},"features":["quattro all-wheel drive","RS adaptive air suspension","All-wheel steering","48 V mild-hybrid system","RS sport exhaust"]}'::jsonb, 'luxury-sedans', 'Mild Hybrid', 'Automatic', 'Sedan', 591, 800, 250, 3.6, null, null, 'Available', false, false),
  ('mclaren', '570S', 'mclaren-570s', 'atv-042', 2018, 169000, 'The 570S opened McLaren''s Sports Series. It keeps the carbon-fibre tub and twin-turbocharged V8 of its bigger siblings in a lighter, more approachable package.', '{"tagline":"McLaren''s everyday sports car.","engine":"3.8-litre twin-turbocharged V8","engineShort":"3.8L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"7-speed SSG dual-clutch","mileageKm":10300,"exteriorColor":"Orange","highlights":{"design":["Dihedral doors","Flying buttresses behind the cabin"],"performance":["3.8-litre twin-turbocharged V8","Carbon-fibre MonoCell II chassis"],"interior":["Portrait touchscreen and digital dials","Lower sills for easier entry"]},"features":["Carbon-fibre chassis","Carbon-ceramic brakes","Adaptive dampers","Dihedral doors","Seven-speed dual-clutch gearbox"]}'::jsonb, 'sports-cars', 'Petrol', 'Dual-Clutch', 'Coupe', 562, 600, 328, 3.2, null, null, 'Available', false, false),
  ('mercedes-benz', 'EQC 400 4MATIC', 'mercedes-benz-eqc-400', 'atv-043', 2021, 68900, 'The EQC opened the Mercedes-EQ range. Two electric motors give it all-wheel drive and quiet, confident performance, in a cabin that feels immediately familiar.', '{"tagline":"The first all-electric Mercedes SUV.","engine":"Dual electric motors with an 80 kWh battery","engineShort":"Dual Motor · 80 kWh","drivetrain":"All-wheel drive","transmissionDetail":"Single-speed automatic","mileageKm":19500,"exteriorColor":"White","highlights":{"design":["Black-panel grille with a light band","Full-width rear light strip"],"performance":["Dual electric motors with 408 PS","DC fast charging at up to 110 kW"],"interior":["Twin 10.25-inch displays","MBUX voice control"]},"features":["4MATIC electric all-wheel drive","MBUX infotainment","Paddle-adjustable energy recuperation","LED headlights","Pre-entry climate control"]}'::jsonb, 'electric-performance', 'Electric', 'Automatic', 'SUV', 402, 760, 180, 5.1, null, null, 'Available', false, false),
  ('ferrari', 'Roma', 'ferrari-roma', 'atv-044', 2021, 247000, 'The Roma is Ferrari''s elegant front-engined coupé, inspired by the grand tourers of 1960s Rome. A twin-turbocharged V8 and an eight-speed gearbox make it as fast as it is graceful.', '{"tagline":"La Nuova Dolce Vita.","engine":"3.9-litre twin-turbocharged V8","engineShort":"3.9L Twin-Turbo V8","drivetrain":"Rear-wheel drive","transmissionDetail":"8-speed dual-clutch","mileageKm":5900,"exteriorColor":"Red","highlights":{"design":["Clean, sculpted surfaces with very few vents","Body-coloured perforated grille"],"performance":["3.9-litre twin-turbocharged V8","Eight-speed dual-clutch gearbox"],"interior":["Twin-cockpit layout for driver and passenger","Digital instrument cluster and central touchscreen"]},"features":["Five-position Manettino","Active rear spoiler","Side Slip Control","2+ seating","LED headlights"]}'::jsonb, 'grand-tourers', 'Petrol', 'Dual-Clutch', 'Coupe', 612, 760, 320, 3.4, null, null, 'Arriving Soon', false, false)
) as v (
  brand_slug, name, slug, legacy_id, model_year, price, description,
  specifications, category, fuel_type, transmission, body_type, horsepower,
  torque, top_speed, acceleration, model_3d_url, model_3d,
  availability_status, featured, specs_verified
)
join public.brands b on b.slug = v.brand_slug
on conflict (slug) do update
set
  brand_id = excluded.brand_id,
  name = excluded.name,
  legacy_id = excluded.legacy_id,
  model_year = excluded.model_year,
  price = excluded.price,
  description = excluded.description,
  specifications = excluded.specifications,
  category = excluded.category,
  fuel_type = excluded.fuel_type,
  transmission = excluded.transmission,
  body_type = excluded.body_type,
  horsepower = excluded.horsepower,
  torque = excluded.torque,
  top_speed = excluded.top_speed,
  acceleration = excluded.acceleration,
  model_3d_url = excluded.model_3d_url,
  model_3d = excluded.model_3d,
  availability_status = excluded.availability_status,
  featured = excluded.featured,
  specs_verified = excluded.specs_verified;

-- Pictures -------------------------------------------------------------------
insert into public.vehicle_images (vehicle_id, image_url, alt_text, display_order)
select v.id, i.image_url, i.alt_text, i.display_order::integer
from (
values
  ('porsche-911-gt3-rs', 'https://images.unsplash.com/photo-1732624696997-318c749f1644?auto=format&fit=crop&w=2400&q=80', 'Porsche 911 GT3 RS, front three-quarter view at dusk', 0),
  ('porsche-911-gt3-rs', 'https://images.unsplash.com/photo-1732624696173-d3301dd410bf?auto=format&fit=crop&w=2400&q=80', 'Porsche 911 GT3 RS, rear three-quarter view at dusk', 1),
  ('porsche-911-gt3-rs', 'https://images.unsplash.com/photo-1732624698189-977f236c0edb?auto=format&fit=crop&w=2400&q=80', 'Porsche 911 GT3 RS rear wing against a sunset', 2),
  ('porsche-911-gt3-rs', 'https://images.unsplash.com/photo-1732624696535-68022a5b84dc?auto=format&fit=crop&w=2400&q=80', 'Porsche 911 GT3 RS in silhouette at sunset', 3),
  ('lamborghini-huracan-tecnica', 'https://images.unsplash.com/photo-1689310873660-77aefbc74edd?auto=format&fit=crop&w=2400&q=80', 'Orange Lamborghini Huracán Tecnica, front three-quarter view', 0),
  ('lamborghini-huracan-tecnica', 'https://images.unsplash.com/photo-1689310873581-8e505401cf5a?auto=format&fit=crop&w=2400&q=80', 'Orange Lamborghini Huracán Tecnica, side profile', 1),
  ('lamborghini-huracan-tecnica', 'https://images.unsplash.com/photo-1708063786552-a52106d6fe0d?auto=format&fit=crop&w=2400&q=80', 'Orange Lamborghini Huracán Tecnica, rear three-quarter view', 2),
  ('lamborghini-huracan-tecnica', 'https://images.unsplash.com/photo-1708063786490-6e4ae509208e?auto=format&fit=crop&w=2400&q=80', 'Front wheel and wing of an orange Lamborghini Huracán Tecnica', 3),
  ('ferrari-488-gtb', 'https://images.unsplash.com/photo-1773220383947-228a93408687?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari 488 GTB, front three-quarter view outside a grand building', 0),
  ('ferrari-488-gtb', 'https://images.unsplash.com/photo-1773220383896-70f684de57d8?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari 488 GTB, side profile', 1),
  ('ferrari-488-gtb', 'https://images.unsplash.com/photo-1773220383906-310bfdc23b6f?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari 488 GTB, rear three-quarter view', 2),
  ('ferrari-488-gtb', 'https://images.unsplash.com/photo-1773220383912-b02fe4dfee57?auto=format&fit=crop&w=2400&q=80', 'Rear detail of a red Ferrari 488 GTB', 3),
  ('mercedes-amg-gt-r', 'https://images.unsplash.com/photo-1741014150544-65b0949a9418?auto=format&fit=crop&w=2400&q=80', 'Matte grey Mercedes-AMG GT R, front three-quarter view', 0),
  ('mercedes-amg-gt-r', 'https://images.unsplash.com/photo-1741014150642-a40a93af4fad?auto=format&fit=crop&w=2400&q=80', 'Matte grey Mercedes-AMG GT R seen from the front on a city street', 1),
  ('mercedes-amg-gt-r', 'https://images.unsplash.com/photo-1741014153717-8fba3d38dd3f?auto=format&fit=crop&w=2400&q=80', 'Rear wing of a matte grey Mercedes-AMG GT R', 2),
  ('mercedes-amg-gt-r', 'https://images.unsplash.com/photo-1741014150693-d897e0d0d597?auto=format&fit=crop&w=2400&q=80', 'Panamericana grille of a Mercedes-AMG GT R', 3),
  ('mercedes-amg-gt-r', 'https://images.unsplash.com/photo-1741014378584-82dae6167563?auto=format&fit=crop&w=2400&q=80', 'Door mirror detail on a Mercedes-AMG GT R', 4),
  ('range-rover-autobiography', 'https://images.unsplash.com/photo-1758393363057-2b4d67743ef0?auto=format&fit=crop&w=2400&q=80', 'Black Range Rover seen from the front in a city', 0),
  ('range-rover-autobiography', 'https://images.unsplash.com/photo-1707085301603-3542a5f31021?auto=format&fit=crop&w=2400&q=80', 'Range Rover grille and headlight at night', 1),
  ('range-rover-autobiography', 'https://images.unsplash.com/photo-1707085301600-279636ff6e35?auto=format&fit=crop&w=2400&q=80', 'Illuminated Autobiography sill plate of a Range Rover', 2),
  ('range-rover-autobiography', 'https://images.unsplash.com/photo-1707085301616-ef485f8f6782?auto=format&fit=crop&w=2400&q=80', 'Range Rover alloy wheel with the Land Rover badge', 3),
  ('ferrari-f8-tributo', 'https://images.unsplash.com/photo-1614200179396-2bdb77ebf81b?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari F8 Tributo, front three-quarter view', 0),
  ('ferrari-f8-tributo', 'https://images.unsplash.com/photo-1614200202465-edf2c6127983?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari F8 Tributo, rear three-quarter view', 1),
  ('ferrari-f8-tributo', 'https://images.unsplash.com/photo-1614200190600-f581ce3ca87c?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari F8 Tributo parked in front of an industrial building', 2),
  ('lamborghini-urus', 'https://images.unsplash.com/photo-1765521917320-c011148e65e8?auto=format&fit=crop&w=2400&q=80', 'Lamborghini Urus under green lights in an underground garage', 0),
  ('lamborghini-urus', 'https://images.unsplash.com/photo-1765522022000-3e1f428d3060?auto=format&fit=crop&w=2400&q=80', 'Lamborghini Urus lit by red and green garage lights', 1),
  ('lamborghini-urus', 'https://images.unsplash.com/photo-1765522594111-c68a0b0f0d37?auto=format&fit=crop&w=2400&q=80', 'Rear view of a yellow Lamborghini Urus in an underground garage', 2),
  ('mercedes-maybach-s-580', 'https://images.unsplash.com/photo-1680451553374-09d8d6a1ca58?auto=format&fit=crop&w=2400&q=80', 'Mercedes-Maybach S-Class, front three-quarter view in a dark room', 0),
  ('mercedes-maybach-s-580', 'https://images.unsplash.com/photo-1680446983373-853872fb667a?auto=format&fit=crop&w=2400&q=80', 'Mercedes-Maybach S-Class on a wooden floor', 1),
  ('mercedes-maybach-s-580', 'https://images.unsplash.com/photo-1680446670454-8cd71eeef684?auto=format&fit=crop&w=2400&q=80', 'Seat adjustment controls on a Mercedes-Maybach door', 2),
  ('mercedes-maybach-s-580', 'https://images.unsplash.com/photo-1680447714476-9172273e1da4?auto=format&fit=crop&w=2400&q=80', 'Interior detail of a Mercedes-Maybach S-Class', 3),
  ('mercedes-amg-g-63', 'https://images.unsplash.com/photo-1734036404603-ecadce8a051e?auto=format&fit=crop&w=2400&q=80', 'Black Mercedes-AMG G 63 on raised suspension, front three-quarter view in a forest', 0),
  ('mercedes-amg-g-63', 'https://images.unsplash.com/photo-1734036404592-59ab535177a2?auto=format&fit=crop&w=2400&q=80', 'Black Mercedes-AMG G 63 seen from the front on a forest road', 1),
  ('mercedes-amg-g-63', 'https://images.unsplash.com/photo-1734036404858-562c36e6f8d5?auto=format&fit=crop&w=2400&q=80', 'Black Mercedes-AMG G 63, rear three-quarter view', 2),
  ('mercedes-amg-g-63', 'https://images.unsplash.com/photo-1734036404693-5656065365d4?auto=format&fit=crop&w=2400&q=80', 'Black Mercedes-AMG G 63 among dark trees', 3),
  ('porsche-taycan-4s', 'https://images.unsplash.com/photo-1668624425139-32cfa14ab349?auto=format&fit=crop&w=2400&q=80', 'Red Porsche Taycan, front three-quarter view', 0),
  ('porsche-taycan-4s', 'https://images.unsplash.com/photo-1668624422708-800af72a816d?auto=format&fit=crop&w=2400&q=80', 'Red Porsche Taycan, rear three-quarter view', 1),
  ('porsche-taycan-4s', 'https://images.unsplash.com/photo-1668624425130-b13fb2b8a105?auto=format&fit=crop&w=2400&q=80', 'Red Porsche Taycan parked on a tree-lined road', 2),
  ('porsche-taycan-4s', 'https://images.unsplash.com/photo-1668624425162-ca41ff8c9add?auto=format&fit=crop&w=2400&q=80', 'Front wheel and wing of a red Porsche Taycan', 3),
  ('bmw-m4-competition', 'https://images.unsplash.com/photo-1717251428747-d32c89ad1360?auto=format&fit=crop&w=2400&q=80', 'Matte grey BMW M4 Competition parked beside a wooden fence', 0),
  ('bmw-m4-competition', 'https://images.unsplash.com/photo-1717251430476-5c46483cde64?auto=format&fit=crop&w=2400&q=80', 'Matte grey BMW M4 Competition in a forest clearing', 1),
  ('bmw-m4-competition', 'https://images.unsplash.com/photo-1717251430219-d3764649f7f2?auto=format&fit=crop&w=2400&q=80', 'BMW M4 Competition seen from the front among trees', 2),
  ('bmw-m4-competition', 'https://images.unsplash.com/photo-1717251428789-06d3d0afc6d5?auto=format&fit=crop&w=2400&q=80', 'BMW M4 Competition driving on a country road', 3),
  ('bmw-m5-competition', 'https://images.unsplash.com/photo-1563969105242-37c55b40c5ae?auto=format&fit=crop&w=2400&q=80', 'Grey BMW M5 in a workshop, front three-quarter view', 0),
  ('bmw-m5-competition', 'https://images.unsplash.com/photo-1563969105180-078053e9f064?auto=format&fit=crop&w=2400&q=80', 'Grey BMW M5 seen from the front in a garage', 1),
  ('bmw-m5-competition', 'https://images.unsplash.com/photo-1563969105338-abc74a72e7e8?auto=format&fit=crop&w=2400&q=80', 'Headlight and kidney grille of a grey BMW M5', 2),
  ('bmw-m5-competition', 'https://images.unsplash.com/photo-1563969105386-4493ed5ce563?auto=format&fit=crop&w=2400&q=80', 'Rear of a BMW M5 in a dark garage', 3),
  ('audi-r8-v10-performance', 'https://images.unsplash.com/photo-1748698946026-de39c1e227ab?auto=format&fit=crop&w=2400&q=80', 'Grey Audi R8, front three-quarter view on a street', 0),
  ('audi-r8-v10-performance', 'https://images.unsplash.com/photo-1748698946028-8b95ebf6c53e?auto=format&fit=crop&w=2400&q=80', 'Grey Audi R8, side profile', 1),
  ('audi-r8-v10-performance', 'https://images.unsplash.com/photo-1748698946067-9c3d52beae4b?auto=format&fit=crop&w=2400&q=80', 'Grey Audi R8 seen from the front', 2),
  ('audi-e-tron-gt-quattro', 'https://images.unsplash.com/photo-1629897874832-a2e2f0d3715d?auto=format&fit=crop&w=2400&q=80', 'Dark Audi e-tron GT in front of a modern building', 0),
  ('audi-e-tron-gt-quattro', 'https://images.unsplash.com/photo-1629897875297-845266cdf030?auto=format&fit=crop&w=2400&q=80', 'Dark Audi e-tron GT, front three-quarter view', 1),
  ('audi-e-tron-gt-quattro', 'https://images.unsplash.com/photo-1629897872216-47ceb52635ab?auto=format&fit=crop&w=2400&q=80', 'Audi e-tron GT, rear three-quarter view by the water', 2),
  ('audi-e-tron-gt-quattro', 'https://images.unsplash.com/photo-1629897875818-42dc18a68e44?auto=format&fit=crop&w=2400&q=80', 'e-tron GT badge on the bodywork', 3),
  ('audi-e-tron-gt-quattro', 'https://images.unsplash.com/photo-1629897872845-265fb7690ae5?auto=format&fit=crop&w=2400&q=80', 'Alloy wheel of an Audi e-tron GT', 4),
  ('bugatti-chiron', 'https://images.unsplash.com/photo-1635975229704-0a420e777a56?auto=format&fit=crop&w=2400&q=80', 'Red and black Bugatti Chiron driving on a highway, front three-quarter view', 0),
  ('bugatti-chiron', 'https://images.unsplash.com/photo-1635975231394-61336236b7ba?auto=format&fit=crop&w=2400&q=80', 'Red and black Bugatti Chiron driving on a highway, rear three-quarter view', 1),
  ('bugatti-chiron', 'https://images.unsplash.com/photo-1635975236277-9dadc25cc5e2?auto=format&fit=crop&w=2400&q=80', 'Front of a red Bugatti Chiron with its horseshoe grille', 2),
  ('bugatti-chiron', 'https://images.unsplash.com/photo-1635975235161-eb9510148bd9?auto=format&fit=crop&w=2400&q=80', 'Headlights of a red Bugatti Chiron', 3),
  ('bugatti-chiron', 'https://images.unsplash.com/photo-1635975234590-e8f9bf0b9cf3?auto=format&fit=crop&w=2400&q=80', 'Wheel and red brake caliper of a Bugatti Chiron', 4),
  ('bugatti-chiron', 'https://images.unsplash.com/photo-1635975236177-a833de0d3be4?auto=format&fit=crop&w=2400&q=80', 'Rear badge and light bar of a Bugatti Chiron', 5),
  ('rolls-royce-cullinan', 'https://images.unsplash.com/photo-1728458602333-c0fdc3ece8a5?auto=format&fit=crop&w=2400&q=80', 'Blue Rolls-Royce Cullinan on a road with a city skyline behind', 0),
  ('rolls-royce-cullinan', 'https://images.unsplash.com/photo-1728458602463-294dd50623e2?auto=format&fit=crop&w=2400&q=80', 'Blue Rolls-Royce Cullinan parked beside palm trees, side view', 1),
  ('rolls-royce-cullinan', 'https://images.unsplash.com/photo-1728458602376-9d81cf92503c?auto=format&fit=crop&w=2400&q=80', 'Blue Rolls-Royce Cullinan driving past palm trees, rear three-quarter view', 2),
  ('mclaren-720s', 'https://images.unsplash.com/photo-1626141892008-498eacf87c79?auto=format&fit=crop&w=2400&q=80', 'Dark blue McLaren 720S, front three-quarter view', 0),
  ('mclaren-720s', 'https://images.unsplash.com/photo-1626141890433-f3a59538a8f8?auto=format&fit=crop&w=2400&q=80', 'Dark McLaren 720S seen from the front beside a brick building', 1),
  ('mclaren-720s', 'https://images.unsplash.com/photo-1626141893115-fc750ca63a19?auto=format&fit=crop&w=2400&q=80', 'Dark McLaren 720S with both dihedral doors raised', 2),
  ('mclaren-720s', 'https://images.unsplash.com/photo-1637088500061-32cc39d33a7b?auto=format&fit=crop&w=2400&q=80', 'Dark McLaren 720S with its doors open, parked under trees', 3),
  ('bentley-continental-gt', 'https://images.unsplash.com/photo-1678026549202-07fc8f873143?auto=format&fit=crop&w=2400&q=80', 'Black Bentley Continental GT parked on a city street, front three-quarter view', 0),
  ('bentley-continental-gt', 'https://images.unsplash.com/photo-1678026552833-dc099b392dd4?auto=format&fit=crop&w=2400&q=80', 'Black Bentley Continental GT parked on a city street, seen from the front', 1),
  ('bentley-continental-gt', 'https://images.unsplash.com/photo-1678026548758-b12885c3922d?auto=format&fit=crop&w=2400&q=80', 'Rear quarter of a black Bentley Continental GT', 2),
  ('bentley-continental-gt', 'https://images.unsplash.com/photo-1678026548588-e3bd9fea6e41?auto=format&fit=crop&w=2400&q=80', 'Black Bentley Continental GT parked on a city street, side view', 3),
  ('bentley-continental-gt', 'https://images.unsplash.com/photo-1678026553904-94ceb69fb1c9?auto=format&fit=crop&w=2400&q=80', 'Winged badge and matrix grille of a black Bentley Continental GT', 4),
  ('aston-martin-dbs-superleggera', 'https://images.unsplash.com/photo-1630683743045-76ef9f619445?auto=format&fit=crop&w=2400&q=80', 'White Aston Martin DBS Superleggera seen from the front', 0),
  ('aston-martin-dbs-superleggera', 'https://images.unsplash.com/photo-1630683743853-bd7a449190df?auto=format&fit=crop&w=2400&q=80', 'Headlight and grille of a white Aston Martin DBS Superleggera', 1),
  ('aston-martin-dbs-superleggera', 'https://images.unsplash.com/photo-1630683744832-dc4a0c42ef4a?auto=format&fit=crop&w=2400&q=80', 'Aston Martin lettering on the bonnet of a white DBS Superleggera', 2),
  ('aston-martin-dbs-superleggera', 'https://images.unsplash.com/photo-1630683744364-0b49bd336033?auto=format&fit=crop&w=2400&q=80', 'Steering wheel and dashboard of an Aston Martin DBS Superleggera', 3),
  ('aston-martin-dbs-superleggera', 'https://images.unsplash.com/photo-1630683742670-ca70b4721f74?auto=format&fit=crop&w=2400&q=80', 'Aston Martin wings badge on white bodywork', 4),
  ('ferrari-sf90-stradale', 'https://images.unsplash.com/photo-1675426513824-25a43c3ae0ba?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari SF90 Stradale on a road beside sand dunes, front three-quarter view', 0),
  ('ferrari-sf90-stradale', 'https://images.unsplash.com/photo-1675426513962-1db7e4c707c3?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari SF90 Stradale on a road beside sand dunes, rear three-quarter view', 1),
  ('ferrari-sf90-stradale', 'https://images.unsplash.com/photo-1714045220139-ea1991039054?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari SF90 Stradale seen from above on a ramp', 2),
  ('ferrari-sf90-stradale', 'https://images.unsplash.com/photo-1675426513155-441c9905bffb?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari SF90 Stradale driving past a white building', 3),
  ('ferrari-sf90-stradale', 'https://images.unsplash.com/photo-1675426513303-1d094c26cc92?auto=format&fit=crop&w=2400&q=80', 'Seats and cabin of a Ferrari SF90 Stradale', 4),
  ('ferrari-sf90-stradale', 'https://images.unsplash.com/photo-1675426513141-f0020092d72e?auto=format&fit=crop&w=2400&q=80', 'Ferrari lettering on dark bodywork', 5),
  ('lexus-lc-500', 'https://images.unsplash.com/photo-1693601255981-21ad394b14ef?auto=format&fit=crop&w=2400&q=80', 'Silver Lexus LC 500 on a road at sunset, front three-quarter view', 0),
  ('lexus-lc-500', 'https://images.unsplash.com/photo-1693601276800-c3eac0efd8c4?auto=format&fit=crop&w=2400&q=80', 'Silver Lexus LC 500 on a road at dusk', 1),
  ('lexus-lc-500', 'https://images.unsplash.com/photo-1693601250965-ca56bbc5ab73?auto=format&fit=crop&w=2400&q=80', 'Silver Lexus LC 500 in front of palm trees at sunset', 2),
  ('lexus-lc-500', 'https://images.unsplash.com/photo-1693601284508-00a366b72893?auto=format&fit=crop&w=2400&q=80', 'Front of a silver Lexus LC 500 parked under trees', 3),
  ('maserati-mc20', 'https://images.unsplash.com/photo-1693722973920-4ff923274134?auto=format&fit=crop&w=2400&q=80', 'White Maserati MC20 parked in front of a building at night', 0),
  ('maserati-mc20', 'https://images.unsplash.com/photo-1691725909676-105654d24649?auto=format&fit=crop&w=2400&q=80', 'Drive mode selector of a Maserati MC20', 1),
  ('maserati-mc20', 'https://images.unsplash.com/photo-1691726325515-9e7235a0b9b6?auto=format&fit=crop&w=2400&q=80', 'Maserati trident emblem on the rear pillar of a dark grey MC20', 2),
  ('bentley-bentayga', 'https://images.unsplash.com/photo-1658593105931-3900ad253607?auto=format&fit=crop&w=2400&q=80', 'Green Bentley Bentayga parked in the snow', 0),
  ('bentley-bentayga', 'https://images.unsplash.com/photo-1658593116784-04e397b94959?auto=format&fit=crop&w=2400&q=80', 'Rear of a green Bentley Bentayga parked beside a green Lamborghini', 1),
  ('bentley-bentayga', 'https://images.unsplash.com/photo-1658593108667-75cd157bb493?auto=format&fit=crop&w=2400&q=80', 'Green Bentley Bentayga and a green Lamborghini in a snowy setting', 2),
  ('mclaren-p1', 'https://images.unsplash.com/photo-1748028265533-c12f7e3290fa?auto=format&fit=crop&w=2400&q=80', 'Dark red McLaren P1 in a studio, front three-quarter view', 0),
  ('mclaren-p1', 'https://images.unsplash.com/photo-1748028265605-5ff6ddb0322f?auto=format&fit=crop&w=2400&q=80', 'Dark red McLaren P1 in a studio, wider front three-quarter view', 1),
  ('mclaren-p1', 'https://images.unsplash.com/photo-1748028265583-edb1e1adf416?auto=format&fit=crop&w=2400&q=80', 'Dark red McLaren P1 in a studio, side view', 2),
  ('mclaren-p1', 'https://images.unsplash.com/photo-1748028265555-30565622907f?auto=format&fit=crop&w=2400&q=80', 'Dark red McLaren P1 in a studio, low front three-quarter view', 3),
  ('mclaren-p1', 'https://images.unsplash.com/photo-1748028265529-0be0aee7f674?auto=format&fit=crop&w=2400&q=80', 'Dark red McLaren P1 in a studio, seen from the front', 4),
  ('mclaren-p1', 'https://images.unsplash.com/photo-1748028265597-9f6482c77106?auto=format&fit=crop&w=2400&q=80', 'Dark red McLaren P1 in a studio, rear side view', 5),
  ('porsche-panamera-4s', 'https://images.unsplash.com/photo-1656077902689-6105e6ff3b76?auto=format&fit=crop&w=2400&q=80', 'White Porsche Panamera parked, front quarter view', 0),
  ('porsche-panamera-4s', 'https://images.unsplash.com/photo-1656077940825-23f4c9108141?auto=format&fit=crop&w=2400&q=80', 'White Porsche Panamera parked on a street, front three-quarter view', 1),
  ('porsche-panamera-4s', 'https://images.unsplash.com/photo-1656077917513-59c958f4420d?auto=format&fit=crop&w=2400&q=80', 'Rear of a white Porsche Panamera at sunset', 2),
  ('porsche-panamera-4s', 'https://images.unsplash.com/photo-1656077885832-4c1308418ee2?auto=format&fit=crop&w=2400&q=80', 'Steering wheel and instruments of a Porsche Panamera', 3),
  ('porsche-panamera-4s', 'https://images.unsplash.com/photo-1656077885491-3922185f3932?auto=format&fit=crop&w=2400&q=80', 'Leather seats and centre console of a Porsche Panamera', 4),
  ('porsche-panamera-4s', 'https://images.unsplash.com/photo-1656077884513-efd5e02193af?auto=format&fit=crop&w=2400&q=80', 'Dashboard and centre console of a Porsche Panamera', 5),
  ('lamborghini-aventador-svj', 'https://images.unsplash.com/photo-1621688285384-92e5019db2d4?auto=format&fit=crop&w=2400&q=80', 'Yellow Lamborghini Aventador SVJ in a showroom, side view', 0),
  ('lamborghini-aventador-svj', 'https://images.unsplash.com/photo-1633650915851-ad64e0935cb5?auto=format&fit=crop&w=2400&q=80', 'Front of a yellow Lamborghini Aventador', 1),
  ('lamborghini-aventador-svj', 'https://images.unsplash.com/photo-1621687263232-877d89c1846c?auto=format&fit=crop&w=2400&q=80', 'Rear of a yellow Lamborghini Aventador SVJ with its large wing', 2),
  ('aston-martin-dbx707', 'https://images.unsplash.com/photo-1664928216707-b693237e9e1f?auto=format&fit=crop&w=2400&q=80', 'Dark grey Aston Martin DBX707, front three-quarter view', 0),
  ('aston-martin-dbx707', 'https://images.unsplash.com/photo-1664928217987-ea7fcb9d3771?auto=format&fit=crop&w=2400&q=80', 'Dark grey Aston Martin DBX707 seen from the front', 1),
  ('aston-martin-dbx707', 'https://images.unsplash.com/photo-1664928217880-d17360030adf?auto=format&fit=crop&w=2400&q=80', 'Dark grey Aston Martin DBX707, rear three-quarter view with quad exhausts', 2),
  ('aston-martin-dbx707', 'https://images.unsplash.com/photo-1664928217716-2cb15c89783e?auto=format&fit=crop&w=2400&q=80', 'Rear of a dark grey Aston Martin DBX707', 3),
  ('aston-martin-dbx707', 'https://images.unsplash.com/photo-1664928217458-1b4639496c31?auto=format&fit=crop&w=2400&q=80', 'Tan leather interior of an Aston Martin DBX', 4),
  ('maserati-granturismo', 'https://images.unsplash.com/photo-1692966307728-1d615077f813?auto=format&fit=crop&w=2400&q=80', 'White Maserati GranTurismo parked on a street, seen from the front', 0),
  ('maserati-granturismo', 'https://images.unsplash.com/photo-1692966307723-8184a73e750c?auto=format&fit=crop&w=2400&q=80', 'White Maserati GranTurismo parked on a street beside a stone wall', 1),
  ('maserati-granturismo', 'https://images.unsplash.com/photo-1692966307722-d8dc2bfd52c4?auto=format&fit=crop&w=2400&q=80', 'Rear of a white Maserati GranTurismo', 2),
  ('maserati-granturismo', 'https://images.unsplash.com/photo-1692966307724-fd6ea3b9ba92?auto=format&fit=crop&w=2400&q=80', 'Front grille and headlight of a white Maserati GranTurismo', 3),
  ('maserati-granturismo', 'https://images.unsplash.com/photo-1692966307725-597819d66adb?auto=format&fit=crop&w=2400&q=80', 'Maserati script on the rear of a white GranTurismo', 4),
  ('rolls-royce-ghost', 'https://images.unsplash.com/photo-1728458664282-0d028d4941f5?auto=format&fit=crop&w=2400&q=80', 'Blue Rolls-Royce Ghost on a road with a city skyline behind', 0),
  ('rolls-royce-ghost', 'https://images.unsplash.com/photo-1728458664292-ac6d6034e78d?auto=format&fit=crop&w=2400&q=80', 'Blue Rolls-Royce Ghost parked with a city skyline behind', 1),
  ('rolls-royce-ghost', 'https://images.unsplash.com/photo-1728458602396-4f9c36579aba?auto=format&fit=crop&w=2400&q=80', 'Blue Rolls-Royce Ghost parked in front of a white building, rear three-quarter view', 2),
  ('mclaren-senna', 'https://images.unsplash.com/photo-1703248796414-19809e215ce9?auto=format&fit=crop&w=2400&q=80', 'White McLaren Senna parked in front of a building, side view', 0),
  ('mclaren-senna', 'https://images.unsplash.com/photo-1703248796413-7e2dcdf113c3?auto=format&fit=crop&w=2400&q=80', 'Rear of a white McLaren Senna with its large wing', 1),
  ('mclaren-senna', 'https://images.unsplash.com/photo-1703248796435-f5709e987f4f?auto=format&fit=crop&w=2400&q=80', 'Senna script on the rear of a McLaren Senna', 2),
  ('mclaren-senna', 'https://images.unsplash.com/photo-1703248796366-c1ddc20bbdb1?auto=format&fit=crop&w=2400&q=80', 'Rear deck and mesh of a McLaren Senna', 3),
  ('ferrari-812-superfast', 'https://images.unsplash.com/photo-1783122690794-b0e540b4b543?auto=format&fit=crop&w=2400&q=80', 'Black Ferrari 812 Superfast driving on a road, seen from the front', 0),
  ('ferrari-812-superfast', 'https://images.unsplash.com/photo-1783123139007-1c3c57219117?auto=format&fit=crop&w=2400&q=80', 'Black Ferrari 812 Superfast parked, side three-quarter view', 1),
  ('ferrari-812-superfast', 'https://images.unsplash.com/photo-1783122674012-f371172c96c3?auto=format&fit=crop&w=2400&q=80', 'Black Ferrari 812 Superfast driving on a road', 2),
  ('ferrari-812-superfast', 'https://images.unsplash.com/photo-1783122687667-16184be6e48d?auto=format&fit=crop&w=2400&q=80', 'Black Ferrari 812 Superfast on a sunny road', 3),
  ('ferrari-812-superfast', 'https://images.unsplash.com/photo-1783122645216-b611cdc8a402?auto=format&fit=crop&w=2400&q=80', 'Wheel of a black Ferrari 812 Superfast', 4),
  ('bmw-ix-xdrive50', 'https://images.unsplash.com/photo-1651078980128-feaf5bf59200?auto=format&fit=crop&w=2400&q=80', 'Black BMW iX parked on a road, front three-quarter view', 0),
  ('bmw-ix-xdrive50', 'https://images.unsplash.com/photo-1651078944944-5d5507799a51?auto=format&fit=crop&w=2400&q=80', 'Black BMW iX on a road under a cloudy sky', 1),
  ('bmw-ix-xdrive50', 'https://images.unsplash.com/photo-1651078979295-9604df3a3706?auto=format&fit=crop&w=2400&q=80', 'Black BMW iX parked on a road, seen from the front', 2),
  ('bmw-ix-xdrive50', 'https://images.unsplash.com/photo-1651078978210-01a99b0fd09e?auto=format&fit=crop&w=2400&q=80', 'Steering wheel and curved display inside a BMW iX', 3),
  ('aston-martin-vantage-f1-edition', 'https://images.unsplash.com/photo-1730365646968-baa17eb4406e?auto=format&fit=crop&w=2400&q=80', 'Green Aston Martin Vantage F1 Edition in front of an ornate building', 0),
  ('aston-martin-vantage-f1-edition', 'https://images.unsplash.com/photo-1730365647058-c75622239443?auto=format&fit=crop&w=2400&q=80', 'Green Aston Martin Vantage F1 Edition driving away, rear view', 1),
  ('aston-martin-vantage-f1-edition', 'https://images.unsplash.com/photo-1730365646529-0d0de23d7471?auto=format&fit=crop&w=2400&q=80', 'Fixed rear wing of a green Aston Martin Vantage F1 Edition', 2),
  ('aston-martin-vantage-f1-edition', 'https://images.unsplash.com/photo-1730365646841-94885fba47a3?auto=format&fit=crop&w=2400&q=80', 'Steering wheel and interior of an Aston Martin Vantage', 3),
  ('aston-martin-vantage-f1-edition', 'https://images.unsplash.com/photo-1730365646632-d24b8dc7a2f0?auto=format&fit=crop&w=2400&q=80', 'Wheel of an Aston Martin Vantage F1 Edition', 4),
  ('porsche-cayenne-turbo-coupe', 'https://images.unsplash.com/photo-1643055359735-908c15445d09?auto=format&fit=crop&w=2400&q=80', 'Black Porsche Cayenne parked in front of a glass building, front three-quarter view', 0),
  ('porsche-cayenne-turbo-coupe', 'https://images.unsplash.com/photo-1643055359951-28708b1da893?auto=format&fit=crop&w=2400&q=80', 'Black Porsche Cayenne Coupé parked in front of a glass building, side view', 1),
  ('porsche-cayenne-turbo-coupe', 'https://images.unsplash.com/photo-1643055359713-621d1202a959?auto=format&fit=crop&w=2400&q=80', 'Black Porsche Cayenne seen from the front', 2),
  ('porsche-cayenne-turbo-coupe', 'https://images.unsplash.com/photo-1643055360267-71a87fc2acbf?auto=format&fit=crop&w=2400&q=80', 'Black Porsche Cayenne parked in front of a modern building', 3),
  ('porsche-cayenne-turbo-coupe', 'https://images.unsplash.com/photo-1643055360300-f8ca2f6d2367?auto=format&fit=crop&w=2400&q=80', 'Black Porsche Cayenne parked beside a lawn', 4),
  ('ferrari-laferrari', 'https://images.unsplash.com/photo-1654442594766-68a1aa2ea5c8?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari LaFerrari on display in a dark hall, front three-quarter view', 0),
  ('ferrari-laferrari', 'https://images.unsplash.com/photo-1654442594649-76a5deed23dd?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari LaFerrari on display, seen from the front', 1),
  ('ferrari-laferrari', 'https://images.unsplash.com/photo-1654442594688-77c7bfc195b5?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari LaFerrari on display, front quarter view', 2),
  ('ferrari-laferrari', 'https://images.unsplash.com/photo-1654442594787-1161dab5a2a1?auto=format&fit=crop&w=2400&q=80', 'Side of a red Ferrari LaFerrari with its yellow shield badge', 3),
  ('ferrari-laferrari', 'https://images.unsplash.com/photo-1654442594732-7d1e5a04474d?auto=format&fit=crop&w=2400&q=80', 'Front corner of a red Ferrari LaFerrari', 4),
  ('maserati-ghibli-s-q4', 'https://images.unsplash.com/photo-1710384952894-7ac67a85bb29?auto=format&fit=crop&w=2400&q=80', 'Black Maserati Ghibli parked in front of an industrial building, front three-quarter view', 0),
  ('maserati-ghibli-s-q4', 'https://images.unsplash.com/photo-1710384914737-b916a01ef1c9?auto=format&fit=crop&w=2400&q=80', 'Black Maserati Ghibli parked in front of an industrial building, closer front view', 1),
  ('maserati-ghibli-s-q4', 'https://images.unsplash.com/photo-1710384929737-3b1bff44f6f8?auto=format&fit=crop&w=2400&q=80', 'Black Maserati Ghibli parked in front of a grey building', 2),
  ('maserati-ghibli-s-q4', 'https://images.unsplash.com/photo-1710384950337-01837cd101b1?auto=format&fit=crop&w=2400&q=80', 'Black Maserati Ghibli seen from a distance, side view', 3),
  ('maserati-ghibli-s-q4', 'https://images.unsplash.com/photo-1710384933211-ccd12606d21e?auto=format&fit=crop&w=2400&q=80', 'Black Maserati Ghibli in a car park', 4),
  ('bmw-m8-competition', 'https://images.unsplash.com/photo-1667328529746-78f385ce51f7?auto=format&fit=crop&w=2400&q=80', 'Blue BMW M8 Competition parked on a street, front three-quarter view', 0),
  ('bmw-m8-competition', 'https://images.unsplash.com/photo-1667328541593-cfd92d4a571a?auto=format&fit=crop&w=2400&q=80', 'Blue BMW M8 Competition parked on a street', 1),
  ('bmw-m8-competition', 'https://images.unsplash.com/photo-1667328549104-c125874407be?auto=format&fit=crop&w=2400&q=80', 'Rear of a blue BMW M8 Competition in front of an old building', 2),
  ('bmw-m8-competition', 'https://images.unsplash.com/photo-1667328629962-472cbd0ad7ae?auto=format&fit=crop&w=2400&q=80', 'Blue BMW M8 Competition with tyre smoke behind it', 3),
  ('bmw-m8-competition', 'https://images.unsplash.com/photo-1667328609102-e51a715bfa53?auto=format&fit=crop&w=2400&q=80', 'Blue BMW M8 Competition parked in front of a brick building', 4),
  ('range-rover-sport-svr', 'https://images.unsplash.com/photo-1679506675930-4713a26f62a8?auto=format&fit=crop&w=2400&q=80', 'Grey Range Rover Sport parked beneath a concrete structure, side view', 0),
  ('range-rover-sport-svr', 'https://images.unsplash.com/photo-1679506640602-0144b3bb5053?auto=format&fit=crop&w=2400&q=80', 'Grey Range Rover Sport SVR, rear three-quarter view with quad exhausts', 1),
  ('range-rover-sport-svr', 'https://images.unsplash.com/photo-1679506640605-acaa4c7d46ed?auto=format&fit=crop&w=2400&q=80', 'Front of a grey Range Rover Sport', 2),
  ('range-rover-sport-svr', 'https://images.unsplash.com/photo-1679506675554-bbe1d27937b1?auto=format&fit=crop&w=2400&q=80', 'Bonnet lettering and grille of a grey Range Rover Sport', 3),
  ('range-rover-sport-svr', 'https://images.unsplash.com/photo-1679506640617-e429ddc31e52?auto=format&fit=crop&w=2400&q=80', 'Range Rover lettering on the tailgate of a grey Range Rover Sport', 4),
  ('lexus-lfa', 'https://images.unsplash.com/photo-1778352757538-f703293b5c5a?auto=format&fit=crop&w=2400&q=80', 'White Lexus LFA on a red carpet, seen from the front', 0),
  ('lexus-lfa', 'https://images.unsplash.com/photo-1778352757500-e99fbab2199a?auto=format&fit=crop&w=2400&q=80', 'Front quarter of a white Lexus LFA', 1),
  ('lexus-lfa', 'https://images.unsplash.com/photo-1778352757493-5d3534042f57?auto=format&fit=crop&w=2400&q=80', 'Rear of a white Lexus LFA on a red carpet', 2),
  ('lexus-lfa', 'https://images.unsplash.com/photo-1778352757530-62a83c5e2a5d?auto=format&fit=crop&w=2400&q=80', 'Rear corner and spoiler of a white Lexus LFA', 3),
  ('lexus-lfa', 'https://images.unsplash.com/photo-1778774016711-13be047fc932?auto=format&fit=crop&w=2400&q=80', 'Interior of a Lexus LFA', 4),
  ('lexus-lfa', 'https://images.unsplash.com/photo-1778774243535-f3b8a1757687?auto=format&fit=crop&w=2400&q=80', 'V10 engine of a Lexus LFA', 5),
  ('bentley-continental-gtc', 'https://images.unsplash.com/photo-1749215530386-e011171450df?auto=format&fit=crop&w=2400&q=80', 'Light blue Bentley Continental GT Convertible parked on a street, front three-quarter view', 0),
  ('bentley-continental-gtc', 'https://images.unsplash.com/photo-1749215530415-6a4cd6b31141?auto=format&fit=crop&w=2400&q=80', 'Light blue Bentley Continental GT Convertible seen from the front', 1),
  ('bentley-continental-gtc', 'https://images.unsplash.com/photo-1749215530402-320501b8cc00?auto=format&fit=crop&w=2400&q=80', 'Rear of a light blue Bentley Continental GT Convertible with its fabric roof raised', 2),
  ('audi-rs-7-sportback', 'https://images.unsplash.com/photo-1635519882236-6c5e9a78bf6f?auto=format&fit=crop&w=2400&q=80', 'Grey Audi RS 7 Sportback parked in front of a building, front three-quarter view', 0),
  ('audi-rs-7-sportback', 'https://images.unsplash.com/photo-1635519882242-9a4910edc79a?auto=format&fit=crop&w=2400&q=80', 'Grey Audi RS 7 Sportback in front of a modern building, rear three-quarter view', 1),
  ('audi-rs-7-sportback', 'https://images.unsplash.com/photo-1635519882252-368d96c38542?auto=format&fit=crop&w=2400&q=80', 'Grey Audi RS 7 Sportback parked beside a lawn, side view', 2),
  ('audi-rs-7-sportback', 'https://images.unsplash.com/photo-1635519882377-752ca9927226?auto=format&fit=crop&w=2400&q=80', 'Grey Audi RS 7 Sportback seen from above and behind', 3),
  ('audi-rs-7-sportback', 'https://images.unsplash.com/photo-1635519880760-bb82195e2341?auto=format&fit=crop&w=2400&q=80', 'Grey Audi RS 7 Sportback driving down a street', 4),
  ('audi-rs-7-sportback', 'https://images.unsplash.com/photo-1635519880825-0e3da7b607e8?auto=format&fit=crop&w=2400&q=80', 'Grey Audi RS 7 Sportback driving towards the camera', 5),
  ('mclaren-570s', 'https://images.unsplash.com/photo-1615394695852-da39a8df9bf1?auto=format&fit=crop&w=2400&q=80', 'Orange McLaren 570S parked under a bridge, front three-quarter view', 0),
  ('mclaren-570s', 'https://images.unsplash.com/photo-1615394687948-5989f0bdc3f1?auto=format&fit=crop&w=2400&q=80', 'Orange McLaren 570S in a dark garage, side view', 1),
  ('mclaren-570s', 'https://images.unsplash.com/photo-1615394969303-db3d79ef4d2a?auto=format&fit=crop&w=2400&q=80', 'Orange McLaren 570S with both doors raised', 2),
  ('mclaren-570s', 'https://images.unsplash.com/photo-1615394767355-b2a71c95468c?auto=format&fit=crop&w=2400&q=80', 'Orange McLaren 570S seen from the front with its doors raised', 3),
  ('mclaren-570s', 'https://images.unsplash.com/photo-1615394687989-2e889e8ac363?auto=format&fit=crop&w=2400&q=80', 'Orange McLaren 570S parked in a dark garage', 4),
  ('mercedes-benz-eqc-400', 'https://images.unsplash.com/photo-1652510055787-838c09362a46?auto=format&fit=crop&w=2400&q=80', 'Front quarter of a white Mercedes-Benz EQC parked on a snowy road', 0),
  ('mercedes-benz-eqc-400', 'https://images.unsplash.com/photo-1652510055794-3bcfcde60fc6?auto=format&fit=crop&w=2400&q=80', 'Rear quarter of a white Mercedes-Benz EQC in the snow', 1),
  ('mercedes-benz-eqc-400', 'https://images.unsplash.com/photo-1652510055632-ac08d017f52e?auto=format&fit=crop&w=2400&q=80', 'Headlight and grille of a white Mercedes-Benz EQC', 2),
  ('mercedes-benz-eqc-400', 'https://images.unsplash.com/photo-1652510055721-45f6d7c47002?auto=format&fit=crop&w=2400&q=80', 'EQC 400 badge and tail light of a white Mercedes-Benz EQC', 3),
  ('mercedes-benz-eqc-400', 'https://images.unsplash.com/photo-1652510076706-636d4b641f37?auto=format&fit=crop&w=2400&q=80', 'EQ graphic on the digital display of a Mercedes-Benz EQC', 4),
  ('mercedes-benz-eqc-400', 'https://images.unsplash.com/photo-1652510076880-f4769916c606?auto=format&fit=crop&w=2400&q=80', 'Steering wheel and interior of a Mercedes-Benz EQC', 5),
  ('ferrari-roma', 'https://images.unsplash.com/photo-1779301523210-9226fc66ef71?auto=format&fit=crop&w=2400&q=80', 'Red Ferrari Roma in a dark showroom, front three-quarter view', 0),
  ('ferrari-roma', 'https://images.unsplash.com/photo-1643422487068-e3b0202c6b7c?auto=format&fit=crop&w=2400&q=80', 'Front of a red Ferrari Roma in a showroom with a prancing horse on the wall', 1),
  ('ferrari-roma', 'https://images.unsplash.com/photo-1770064747660-11fbb800cb37?auto=format&fit=crop&w=2400&q=80', 'Roma emblem on red Ferrari bodywork', 2),
  ('ferrari-roma', 'https://images.unsplash.com/photo-1770064746893-c93e3fde849f?auto=format&fit=crop&w=2400&q=80', 'Steering wheel of a Ferrari Roma', 3)
) as i (vehicle_slug, image_url, alt_text, display_order)
join public.vehicles v on v.slug = i.vehicle_slug
on conflict (vehicle_id, display_order) do update
set image_url = excluded.image_url, alt_text = excluded.alt_text;

-- A gallery that became shorter loses its extra pictures.
delete from public.vehicle_images vi
using public.vehicles v, (
values
  ('porsche-911-gt3-rs', 4),
  ('lamborghini-huracan-tecnica', 4),
  ('ferrari-488-gtb', 4),
  ('mercedes-amg-gt-r', 5),
  ('range-rover-autobiography', 4),
  ('ferrari-f8-tributo', 3),
  ('lamborghini-urus', 3),
  ('mercedes-maybach-s-580', 4),
  ('mercedes-amg-g-63', 4),
  ('porsche-taycan-4s', 4),
  ('bmw-m4-competition', 4),
  ('bmw-m5-competition', 4),
  ('audi-r8-v10-performance', 3),
  ('audi-e-tron-gt-quattro', 5),
  ('bugatti-chiron', 6),
  ('rolls-royce-cullinan', 3),
  ('mclaren-720s', 4),
  ('bentley-continental-gt', 5),
  ('aston-martin-dbs-superleggera', 5),
  ('ferrari-sf90-stradale', 6),
  ('lexus-lc-500', 4),
  ('maserati-mc20', 3),
  ('bentley-bentayga', 3),
  ('mclaren-p1', 6),
  ('porsche-panamera-4s', 6),
  ('lamborghini-aventador-svj', 3),
  ('aston-martin-dbx707', 5),
  ('maserati-granturismo', 5),
  ('rolls-royce-ghost', 3),
  ('mclaren-senna', 4),
  ('ferrari-812-superfast', 5),
  ('bmw-ix-xdrive50', 4),
  ('aston-martin-vantage-f1-edition', 5),
  ('porsche-cayenne-turbo-coupe', 5),
  ('ferrari-laferrari', 5),
  ('maserati-ghibli-s-q4', 5),
  ('bmw-m8-competition', 5),
  ('range-rover-sport-svr', 5),
  ('lexus-lfa', 6),
  ('bentley-continental-gtc', 3),
  ('audi-rs-7-sportback', 6),
  ('mclaren-570s', 5),
  ('mercedes-benz-eqc-400', 6),
  ('ferrari-roma', 4)
) as c (vehicle_slug, total)
where vi.vehicle_id = v.id
  and v.slug = c.vehicle_slug
  and vi.display_order >= c.total::integer;

-- Configurator choices -------------------------------------------------------
insert into public.config_options (
  vehicle_id, category, option_name, option_value, price_adjustment,
  asset_url, is_available, metadata
)
select
  v.id, o.category, o.option_name, o.option_value,
  o.price_adjustment::numeric, o.asset_url, o.is_available::boolean,
  o.metadata::jsonb
from (
values
  ('porsche-911-gt3-rs', 'paint', 'Silver', 'original', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#8e8e8d","original":true}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Obsidian Black', 'obsidian-black', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0b0b0d","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Graphite Grey', 'graphite-grey', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#3a3d42","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Sterling Silver', 'sterling-silver', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b4b8bd","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Ivory White', 'ivory-white', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#eeeeea","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Racing Red', 'racing-red', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#c4121c","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Burgundy', 'burgundy', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#5a0f1c","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Burnt Orange', 'burnt-orange', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#d8500a","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Solar Yellow', 'solar-yellow', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#f0b400","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Racing Green', 'racing-green', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#12372a","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Azure Blue', 'azure-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#1f5fbf","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Midnight Blue', 'midnight-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0f1e45","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'paint', 'Champagne', 'champagne', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b59a6a","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'finish', 'Gloss', 'gloss', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#8e8e8d","original":false,"description":"A deep shine with crisp reflections."}'::jsonb),
  ('porsche-911-gt3-rs', 'finish', 'Metallic', 'metallic', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#8e8e8d","original":true,"description":"A bright metal sheen under clear lacquer."}'::jsonb),
  ('porsche-911-gt3-rs', 'finish', 'Matte', 'matte', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#8e8e8d","original":false,"description":"A flat surface that swallows reflections."}'::jsonb),
  ('porsche-911-gt3-rs', 'wheel-design', 'Original wheels', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Design","kind":"design","swatch":"#191919","original":true,"description":"The wheels that are part of this 3D model."}'::jsonb),
  ('porsche-911-gt3-rs', 'wheels', 'Black', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#191919","original":true}'::jsonb),
  ('porsche-911-gt3-rs', 'wheels', 'Bright Silver', 'bright-silver', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#c9ccd1","original":false,"description":"Polished bright metal"}'::jsonb),
  ('porsche-911-gt3-rs', 'wheels', 'Gunmetal', 'gunmetal', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#4a4d52","original":false,"description":"Dark satin metal"}'::jsonb),
  ('porsche-911-gt3-rs', 'wheels', 'Bronze', 'bronze', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#8a6a3c","original":false,"description":"Warm satin metal"}'::jsonb),
  ('porsche-911-gt3-rs', 'wheels', 'Champagne Gold', 'champagne-gold', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#b89a5e","original":false,"description":"Pale gold satin metal"}'::jsonb),
  ('porsche-911-gt3-rs', 'calipers', 'Yellow', 'original', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#ffbe00","original":true}'::jsonb),
  ('porsche-911-gt3-rs', 'calipers', 'Red', 'red', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#d0161b","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'calipers', 'Orange', 'orange', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#e8650a","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'calipers', 'Blue', 'blue', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#0b4bd6","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'calipers', 'Green', 'green', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#2f9e44","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'calipers', 'Silver', 'silver', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#b9bdc2","original":false}'::jsonb),
  ('porsche-911-gt3-rs', 'calipers', 'Black', 'black', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#0d0d0f","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Orange', 'original', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#d94a08","original":true}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Obsidian Black', 'obsidian-black', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0b0b0d","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Graphite Grey', 'graphite-grey', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#3a3d42","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Sterling Silver', 'sterling-silver', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b4b8bd","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Ivory White', 'ivory-white', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#eeeeea","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Racing Red', 'racing-red', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#c4121c","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Burgundy', 'burgundy', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#5a0f1c","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Solar Yellow', 'solar-yellow', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#f0b400","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Racing Green', 'racing-green', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#12372a","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Azure Blue', 'azure-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#1f5fbf","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Midnight Blue', 'midnight-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0f1e45","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'paint', 'Champagne', 'champagne', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b59a6a","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'finish', 'Gloss', 'gloss', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#d94a08","original":false,"description":"A deep shine with crisp reflections."}'::jsonb),
  ('lamborghini-huracan-tecnica', 'finish', 'Metallic', 'metallic', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#d94a08","original":true,"description":"A bright metal sheen under clear lacquer."}'::jsonb),
  ('lamborghini-huracan-tecnica', 'finish', 'Matte', 'matte', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#d94a08","original":false,"description":"A flat surface that swallows reflections."}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheel-design', 'Original wheels', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Design","kind":"design","swatch":"#9ea3a8","original":true,"description":"The wheels that are part of this 3D model."}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheels', 'Silver', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#9ea3a8","original":true}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheels', 'Bright Silver', 'bright-silver', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#c9ccd1","original":false,"description":"Polished bright metal"}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheels', 'Gunmetal', 'gunmetal', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#4a4d52","original":false,"description":"Dark satin metal"}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheels', 'Gloss Black', 'gloss-black', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#0c0c0e","original":false,"description":"Black with a mirror shine"}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheels', 'Satin Black', 'satin-black', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#131315","original":false,"description":"Black with a soft, low sheen"}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheels', 'Bronze', 'bronze', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#8a6a3c","original":false,"description":"Warm satin metal"}'::jsonb),
  ('lamborghini-huracan-tecnica', 'wheels', 'Champagne Gold', 'champagne-gold', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#b89a5e","original":false,"description":"Pale gold satin metal"}'::jsonb),
  ('lamborghini-huracan-tecnica', 'calipers', 'Red', 'original', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#e51f05","original":true}'::jsonb),
  ('lamborghini-huracan-tecnica', 'calipers', 'Yellow', 'yellow', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#f2c200","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'calipers', 'Orange', 'orange', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#e8650a","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'calipers', 'Blue', 'blue', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#0b4bd6","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'calipers', 'Green', 'green', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#2f9e44","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'calipers', 'Silver', 'silver', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#b9bdc2","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'calipers', 'Black', 'black', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#0d0d0f","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'seats', 'Tan', 'original', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Seat colour","kind":"colour","swatch":"#733312","original":true}'::jsonb),
  ('lamborghini-huracan-tecnica', 'seats', 'Black', 'black', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Seat colour","kind":"colour","swatch":"#121214","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'seats', 'Cream', 'cream', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Seat colour","kind":"colour","swatch":"#d9d2c3","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'seats', 'Navy', 'navy', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Seat colour","kind":"colour","swatch":"#1a2540","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'seats', 'Stone Grey', 'stone-grey', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Seat colour","kind":"colour","swatch":"#5a5d62","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'seat-finish', 'Leather', 'leather', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Seat finish","kind":"finish","swatch":"#733312","original":true,"description":"Smooth, with a soft shine."}'::jsonb),
  ('lamborghini-huracan-tecnica', 'seat-finish', 'Suede effect', 'suede', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Seat finish","kind":"finish","swatch":"#733312","original":false,"description":"Matte, with a soft glow at the edges."}'::jsonb),
  ('lamborghini-huracan-tecnica', 'cabin', 'Black', 'original', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Dashboard and panels","kind":"colour","swatch":"#0d0d0d","original":true}'::jsonb),
  ('lamborghini-huracan-tecnica', 'cabin', 'Graphite', 'graphite', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Dashboard and panels","kind":"colour","swatch":"#30333a","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'cabin', 'Espresso', 'espresso', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Dashboard and panels","kind":"colour","swatch":"#3d2619","original":false}'::jsonb),
  ('lamborghini-huracan-tecnica', 'cabin', 'Navy', 'navy', 0, null, true, '{"step":"interior","stepLabel":"Interior","optionLabel":"Dashboard and panels","kind":"colour","swatch":"#18243f","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Deep Red', 'original', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#890d12","original":true}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Obsidian Black', 'obsidian-black', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0b0b0d","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Graphite Grey', 'graphite-grey', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#3a3d42","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Sterling Silver', 'sterling-silver', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b4b8bd","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Ivory White', 'ivory-white', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#eeeeea","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Racing Red', 'racing-red', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#c4121c","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Burgundy', 'burgundy', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#5a0f1c","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Burnt Orange', 'burnt-orange', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#d8500a","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Solar Yellow', 'solar-yellow', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#f0b400","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Racing Green', 'racing-green', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#12372a","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Azure Blue', 'azure-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#1f5fbf","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Midnight Blue', 'midnight-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0f1e45","original":false}'::jsonb),
  ('ferrari-488-gtb', 'paint', 'Champagne', 'champagne', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b59a6a","original":false}'::jsonb),
  ('ferrari-488-gtb', 'finish', 'Gloss', 'gloss', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#890d12","original":true,"description":"A deep shine with crisp reflections."}'::jsonb),
  ('ferrari-488-gtb', 'finish', 'Metallic', 'metallic', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#890d12","original":false,"description":"A bright metal sheen under clear lacquer."}'::jsonb),
  ('ferrari-488-gtb', 'finish', 'Matte', 'matte', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#890d12","original":false,"description":"A flat surface that swallows reflections."}'::jsonb),
  ('ferrari-488-gtb', 'wheel-design', 'Original wheels', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Design","kind":"design","swatch":"#505050","original":true,"description":"The wheels that are part of this 3D model."}'::jsonb),
  ('ferrari-488-gtb', 'wheels', 'Dark Grey', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#505050","original":true}'::jsonb),
  ('ferrari-488-gtb', 'wheels', 'Bright Silver', 'bright-silver', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#c9ccd1","original":false,"description":"Polished bright metal"}'::jsonb),
  ('ferrari-488-gtb', 'wheels', 'Gloss Black', 'gloss-black', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#0c0c0e","original":false,"description":"Black with a mirror shine"}'::jsonb),
  ('ferrari-488-gtb', 'wheels', 'Satin Black', 'satin-black', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#131315","original":false,"description":"Black with a soft, low sheen"}'::jsonb),
  ('ferrari-488-gtb', 'wheels', 'Bronze', 'bronze', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#8a6a3c","original":false,"description":"Warm satin metal"}'::jsonb),
  ('ferrari-488-gtb', 'wheels', 'Champagne Gold', 'champagne-gold', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#b89a5e","original":false,"description":"Pale gold satin metal"}'::jsonb),
  ('ferrari-488-gtb', 'calipers', 'Yellow', 'original', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#f8eb03","original":true}'::jsonb),
  ('ferrari-488-gtb', 'calipers', 'Red', 'red', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#d0161b","original":false}'::jsonb),
  ('ferrari-488-gtb', 'calipers', 'Orange', 'orange', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#e8650a","original":false}'::jsonb),
  ('ferrari-488-gtb', 'calipers', 'Blue', 'blue', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#0b4bd6","original":false}'::jsonb),
  ('ferrari-488-gtb', 'calipers', 'Green', 'green', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#2f9e44","original":false}'::jsonb),
  ('ferrari-488-gtb', 'calipers', 'Silver', 'silver', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#b9bdc2","original":false}'::jsonb),
  ('ferrari-488-gtb', 'calipers', 'Black', 'black', 0, null, true, '{"step":"brakes","stepLabel":"Brakes","optionLabel":"Caliper colour","kind":"colour","swatch":"#0d0d0f","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Green', 'original', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#70bb5a","original":true}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Obsidian Black', 'obsidian-black', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0b0b0d","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Graphite Grey', 'graphite-grey', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#3a3d42","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Sterling Silver', 'sterling-silver', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b4b8bd","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Ivory White', 'ivory-white', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#eeeeea","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Racing Red', 'racing-red', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#c4121c","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Burgundy', 'burgundy', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#5a0f1c","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Burnt Orange', 'burnt-orange', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#d8500a","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Solar Yellow', 'solar-yellow', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#f0b400","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Racing Green', 'racing-green', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#12372a","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Azure Blue', 'azure-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#1f5fbf","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Midnight Blue', 'midnight-blue', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#0f1e45","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'paint', 'Champagne', 'champagne', 0, null, true, '{"step":"exterior","stepLabel":"Exterior","optionLabel":"Exterior colour","kind":"colour","swatch":"#b59a6a","original":false}'::jsonb),
  ('mercedes-amg-gt-r', 'finish', 'Gloss', 'gloss', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#70bb5a","original":false,"description":"A deep shine with crisp reflections."}'::jsonb),
  ('mercedes-amg-gt-r', 'finish', 'Metallic', 'metallic', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#70bb5a","original":true,"description":"A bright metal sheen under clear lacquer."}'::jsonb),
  ('mercedes-amg-gt-r', 'finish', 'Matte', 'matte', 0, null, true, '{"step":"finish","stepLabel":"Paint finish","optionLabel":"Paint finish","kind":"finish","swatch":"#70bb5a","original":false,"description":"A flat surface that swallows reflections."}'::jsonb),
  ('mercedes-amg-gt-r', 'wheel-design', 'Original wheels', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Design","kind":"design","swatch":"#7c7c7e","original":true,"description":"The wheels that are part of this 3D model."}'::jsonb),
  ('mercedes-amg-gt-r', 'wheels', 'Grey', 'original', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#7c7c7e","original":true}'::jsonb),
  ('mercedes-amg-gt-r', 'wheels', 'Bright Silver', 'bright-silver', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#c9ccd1","original":false,"description":"Polished bright metal"}'::jsonb),
  ('mercedes-amg-gt-r', 'wheels', 'Gunmetal', 'gunmetal', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#4a4d52","original":false,"description":"Dark satin metal"}'::jsonb),
  ('mercedes-amg-gt-r', 'wheels', 'Gloss Black', 'gloss-black', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#0c0c0e","original":false,"description":"Black with a mirror shine"}'::jsonb),
  ('mercedes-amg-gt-r', 'wheels', 'Satin Black', 'satin-black', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#131315","original":false,"description":"Black with a soft, low sheen"}'::jsonb),
  ('mercedes-amg-gt-r', 'wheels', 'Bronze', 'bronze', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#8a6a3c","original":false,"description":"Warm satin metal"}'::jsonb),
  ('mercedes-amg-gt-r', 'wheels', 'Champagne Gold', 'champagne-gold', 0, null, true, '{"step":"wheels","stepLabel":"Wheels","optionLabel":"Wheel colour","kind":"colour","swatch":"#b89a5e","original":false,"description":"Pale gold satin metal"}'::jsonb)
) as o (
  vehicle_slug, category, option_name, option_value, price_adjustment,
  asset_url, is_available, metadata
)
join public.vehicles v on v.slug = o.vehicle_slug
on conflict (vehicle_id, category, option_value) do update
set
  option_name = excluded.option_name,
  price_adjustment = excluded.price_adjustment,
  asset_url = excluded.asset_url,
  is_available = excluded.is_available,
  metadata = excluded.metadata;

-- A choice the code no longer offers is switched off, not deleted: a saved
-- configuration may still name it.
update public.config_options co
set is_available = false
from public.vehicles v
where co.vehicle_id = v.id
  and v.legacy_id is not null
  and co.is_available
  and not exists (
    select 1
    from (
    values
  ('porsche-911-gt3-rs', 'paint', 'original'),
  ('porsche-911-gt3-rs', 'paint', 'obsidian-black'),
  ('porsche-911-gt3-rs', 'paint', 'graphite-grey'),
  ('porsche-911-gt3-rs', 'paint', 'sterling-silver'),
  ('porsche-911-gt3-rs', 'paint', 'ivory-white'),
  ('porsche-911-gt3-rs', 'paint', 'racing-red'),
  ('porsche-911-gt3-rs', 'paint', 'burgundy'),
  ('porsche-911-gt3-rs', 'paint', 'burnt-orange'),
  ('porsche-911-gt3-rs', 'paint', 'solar-yellow'),
  ('porsche-911-gt3-rs', 'paint', 'racing-green'),
  ('porsche-911-gt3-rs', 'paint', 'azure-blue'),
  ('porsche-911-gt3-rs', 'paint', 'midnight-blue'),
  ('porsche-911-gt3-rs', 'paint', 'champagne'),
  ('porsche-911-gt3-rs', 'finish', 'gloss'),
  ('porsche-911-gt3-rs', 'finish', 'metallic'),
  ('porsche-911-gt3-rs', 'finish', 'matte'),
  ('porsche-911-gt3-rs', 'wheel-design', 'original'),
  ('porsche-911-gt3-rs', 'wheels', 'original'),
  ('porsche-911-gt3-rs', 'wheels', 'bright-silver'),
  ('porsche-911-gt3-rs', 'wheels', 'gunmetal'),
  ('porsche-911-gt3-rs', 'wheels', 'bronze'),
  ('porsche-911-gt3-rs', 'wheels', 'champagne-gold'),
  ('porsche-911-gt3-rs', 'calipers', 'original'),
  ('porsche-911-gt3-rs', 'calipers', 'red'),
  ('porsche-911-gt3-rs', 'calipers', 'orange'),
  ('porsche-911-gt3-rs', 'calipers', 'blue'),
  ('porsche-911-gt3-rs', 'calipers', 'green'),
  ('porsche-911-gt3-rs', 'calipers', 'silver'),
  ('porsche-911-gt3-rs', 'calipers', 'black'),
  ('lamborghini-huracan-tecnica', 'paint', 'original'),
  ('lamborghini-huracan-tecnica', 'paint', 'obsidian-black'),
  ('lamborghini-huracan-tecnica', 'paint', 'graphite-grey'),
  ('lamborghini-huracan-tecnica', 'paint', 'sterling-silver'),
  ('lamborghini-huracan-tecnica', 'paint', 'ivory-white'),
  ('lamborghini-huracan-tecnica', 'paint', 'racing-red'),
  ('lamborghini-huracan-tecnica', 'paint', 'burgundy'),
  ('lamborghini-huracan-tecnica', 'paint', 'solar-yellow'),
  ('lamborghini-huracan-tecnica', 'paint', 'racing-green'),
  ('lamborghini-huracan-tecnica', 'paint', 'azure-blue'),
  ('lamborghini-huracan-tecnica', 'paint', 'midnight-blue'),
  ('lamborghini-huracan-tecnica', 'paint', 'champagne'),
  ('lamborghini-huracan-tecnica', 'finish', 'gloss'),
  ('lamborghini-huracan-tecnica', 'finish', 'metallic'),
  ('lamborghini-huracan-tecnica', 'finish', 'matte'),
  ('lamborghini-huracan-tecnica', 'wheel-design', 'original'),
  ('lamborghini-huracan-tecnica', 'wheels', 'original'),
  ('lamborghini-huracan-tecnica', 'wheels', 'bright-silver'),
  ('lamborghini-huracan-tecnica', 'wheels', 'gunmetal'),
  ('lamborghini-huracan-tecnica', 'wheels', 'gloss-black'),
  ('lamborghini-huracan-tecnica', 'wheels', 'satin-black'),
  ('lamborghini-huracan-tecnica', 'wheels', 'bronze'),
  ('lamborghini-huracan-tecnica', 'wheels', 'champagne-gold'),
  ('lamborghini-huracan-tecnica', 'calipers', 'original'),
  ('lamborghini-huracan-tecnica', 'calipers', 'yellow'),
  ('lamborghini-huracan-tecnica', 'calipers', 'orange'),
  ('lamborghini-huracan-tecnica', 'calipers', 'blue'),
  ('lamborghini-huracan-tecnica', 'calipers', 'green'),
  ('lamborghini-huracan-tecnica', 'calipers', 'silver'),
  ('lamborghini-huracan-tecnica', 'calipers', 'black'),
  ('lamborghini-huracan-tecnica', 'seats', 'original'),
  ('lamborghini-huracan-tecnica', 'seats', 'black'),
  ('lamborghini-huracan-tecnica', 'seats', 'cream'),
  ('lamborghini-huracan-tecnica', 'seats', 'navy'),
  ('lamborghini-huracan-tecnica', 'seats', 'stone-grey'),
  ('lamborghini-huracan-tecnica', 'seat-finish', 'leather'),
  ('lamborghini-huracan-tecnica', 'seat-finish', 'suede'),
  ('lamborghini-huracan-tecnica', 'cabin', 'original'),
  ('lamborghini-huracan-tecnica', 'cabin', 'graphite'),
  ('lamborghini-huracan-tecnica', 'cabin', 'espresso'),
  ('lamborghini-huracan-tecnica', 'cabin', 'navy'),
  ('ferrari-488-gtb', 'paint', 'original'),
  ('ferrari-488-gtb', 'paint', 'obsidian-black'),
  ('ferrari-488-gtb', 'paint', 'graphite-grey'),
  ('ferrari-488-gtb', 'paint', 'sterling-silver'),
  ('ferrari-488-gtb', 'paint', 'ivory-white'),
  ('ferrari-488-gtb', 'paint', 'racing-red'),
  ('ferrari-488-gtb', 'paint', 'burgundy'),
  ('ferrari-488-gtb', 'paint', 'burnt-orange'),
  ('ferrari-488-gtb', 'paint', 'solar-yellow'),
  ('ferrari-488-gtb', 'paint', 'racing-green'),
  ('ferrari-488-gtb', 'paint', 'azure-blue'),
  ('ferrari-488-gtb', 'paint', 'midnight-blue'),
  ('ferrari-488-gtb', 'paint', 'champagne'),
  ('ferrari-488-gtb', 'finish', 'gloss'),
  ('ferrari-488-gtb', 'finish', 'metallic'),
  ('ferrari-488-gtb', 'finish', 'matte'),
  ('ferrari-488-gtb', 'wheel-design', 'original'),
  ('ferrari-488-gtb', 'wheels', 'original'),
  ('ferrari-488-gtb', 'wheels', 'bright-silver'),
  ('ferrari-488-gtb', 'wheels', 'gloss-black'),
  ('ferrari-488-gtb', 'wheels', 'satin-black'),
  ('ferrari-488-gtb', 'wheels', 'bronze'),
  ('ferrari-488-gtb', 'wheels', 'champagne-gold'),
  ('ferrari-488-gtb', 'calipers', 'original'),
  ('ferrari-488-gtb', 'calipers', 'red'),
  ('ferrari-488-gtb', 'calipers', 'orange'),
  ('ferrari-488-gtb', 'calipers', 'blue'),
  ('ferrari-488-gtb', 'calipers', 'green'),
  ('ferrari-488-gtb', 'calipers', 'silver'),
  ('ferrari-488-gtb', 'calipers', 'black'),
  ('mercedes-amg-gt-r', 'paint', 'original'),
  ('mercedes-amg-gt-r', 'paint', 'obsidian-black'),
  ('mercedes-amg-gt-r', 'paint', 'graphite-grey'),
  ('mercedes-amg-gt-r', 'paint', 'sterling-silver'),
  ('mercedes-amg-gt-r', 'paint', 'ivory-white'),
  ('mercedes-amg-gt-r', 'paint', 'racing-red'),
  ('mercedes-amg-gt-r', 'paint', 'burgundy'),
  ('mercedes-amg-gt-r', 'paint', 'burnt-orange'),
  ('mercedes-amg-gt-r', 'paint', 'solar-yellow'),
  ('mercedes-amg-gt-r', 'paint', 'racing-green'),
  ('mercedes-amg-gt-r', 'paint', 'azure-blue'),
  ('mercedes-amg-gt-r', 'paint', 'midnight-blue'),
  ('mercedes-amg-gt-r', 'paint', 'champagne'),
  ('mercedes-amg-gt-r', 'finish', 'gloss'),
  ('mercedes-amg-gt-r', 'finish', 'metallic'),
  ('mercedes-amg-gt-r', 'finish', 'matte'),
  ('mercedes-amg-gt-r', 'wheel-design', 'original'),
  ('mercedes-amg-gt-r', 'wheels', 'original'),
  ('mercedes-amg-gt-r', 'wheels', 'bright-silver'),
  ('mercedes-amg-gt-r', 'wheels', 'gunmetal'),
  ('mercedes-amg-gt-r', 'wheels', 'gloss-black'),
  ('mercedes-amg-gt-r', 'wheels', 'satin-black'),
  ('mercedes-amg-gt-r', 'wheels', 'bronze'),
  ('mercedes-amg-gt-r', 'wheels', 'champagne-gold')
    ) as keep (vehicle_slug, category, option_value)
    where keep.vehicle_slug = v.slug
      and keep.category = co.category
      and keep.option_value = co.option_value
  );

commit;

-- What is in the database now.
select
  (select count(*) from public.brands) as brands,
  (select count(*) from public.vehicles) as vehicles,
  (select count(*) from public.vehicles where model_3d_url is not null) as vehicles_with_3d,
  (select count(*) from public.vehicle_images) as pictures,
  (select count(*) from public.config_options where is_available) as configurator_choices;
