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
