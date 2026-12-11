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
