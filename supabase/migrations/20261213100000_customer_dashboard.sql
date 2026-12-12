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
