# AUTOVÉRA backend: accounts and database

AUTOVÉRA's pages used to be drawn from data in the code. Phase 8 added a
backend beside that, on [Supabase](https://supabase.com): customer accounts,
and a database for what belongs to an account. Phase 9 added the customer
dashboard on top of it: everything under `/account`. Phase 10 added the
Admin Command Center: everything under `/admin`. Phase 11 made the public
marketplace read its vehicles from the database, so what an administrator
saves on `/admin/vehicles` is what visitors see.

This page explains how it fits together and how to set it up, in order.

- [How it fits together](#how-it-fits-together)
- [1. Connect the project](#1-connect-the-project)
- [2. Create the database](#2-create-the-database)
- [3. Check the security rules](#3-check-the-security-rules)
- [4. Storage buckets](#4-storage-buckets)
- [5. Email confirmation and email links](#5-email-confirmation-and-email-links)
- [6. Create the first administrator](#6-create-the-first-administrator)
- [7. Test accounts by hand](#7-test-accounts-by-hand)
- [8. Deploy](#8-deploy)
- [The customer dashboard](#the-customer-dashboard)
- [The administrator pages](#the-administrator-pages)
- [Answering customers by hand](#answering-customers-by-hand)
- [How the public pages read the vehicles](#how-the-public-pages-read-the-vehicles)
- [Changing the vehicle catalogue](#changing-the-vehicle-catalogue)
- [What is not built yet](#what-is-not-built-yet)
- [When something goes wrong](#when-something-goes-wrong)
- [Where everything is](#where-everything-is)

## How it fits together

```
 Visitor's browser                Next.js server                 Supabase
 ─────────────────                ──────────────                 ────────
 forms, wishlist,   ── sends ──▶  server actions      ── as the ──▶  Auth (accounts,
 Configurator                     check the input,      signed-in     passwords, email)
                                  check who is asking   visitor
 browser client     ◀─ cookies ─  proxy renews the                 Database (9 tables,
 follows the session              session                          row level security)

                                                                   Storage (3 buckets)
```

Three ideas carry the whole design.

**The database is the lock, not the website.** Every table has row level
security: rules, inside the database, that decide which rows each visitor
may read or change. The website also checks things, to give friendly
messages, but nothing is protected by those checks. If the website had a bug,
the database would still refuse.

**Only the public key is used.** The site talks to Supabase with the
_publishable_ key, which is designed to be visible in every browser. The
secret key is not used anywhere and must never be given to the site.

**The site keeps working without the backend.** The vehicle pages, the 3D
Explorer, the Configurator and the Showroom are drawn from the vehicle
catalogue in the database (see
[How the public pages read the vehicles](#how-the-public-pages-read-the-vehicles)).
If Supabase is unreachable, not configured or empty, they fall back to the
built-in list in the code (`src/lib/data/vehicles.ts`), which is the same 44
listings the database was filled from, and only the account features step
aside, and they say so.

### What lives where

| Thing                          | Signed out   | Signed in                              |
| ------------------------------ | ------------ | -------------------------------------- |
| Vehicle pages, 3D models       | The code     | The code                               |
| Wishlist                       | This browser | The account (the browser keeps a copy) |
| Saved configurations           | This browser | The account (the browser keeps a copy) |
| Configuration in progress      | This browser | This browser                           |
| Enquiries, test-drive requests | Not possible | The account                            |
| Notifications                  | None         | The account                            |
| Profile, profile picture       | None         | The account                            |

Signing in adds what the browser had saved as a guest to the account.
Signing out removes the browser's copy of the account's lists.

> AUTOVÉRA is a demonstration. Enquiries and test-drive requests are stored
> with the sender's account. Nothing more happens to them unless the site's
> administrator changes a status or writes a reply by hand
> ([how](#answering-customers-by-hand)). The forms and the dashboard say so.

## 1. Connect the project

The site needs two values from your Supabase project. Both are public.

1. In the Supabase dashboard, open your project and find the API settings
   (**Project Settings → API**, or the **Connect** button).
2. Copy the **Project URL**. It looks like `https://abcdefghijklmnop.supabase.co`.
3. Copy the **publishable** key. It starts with `sb_publishable_`.
4. In the project folder, copy `.env.example` to `.env.local` and fill in:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

5. Restart `npm run dev`.

`.env.local` is ignored by Git, so these values never reach GitHub.

**Never** put the _secret_ key (`sb_secret_...`, or the older `service_role`
key) in these variables or in any variable whose name starts with
`NEXT_PUBLIC_`. Anything with that prefix is copied into the website's code
for every visitor to read. The site does not need the secret key, and
`src/lib/supabase/config.ts` refuses to connect if it finds one there.

## 2. Create the database

The database is described by six SQL files in `supabase/`:

| File                                                 | What it does                                                                                                                       |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `migrations/20261212100000_tables.sql`               | Creates the first nine tables, their constraints and indexes                                                                       |
| `migrations/20261212100100_security.sql`             | Permissions, row level security, the triggers that create profiles and enforce limits                                              |
| `migrations/20261212100200_storage.sql`              | The three storage buckets and their rules                                                                                          |
| `migrations/20261213100000_customer_dashboard.sql`   | The customer dashboard: notifications, account-deletion requests, replies to enquiries, cancelling requests                        |
| `migrations/20261214100000_admin_command_center.sql` | The administrator pages: the activity log, enquiry notes, preferences, reports, "Sold", locks on a listing's address and 3D record |
| `seed.sql`                                           | Copies the 44 vehicle listings from the code into the database                                                                     |

For convenience, `supabase/setup.sql` is all six joined together, in order.

**To set up a project:**

1. In the Supabase dashboard, open **SQL Editor** and start a new query.
2. Open `supabase/setup.sql` in a text editor, select everything, copy it.
3. Paste it into the SQL Editor and press **Run**.
4. The result at the bottom should read: 14 brands, 44 vehicles, 4 vehicles
   with 3D, 195 pictures, 124 Configurator choices.

Every file is safe to run more than once: nothing is created twice, and the
vehicle import updates the rows it made before. If you prefer, run the six
files one at a time in the order of the table above; the result is the same.

**To update a project that was set up before the customer dashboard**, run
only `migrations/20261213100000_customer_dashboard.sql`, the same way: copy
it, paste it into the SQL Editor, press **Run**. It adds two tables and a few
columns and rules. It does not remove or rewrite any customer's data: the
only change to existing rows is a new "last changed" date, set to the day
each request was made. It creates no notifications for things that happened
before it ran. Run it **before** publishing the dashboard's code: until it
has run, the dashboard still shows a customer's requests, but notifications,
cancelling a request and asking for an account to be deleted say they need a
database update.

**To update a project that was set up before the administrator pages**, run
only `migrations/20261214100000_admin_command_center.sql`, the same way. It
adds three tables (the activity log, enquiry notes, each administrator's
preferences), five report functions that only administrators can call, and a
few rules. It does not remove or rewrite any customer's data or any listing:

- "Sold" becomes a fourth availability for a listing.
- A listing's description is limited to 5,000 characters, a picture's address
  must start with `https://` and a picture's description is limited to 300
  characters. The live project's 44 listings and 195 pictures were read before
  this was written and all already meet these rules, so the file adds them
  without changing a single row.
- A listing's web address, its built-in id and its 3D model record cannot be
  changed over the web, even by an administrator, and a built-in listing
  cannot be deleted over the web.

Run it **before** publishing the administrator pages' code. Until it has run,
`/admin` opens for an administrator but says that it needs a database update.

**The editor will ask before it runs.** Supabase's SQL Editor shows a caution
for this file, with two things in it:

- _"destructive operations"_: the file replaces its own rules (it drops each
  one and creates it again, which is what makes it safe to re-run) and removes
  pictures of vehicles that are no longer in the code. It never removes a
  table, an account or a customer's data.
- _"creates a table without enabling Row Level Security"_: a false alarm. The
  editor checks the top of the file, where the tables are created, and does
  not see that the same file switches row level security on for every one of
  them a little further down.

Choose **Run without RLS**. Despite its name, that button means "run the file
exactly as it is written", and the file as written turns row level security
on. Then do step 3, which checks on the real database that it is on.

### The tables

| Table                       | Holds                                              | Who can read                   | Who can write                                                               |
| --------------------------- | -------------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------- |
| `profiles`                  | One row per account: name, phone, picture, role    | Its owner; administrators      | Its owner (name, phone, picture only)                                       |
| `brands`                    | The 14 makes                                       | Everyone                       | Administrators                                                              |
| `vehicles`                  | The 44 listings, including each 3D model's record  | Everyone                       | Administrators                                                              |
| `vehicle_images`            | The listings' pictures                             | Everyone                       | Administrators                                                              |
| `config_options`            | The Configurator's choices for the four 3D cars    | Everyone                       | Administrators                                                              |
| `saved_configurations`      | A customer's saved configurations                  | Their owner; administrators    | Their owner                                                                 |
| `wishlists`                 | A customer's saved vehicles                        | Their owner; administrators    | Their owner                                                                 |
| `enquiries`                 | Messages sent from the Contact page, and replies   | Their sender; administrators   | Sender creates; administrators set the status and write the reply           |
| `test_drive_bookings`       | Requests from the Test Drive page                  | Their sender; administrators   | Sender creates, and may cancel while pending; administrators set the status |
| `notifications`             | What happened to a customer's requests and account | Their owner                    | The database only; the owner may mark one as read                           |
| `account_deletion_requests` | A customer's request to have their account deleted | Their owner; administrators    | Owner asks and may withdraw; administrators decline                         |
| `admin_activity`            | What administrators did: a log                     | Administrators                 | The database only. Nobody can edit or delete a line                         |
| `enquiry_notes`             | Internal notes on an enquiry                       | Administrators                 | Administrators add; nobody edits or deletes. Customers never see them       |
| `admin_preferences`         | An administrator's own page size, range, layout    | Their owner (an administrator) | Their owner                                                                 |

A few rules worth knowing:

- A new account always gets the role `customer`. Nothing sent at sign-up can
  change that, and the role cannot be changed through the website or the web
  API at all, not even by an administrator. See
  [step 6](#6-create-the-first-administrator).
- A row's owner (`user_id`) is filled in by the database from the signed-in
  session. The website cannot choose it, so nobody can file a row under
  another account.
- Limits stop one account flooding the database: 200 wishlist vehicles, 50
  saved configurations, 5 enquiries in 24 hours, 5 open test-drive requests,
  10 test-drive requests in 24 hours, 3 deletion requests in 24 hours.
- A customer can change exactly one thing about a test-drive request: cancel
  it while it is still pending. They cannot confirm it, complete it, reopen
  it, move it to another day or hand it to another account. Only an
  administrator can confirm a request.
- Nobody can write a notification through the website. The database writes
  one itself when a request is stored, when an administrator changes a
  status or replies, and when an account's password or email address
  changes. A customer cannot create, edit or delete one, only mark their own
  as read.
- Over the web, nobody (an administrator included) can change a listing's
  web address, its built-in id or its 3D model's record and file address, and
  nobody can delete one of the 44 built-in listings. Those are changed in the
  code and by `seed.sql`, by hand. A listing an administrator adds can be
  deleted, unless a wishlist, enquiry or request points at it.
- The activity log is written by the database itself, from the change, so an
  action cannot be done without leaving a line. A line cannot be edited or
  removed through the website or the web API, not even by an administrator.
- A customer cannot delete their account by themselves. They can ask, and
  withdraw the request. See [Answering customers by hand](#answering-customers-by-hand).

## 3. Check the security rules

There are three sets of tests. None of them needs a password.

**On your computer** (no Supabase project involved):

```bash
npm run db:test
```

This starts a real PostgreSQL database in memory, runs the migrations and
the vehicle import twice, compares every imported listing with the code
field by field, and then runs 257 security checks: each rule is tried as a
signed-out visitor, as two different customers, and as an administrator.

```bash
npm run check:forms
```

This feeds every form's rules good and bad input: invalid emails, weak
passwords, a web page disguised as a picture, addresses that try to redirect
to another website, and so on.

**On your real project**, after step 2, there are two tests.

From inside the database, as signed-in customers and an administrator:

1. Open `supabase/tests/security_checks.sql`, copy all of it.
2. Paste it into the SQL Editor and press **Run**.
3. Read the table it returns. Every row should say `passed = true`.

The script makes temporary accounts inside the database, tries what each
should and should not be able to do, and then undoes everything it did,
whether the checks pass or not. No email is sent and no real account is
touched.

From outside, as a stranger on the internet:

```bash
npm run db:probe
```

This uses only the project's address and public key from `.env.local`, the
same two values every visitor's browser has. It asks for the vehicle
catalogue (which it should get), and for customers' data, the right to write,
the database's helper functions and file uploads (which it should not).

Both were run on the live project on 12 December 2026, before the customer
dashboard's update: 99 of 99 checks inside the database, and every outside
probe, gave the expected answer.

The customer dashboard's update was run on the live project later the same
day, and both were run again after it: 160 of 160 checks inside the
database, and every outside probe, the two new tables included, gave the
expected answer. A record of the database taken just before the checks and
just after them was identical, so they left nothing behind. The live
project's tables, columns, rules, triggers, functions and permissions were
also compared with the local test database and are the same.

The administrator update has been tested on the local database only: the 257
checks (97 of them new) pass there, and on `npm run db:probe` the live project
correctly reports the new tables and functions as "not created yet". Run both
on the live project right after running the update (the second needs no
password).

Passing these checks is evidence, not proof for all time. Run them again
whenever a migration changes.

## 4. Storage buckets

Migration 3 creates the buckets; there is nothing to click. To see them,
open **Storage** in the dashboard.

| Bucket           | For              | Visible to                        | Uploads by     | Limits                      |
| ---------------- | ---------------- | --------------------------------- | -------------- | --------------------------- |
| `vehicle-images` | Pictures of cars | Everyone                          | Administrators | 5 MB; JPEG, PNG, WebP, AVIF |
| `vehicle-models` | 3D model files   | Everyone                          | Administrators | 50 MB; GLB, glTF            |
| `avatars`        | Profile pictures | Only the owner and administrators | The owner      | 2 MB; JPEG, PNG, WebP       |

A profile picture is stored at `<the owner's user id>/<file name>`, and the
rules only let a visitor read or write inside the folder named after their
own id. The picture is checked three times: in the browser, on the server
(which reads the file's first bytes to see what it really is), and by the
bucket itself.

The site's 3D models are **not** in storage. They stay where they have
always been, in `public/models/cars/`, and their addresses have not changed.
`vehicle-models` exists so that a later, deliberate move is possible.

## 5. Email confirmation and email links

Supabase sends two kinds of email for AUTOVÉRA: "confirm your email" after
sign-up, and "reset your password". Both contain a link back to the site.

Supabase renames its dashboard menus now and then. If a path below is not
where it says, look through the **Authentication** section for the words in
bold.

### Tell Supabase where the site is (required)

Supabase only sends people to addresses it has been told about. Until you do
this, the links in its emails point at `http://localhost:3000`, which is not
AUTOVÉRA.

In the dashboard, open **Authentication → URL Configuration** and set:

- **Site URL**: `https://autovera-murex.vercel.app`
- **Redirect URLs**, add both:
  - `https://autovera-murex.vercel.app/**`
  - `http://localhost:3100/**`

### Keep email confirmation on

Under **Authentication → Sign In / Providers → Email**, "Confirm email"
should be on (it is by default). With it on, a new account cannot sign in
until its owner has opened the link, which proves the address is theirs.

### Know the limits of Supabase's built-in email

Out of the box, Supabase sends email through its own shared service, which
is meant for trying things out. At the time of writing:

- it only delivers to the email addresses of your Supabase team (you), and
- it sends only a few emails an hour.

That is enough to test with your own address. For other people to be able to
sign up, connect your own email provider under **Authentication → Emails →
SMTP Settings**.

### Optional: links that work in any browser

With Supabase's standard emails, a link only works in the browser that asked
for it. Someone who signs up on a laptop and opens the email on a phone has
their address confirmed, but is not signed in on the phone, and a password
reset opened in a different browser asks them to start again.

To lift that limit, change two templates under **Authentication → Emails**.

Confirm signup:

```html
<a
  href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/account"
>
  Confirm your email
</a>
```

Reset password:

```html
<a
  href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password"
>
  Choose a new password
</a>
```

The site's `/auth/confirm` page understands both kinds of link. Note that
`{{ .SiteURL }}` is the Site URL you set above, so with these templates the
links always open the live site, also for accounts created on your computer.

## 6. Create the first administrator

An administrator is an ordinary account whose profile says `admin`. That
word can only be written from inside the database. There is no page, form or
web request that can do it, which is the point: nobody can promote
themselves.

1. Create an account on the site in the normal way and confirm its email.
2. In the dashboard, open **SQL Editor** and run, with your own address:

   ```sql
   update public.profiles
   set role = 'admin'
   where email = 'you@example.com';
   ```

3. Check it:

   ```sql
   select email, role from public.profiles where role = 'admin';
   ```

To take the role away again, run the same statement with `'customer'`.

Nothing promotes anyone automatically, and no page does it. Once the account
is an administrator and the administrator update (step 2) has been run, sign
in at `/login`. The site's top bar then shows a gold **Admin** link (only for an
administrator, and only after the page has read the account) that opens `/admin`
in a new tab, so the site and the admin pages stay open side by side. You can
also type `/admin` yourself. A signed-in customer who opens `/admin`
sees "Page not found", exactly as for an address that does not exist. A
signed-out visitor is sent to `/login`.

## 7. Test accounts by hand

Passwords are typed by people, so this part is yours. Use an address you can
read; a second one lets you test that customers cannot see each other's data.

| Step              | What to do                                                            | What should happen                                                                                                 |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Sign up           | Open `/signup`, fill in the form                                      | "Check your inbox"                                                                                                 |
| Before confirming | Try to sign in at `/login`                                            | Refused: "Please confirm your email address first"                                                                 |
| Confirm           | Open the link in the email                                            | You arrive on `/account`, signed in                                                                                |
| Profile           | Look at `/account/profile`                                            | Your name and email are there; the role is not editable                                                            |
| Stay signed in    | Reload; close the tab and open the site again                         | Still signed in; the top bar says "Account"                                                                        |
| Edit profile      | Change your name or phone, save                                       | "Your details have been saved."                                                                                    |
| Picture           | Add a JPEG or PNG under 2 MB                                          | It appears. Try a PDF: refused                                                                                     |
| Wishlist          | Save two cars, sign out, sign in again                                | They are still there. Signed out, the list is empty                                                                |
| Guest to account  | Signed out, save a car; then sign in                                  | The car joins your account's wishlist                                                                              |
| Configuration     | Configure a car, save it on the Summary step                          | "Saved as … to your account."                                                                                      |
| Enquiry           | Send one from `/contact`                                              | "Your enquiry has been stored"; it is listed on `/account/enquiries`                                               |
| Test drive        | Request one from `/test-drive`                                        | Stored; listed on `/account/bookings` as Pending, with a notification. Ask for the same car and day again: refused |
| Cancel            | On `/account/bookings`, cancel the pending request                    | It becomes Cancelled and can no longer be changed                                                                  |
| Rename            | On `/account/configurations`, rename a configuration                  | The new name shows there and in the Configurator                                                                   |
| Change password   | `/account/settings`: current password, then a new one                 | "Your password has been changed"; a notification says so too                                                       |
| Notifications     | Open `/account/notifications`, mark one as read                       | The count beside "Notifications" goes down                                                                         |
| Deletion request  | `/account/settings`: ask for the account to be deleted, then withdraw | The page shows the open request, then the form again                                                               |
| Private pages     | Signed out, open `/account`                                           | Sent to `/login`, and back to `/account` after signing in                                                          |
| Sign out          | Press Sign Out in the dashboard                                       | Back on the home page; the top bar says "Login"                                                                    |
| Forgot password   | `/forgot-password`, enter your address                                | The same message whether or not the address exists                                                                 |
| Reset             | Open the link in the email, choose a new password                     | Signed in; the old password no longer works                                                                        |
| Two accounts      | Sign in as a second account                                           | None of the first account's wishlist, requests or picture is visible                                               |

## 8. Deploy

The live site is on Vercel and rebuilds whenever `main` changes.

1. **Give Vercel the two values.** In the Vercel project, open **Settings →
   Environment Variables** and add `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, for Production and Preview. They
   are the same public values as in `.env.local`.
2. **Do step 5** if you have not: the Site URL and the redirect addresses.
3. **Merge the code into `main`.** Vercel builds and publishes it.
4. Open the live site and run through the table in step 7 once more.

Without step 1 the live site still works: the account pages simply say that
accounts are not available.

Values that start with `NEXT_PUBLIC_` are built into the site when it is
built, so after changing them on Vercel, redeploy.

## The customer dashboard

Everything under `/account` is the signed-in customer's own. Each page checks
the session on the server before it reads anything, asks only for that
customer's rows, and the database's rules would refuse anyone else's even if
a page asked.

| Page                      | Shows                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `/account`                | Overview: counts of saved vehicles, configurations, upcoming test drives, active enquiries |
| `/account/profile`        | Name, telephone, picture; email, whether it is verified, when the account was created      |
| `/account/wishlist`       | The wishlist: the same list as the hearts and `/wishlist`                                  |
| `/account/vehicles`       | Every car saved, configured, asked to drive or written about, with its key figures         |
| `/account/configurations` | Saved configurations: open, rename, copy link, delete                                      |
| `/account/bookings`       | Test-drive requests and their status; a pending one can be cancelled                       |
| `/account/enquiries`      | Enquiries, their status, and the reply if there is one                                     |
| `/account/notifications`  | Notifications; mark as read                                                                |
| `/account/settings`       | Change password, email verification, sign out of other devices, ask for account deletion   |

Every number on these pages is counted from the customer's own rows. Nothing
is invented: a count that cannot be read is not shown as zero.

Notifications are read when a page is opened; they do not arrive by
themselves while a page is open. They are shown on the site only: no email
is sent.

**Looking at the dashboard without signing in.** While developing
(`npm run dev`), `/dev/account/overview` (and `/profile`, `/bookings`, and
so on) draws the same pages with sample data, under a banner that says so.
`?state=empty` and `?state=problem` show the other states. Those addresses
answer "Page not found" on the published site.

## The administrator pages

Everything under `/admin` is for administrators only. There is one door and it
is checked three times: the site's proxy sends a signed-out visitor to
`/login`; every page asks the server, on every visit, who is signed in and
what their profile's role is, and shows a customer "Page not found" without
drawing any of the frame; and the database itself refuses an administrator's
action from anyone else, so a forged request is refused too. Every button
runs a server action that checks the role first and checks its input with the
same Zod rules the forms use. No secret key is used anywhere.

| Page                                          | What it does                                                                                                                                                                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/admin`                                      | Overview: counts read from the database, a trend of enquiries and test-drive requests, stock by availability, brand and category, what waits                                                                                                    |
| `/admin/vehicles`                             | Search, filter (brand, category, availability, price, featured), sort and page the listings; table or grid; add, edit, feature, mark sold, delete                                                                                               |
| `/admin/vehicles/new`, `/admin/vehicles/<id>` | The listing form with a live preview, full-page preview, specifications and photographs (upload, order, cover, description, remove)                                                                                                             |
| `/admin/customers`                            | Customers: name, email, whether it is confirmed, saved items, enquiries and test drives. Read-only                                                                                                                                              |
| `/admin/enquiries`                            | Enquiries: search, status, detail, status buttons, a reply the customer sees, internal notes only administrators see                                                                                                                            |
| `/admin/bookings`                             | Test-drive requests: upcoming or past, search, status; confirm, decline, complete, reopen                                                                                                                                                       |
| `/admin/analytics`                            | Real counts over 30 days, 90 days, 12 months or all time                                                                                                                                                                                        |
| `/admin/activity`                             | The log: who did what, to what, and when. Filter by action or administrator                                                                                                                                                                     |
| `/admin/settings`                             | Your profile and picture; change your password at any time (the current one is asked first); "forgotten it" emails a reset link to your own address; signing out (here or everywhere); the administrators; your own page size, range and layout |

**What is real and what is not.** Every number is counted from the database
when the page is opened. Where the site records nothing, the page says so
instead of showing a figure: it does not measure which cars are viewed most,
what visitors do, revenue or sales (there are no payments), and it cannot
suspend or delete a customer's account (that needs a secret key that the
website deliberately does not have). Prices are demo prices.

**Edits reach the public pages.** A change made on `/admin/vehicles`
(a price, an availability, the featured star, a photograph, a new listing,
a deletion) renews the public pages' copy of the catalogue at once. See
[How the public pages read the vehicles](#how-the-public-pages-read-the-vehicles)
for what visitors see, including a listing marked **Sold**.

**Photographs.** The browser sends a JPEG, PNG or WebP of up to 5 MB straight
to the `vehicle-images` bucket, which only administrators may write to; the
server then checks the file really arrived before it adds it to the listing.
A listing always keeps at least one photograph. Nothing here touches the 3D
models or their files.

**The log.** Each of these leaves a line, written by the database: a listing
added, changed, featured, marked sold or deleted; a photograph added, removed
or reordered; a brand added; an enquiry's status or reply; a note; a
test-drive status; an account-deletion decision; a role change (including one
made in the SQL Editor, shown as "database console"); and a change to your own
preferences.

**Looking at the pages without signing in.** While developing (`npm run dev`),
`/dev/admin/overview` (and `/vehicles`, `/customers`, `/enquiries`,
`/bookings`, `/analytics`, `/activity`, `/settings`) draws the same pages with
sample data, under a banner that says so. `?state=empty` and `?state=problem`
show the other states. Those addresses answer "Page not found" on the
published site. In the preview a button's action is refused, as it would be
for a stranger.

**To test by hand**, after the administrator update has been run and your
account is an administrator:

| Step               | What to do                                                                                    | What should happen                                                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Signed out         | Open `/admin` in a private window                                                             | Sent to `/login`, and back to `/admin` after signing in                                                                                                      |
| A customer         | Sign in as an account that is not an administrator, open `/admin`                             | "Page not found"; the admin pages are never drawn                                                                                                            |
| Sign in            | Sign in as the administrator, open `/admin`                                                   | The overview, with your name at the top right                                                                                                                |
| Overview           | Compare its counts with the Supabase **Table Editor**                                         | They match                                                                                                                                                   |
| Add a listing      | `/admin/vehicles` → Add Vehicle, fill the form, upload a photo, save                          | It appears in the list; a line appears in `/admin/activity`; **and first in the public `/inventory`**, with dashes for any figure left empty and no 3D model |
| Edit and feature   | Change its price; press the star                                                              | Saved; two more lines in the log; **the new price shows on the public page, and the star puts it on the home page**                                          |
| Sold               | Set a listing's availability to Sold                                                          | **Its public page shows a Sold badge and no test-drive button; `/test-drive` no longer lists it**                                                            |
| Built-in listing   | Look at the delete button on one of the 44                                                    | Disabled, with the reason                                                                                                                                    |
| Delete             | Delete the listing you added, confirm                                                         | It is gone, and its photograph with it                                                                                                                       |
| Enquiry            | Send one as a customer; open it in `/admin/enquiries`, mark it in progress, add a note, reply | The customer's `/account/enquiries` shows the status and the reply, not the note                                                                             |
| Test drive         | Request one as a customer; confirm it in `/admin/bookings`                                    | The customer's `/account/bookings` says Confirmed and a notification arrives                                                                                 |
| Change password    | `/admin/settings` → Change password: current, new, new again                                  | "Your password has been changed"; other devices are signed out; the new one works at the next sign-in                                                        |
| Forgotten password | `/admin/settings` → Email Me a Reset Link                                                     | A message to your own address; its link opens `/reset-password` and lets you choose a new password (needs step 5's email to be working)                      |
| Sign out           | Sidebar → Sign Out                                                                            | Back on the home page; `/admin` sends you to `/login` again                                                                                                  |

## Answering customers by hand

The administrator pages do all of this now (`/admin/enquiries`,
`/admin/bookings`). The SQL below still works, for example before the
administrator update has been run, or if the pages cannot be reached. It acts
in the Supabase dashboard's **SQL Editor**, and each change writes the
customer a notification by itself.

**Test-drive requests.** See what is waiting, then confirm, complete or
cancel one by its `id`:

```sql
select id, preferred_date, preferred_time, contact_name, status
from public.test_drive_bookings
where status = 'pending'
order by created_at;

update public.test_drive_bookings
set status = 'confirmed' -- or 'completed', 'cancelled'
where id = 'the-id-from-the-list';
```

A request only ever reads "Confirmed" on the site after this has been done.

**Enquiries.** Write a reply; the status becomes "Responded" by itself:

```sql
select id, name, message, status
from public.enquiries
where status in ('new', 'in_progress')
order by created_at;

update public.enquiries
set response = 'Thank you for your message. ...'
where id = 'the-id-from-the-list';
```

To mark one as being looked at or closed without replying, set `status` to
`'in_progress'` or `'closed'` instead.

**Requests to delete an account.** A customer can ask; nothing is deleted
until the administrator does it:

```sql
select r.id, r.user_id, p.email, r.reason, r.created_at
from public.account_deletion_requests r
join public.profiles p on p.id = r.user_id
where r.status = 'pending'
order by r.created_at;
```

To carry one out:

1. **Storage** → `avatars`: delete the folder named after that `user_id`, if
   there is one. (Stored files cannot be removed with SQL.)
2. **Authentication** → **Users**: find the account and delete it.

Deleting the user removes their profile, wishlist, saved configurations,
test-drive requests, enquiries, notifications and the deletion request
itself in the same moment, and touches nothing else. The security checks
test exactly that ("Deleting an account").

To refuse a request instead, set its `status` to `'declined'`.

## How the public pages read the vehicles

Every public page that shows cars (the home page, `/inventory`, a vehicle's
page, its 3D Explorer and Configurator, `/compare`, `/wishlist`, the
Showroom, the test-drive and contact menus, the comparison bar, and the
customer dashboard's lists) reads one place: `src/lib/catalogue`. It asks the
database for the `brands`, `vehicles` and `vehicle_images` tables as a
**signed-out visitor** (the public key and no cookies, so the answer is the
same for everyone and can be shared), and turns each row into the same
listing the code used to provide.

- **It is cached, and renewed when an administrator saves.** The answer is
  kept for up to five minutes. Every save on the admin pages that changes a
  listing, a brand or a photograph renews it immediately, so an administrator
  who opens a public page after saving sees the change. A change made outside
  the website (in the SQL Editor, or by running `seed.sql`) shows within five
  minutes.
- **If the database cannot be reached, the pages still work.** When Supabase
  is not configured, does not answer, or holds no vehicles, the pages draw the
  built-in list from the code and write a warning on the server
  ("drawing the built-in vehicle list, not the database"). That list is asked
  again after a minute, so the site returns to the database by itself.
- **The 3D models never come from the database.** A listing's 3D record
  (what the model really shows, whether it passed its tests, the credit its
  licence requires) is written by hand in `src/lib/data/vehicle-models.ts` and
  matched to the listing by its web address. So every 3D page, credit line
  and licence label is exactly as before, and a listing an administrator
  adds has **no 3D model** and says so ("No 3D model of this car yet").
- **A listing added in the admin pages** appears first in the inventory
  (newest first), is known to wishlists, the comparison and requests by its
  database id (the built-in listings keep their short ids, for example
  `atv-001`), and may leave out anything the form does not require: a figure
  it does not have is shown as a dash, never as 0, and a description, features
  or highlights it does not have are simply not shown.
- **A listing with no photograph is not shown** to the public (every page uses
  the first photograph as its cover). Photographs must be Unsplash pictures or
  files uploaded to this project's own storage; any other address is ignored.
- **A listing the pages cannot draw is left out, with a reason in the server
  log**, instead of breaking a page: a category, body type, fuel, transmission
  or availability the site does not know, no brand, or no valid price.
- **Sold.** A listing marked Sold stays visible, with a "Sold" badge. Its page
  says test drives are closed and offers "Contact About This Vehicle"
  instead; the test-drive form leaves it out and the server refuses a request
  for it. It can still be saved to a wishlist, compared and asked about.
  (Marking a listing Sold needs the administrator update, migration 5, step 2.)
- **Prices and specifications stay labelled as demonstration.** Nothing about
  that wording changes with where the data comes from.

## Changing the vehicle catalogue

The database is now the source of truth for what the public pages show, and
the administrator pages are the way to change it. The code still holds the
original 44 listings and every 3D record, and `seed.sql` copies the 44
listings into the database, so a wishlist, an enquiry or a booking has a real
vehicle to point at. When a listing in `src/lib/data/vehicles.ts` or a 3D
record in `src/lib/data/vehicle-models.ts` changes:

```bash
npm run db:build
```

That rewrites `supabase/seed.sql` and `supabase/setup.sql` from the code.
Then run `supabase/seed.sql` in the SQL Editor. It updates the existing rows
and adds new ones; it never invents a value and never deletes a vehicle.

**Mind the administrator pages.** The import sets each of the 44 built-in
listings, and its pictures, back to what the code says. A price, an
availability or a photograph changed on `/admin/vehicles` for one of those
would be lost, and pictures an administrator added to one would be removed.
Listings that an administrator added are not touched. So run the import only
when the code's version is the one you want.

The import copies each listing exactly, including `specs_verified: false`,
each 3D model's file address, its readiness flags, the options it supports,
and the credit its licence requires. `npm run db:test` checks that copy
against the code, field by field.

## What is not built yet

- **No 3D models for new listings.** Only the built-in listings with a tested
  3D model have an Explorer, a Configurator page and a place in the Showroom.
  A listing added in the admin pages shows "No 3D model of this car yet".
  Adding a model means a new record in `src/lib/data/vehicle-models.ts` and
  its file, by hand.
- **A built-in listing's web address cannot be changed over the web**, so it
  keeps its 3D model; if it were changed in the SQL Editor, the page would
  lose its 3D model rather than show the wrong one.
- **No view tracking, revenue or sales figures.** The site does not record
  what visitors view or buy, so the analytics page shows what it can count
  (customers, enquiries, test-drive requests, stock) and says what it cannot.
- **Customers cannot be suspended or deleted from the Command Center.** That
  needs a secret key, which the website deliberately does not hold. See
  [Answering customers by hand](#answering-customers-by-hand).
- **No guest enquiries.** Sending an enquiry or a test-drive request needs
  an account.
- **Nobody answers by themselves.** Requests are stored, not sent to anyone.
  A status or a reply only changes when the administrator changes it.
- **No email notifications.** Notifications are shown in the dashboard only,
  and appear when a page is opened or reloaded.
- **Changing the sign-in email address** is marked "coming soon": it needs a
  working email service first (step 5).
- **No list of signed-in devices.** The sign-in service does not offer one to
  a website. The dashboard can sign the other devices out.
- **Accounts are not deleted automatically.** A customer asks; the
  administrator carries it out by hand.
- **No "recently viewed" list.** The site does not record which pages a
  visitor opens, so the dashboard shows recently _saved_ vehicles instead.
- **No payments.**

## When something goes wrong

| What you see                                             | What it means                                                                                                                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Accounts are not available on this copy of the site"    | The two values in step 1 are missing, or the server was not restarted                                                                                                           |
| "The site's database has not been set up yet"            | Step 2 has not been run on this project                                                                                                                                         |
| "The vehicle catalogue has not been imported"            | The tables exist but `seed.sql` has not been run                                                                                                                                |
| The public pages show the original 44 cars, not my edits | The server log says "drawing the built-in vehicle list": the database was not reachable, so check step 1 and `npm run db:probe`. A listing with no photograph is also not shown |
| The email link opens `localhost:3000`                    | Step 5: the Site URL has not been set                                                                                                                                           |
| "That link could not be used here"                       | The link ran out, was used already, or was opened in a different browser                                                                                                        |
| No email arrives                                         | The built-in email service only reaches your Supabase team's addresses, a few times an hour                                                                                     |
| "Too many attempts"                                      | Supabase's rate limit. Wait a minute                                                                                                                                            |
| `/account` says there is no profile                      | The account was created before step 2. Run `setup.sql`: it creates the missing profiles                                                                                         |
| "This page needs a database update"                      | The customer dashboard's file (`20261213100000_customer_dashboard.sql`, step 2) has not been run on this project                                                                |
| `/admin` says it needs a database update                 | The administrator file (`20261214100000_admin_command_center.sql`, step 2) has not been run on this project                                                                     |
| `/admin` says "Page not found" when signed in            | The account's role is `customer`. Step 6 makes it an administrator (from the SQL Editor only)                                                                                   |
| "Direct deletion from storage tables is not allowed"     | Supabase's own guard: stored files can only be removed through the Storage page or the site, never with a `delete` in the SQL Editor                                            |

## Where everything is

```
.env.example                    the settings template (no real values)
next.config.ts                  raises the form size limit for profile pictures
src/proxy.ts                    renews sessions; guards /account and /admin
src/lib/supabase/
  config.ts                     reads the two settings; refuses a secret key
  client.ts                     the browser's Supabase client
  server.ts                     the server's Supabase client; "who is asking?"
  session.ts                    session renewal, used by the proxy
  database.types.ts             the tables, for TypeScript
src/lib/validation/             the rules every form shares (Zod)
src/lib/actions/                the server actions
  auth.ts                       sign up, sign in, sign out (here, elsewhere,
                                everywhere), reset and change password
  account.ts                    load the account; profile; profile picture
  saved.ts                      wishlist; saved configurations
  requests.ts                   enquiries; test-drive requests
  dashboard.ts                  cancel a request; rename a configuration;
                                notifications; account-deletion requests
  admin.ts                      every administrator action; each checks the role first
src/lib/admin/                  the administrator's reads and helpers
  access.ts                     "is this an administrator?", on the server
  data.ts                       reads for each page (counts, lists, details)
  vehicle-form.ts               the listing form <-> the database's columns
  series.ts, format.ts          chart buckets; dates, prices and numbers
  dev-sample.ts                 sample data for the development preview only
src/lib/validation/admin.ts     the administrator's rules and address-bar parsers
src/lib/catalogue/              what the public pages read: the cached database reader
                                (index.ts), the row-to-listing mapper (map.ts), site ids
src/lib/supabase/public.ts      the signed-out, cookie-less client the catalogue uses
src/lib/account/                account sync in the browser; catalogue lookup
  dashboard.ts                  reads the signed-in customer's own data
  password.ts                   checks the current password, on the server
  dev-sample.ts                 sample data for the development preview only
src/stores/account.ts           who is signed in, for drawing the page
src/app/(auth)/                 /login /signup /forgot-password /reset-password
src/app/auth/confirm/route.ts   where email links land
src/app/account/                the customer dashboard: layout and nine pages
src/app/admin/                  the Admin Command Center: layout and its pages
src/app/dev/account/[view]/     the dashboard with sample data (development only)
src/app/dev/admin/[...view]/    the Command Center with sample data (development only)
src/components/admin/           its frame, tables, forms, charts; views/ holds each page
src/components/account/dashboard/   the dashboard's frame, navigation and views
src/components/auth, forms, account
supabase/
  migrations/                   tables, security, storage, customer dashboard,
                                administrator pages
  seed.sql                      the vehicle import (written by a script)
  setup.sql                     all of the above in one file
  tests/security_checks.sql     the security checks
  tests/local-supabase-stand-in.sql   for local tests only
scripts/db/                     builds seed.sql and setup.sql; runs db:test
scripts/db/probe-live.mjs       db:probe: tests the real project from outside
scripts/checks/validation.mjs   check:forms
```
