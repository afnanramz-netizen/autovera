# AUTOVÉRA: launch guide

For the person who publishes the site. Plain language, in the order you need it.
The audit this guide follows from is in [docs/qa/phase-12-audit.md](../qa/phase-12-audit.md).
How the database and accounts are set up is in [docs/backend/README.md](../backend/README.md).

**Where things stand (12 December 2026):** the site is already published at
`https://autovera-murex.vercel.app` on Vercel (team "Zebos", project "autovera"),
and **merging into the `main` branch on GitHub publishes it automatically**. The
live database has all five migrations applied.

## Contents

1. [Settings the site needs (environment variables)](#1-settings-the-site-needs-environment-variables)
2. [Supabase checklist](#2-supabase-checklist)
3. [Publishing on Vercel](#3-publishing-on-vercel)
4. [Checks to run before every release](#4-checks-to-run-before-every-release)
5. [Launch checklist](#5-launch-checklist)
6. [What is still not done](#6-what-is-still-not-done)

## 1. Settings the site needs (environment variables)

An environment variable is a setting kept outside the code, so the same code
can run on your computer and on the live site. **None of these is a secret.**
The website's code is sent to every visitor's browser, so nothing secret may ever
go in a variable that starts with `NEXT_PUBLIC_`.

| Name                                   | Needed?                  | What it is                                                                                                                                                        |
| -------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | **Yes**                  | Your Supabase project's address, like `https://abcdefgh.supabase.co`. Supabase dashboard, Project Settings, API                                                   |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Yes**                  | The project's _publishable_ key, which starts with `sb_publishable_`. It is meant to be public: the database's own rules decide what it may do                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`        | Only on an older project | The "anon" key, for a project that has no publishable key. Leave the line above empty if you use this                                                             |
| `NEXT_PUBLIC_SITE_URL`                 | Optional                 | The site's own address with no slash at the end, like `https://www.autovera.com`. Set it when the site gets its own domain. See below for what happens without it |
| `VERCEL_PROJECT_PRODUCTION_URL`        | **Do not set**           | Vercel fills this in by itself with the project's main address                                                                                                    |

**Never** put the _secret_ key (`sb_secret_...`, or the old `service_role` key)
anywhere in this project. The site does not need it, and refuses to connect if it
finds one.

How the address is chosen (the sitemap, canonical links and sharing cards use
it; see `src/lib/site.ts`): `NEXT_PUBLIC_SITE_URL` if set, otherwise Vercel's
own `VERCEL_PROJECT_PRODUCTION_URL`, otherwise the published address
`https://autovera-murex.vercel.app`.

**Current state on Vercel:** the two Supabase settings are set for _Production
only_. Preview builds (the test build Vercel makes for every pull request) have
neither, so a preview says "Accounts are not available on this copy of the
site". That is expected; previews are also behind Vercel's own sign-in.

On your computer: copy `.env.example` to `.env.local` and fill it in
(`.env.local` is ignored by Git, so it never reaches GitHub).

## 2. Supabase checklist

Do these in the Supabase dashboard of the project the live site uses. Tick them
off; the first five are already done (12 December 2026).

- [x] **Migrations 1 to 5 are applied** (the tables, the rules, the storage
      buckets, the admin tables and functions). Check with `npm run db:probe`,
      which asks the live project the questions a stranger could and checks the
      answers.
- [x] **Authentication, URL Configuration, Site URL** is
      `https://autovera-murex.vercel.app`.
- [x] **Redirect URLs** are `https://autovera-murex.vercel.app/**` and
      `http://localhost:3100/**` (step 5 of
      [docs/backend/README.md](../backend/README.md) has the exact list).
- [x] **Email confirmation is required** before a new account can sign in
      (checked by `db:probe`: "a new account must confirm its email").
- [x] **The three storage buckets and their rules** exist (profile pictures are
      private to their owner, vehicle pictures can only be changed by an
      administrator; checked by `db:probe`).
- [ ] **Run `supabase/tests/security_checks.sql` once on the live project** (SQL
      Editor). It exists and passes 257 checks on a local copy of the database;
      it has not been run against the live project since migration 5.
- [x] **Own email sending is on** (Authentication, Emails, SMTP Settings), done
      12 December 2026 through the owner's Gmail address (`smtp.gmail.com`, port
      465, an app password), and a test password-reset email reached the inbox.
      This is a stop-gap, not a launch-grade setup: Supabase itself warns that
      Gmail is meant for personal rather than transactional mail, so
      confirmation emails may land in spam; Gmail allows roughly 500 messages a
      day; Supabase limits the site to 30 sign-in emails an hour unless you
      change it under Authentication, Rate Limits; and customers see a personal
      address as the sender. If the app password is revoked or the Google
      account's password changes, sending stops: make a new app password and
      paste it in the same form. For a real launch, move to a transactional
      provider on your own domain, and update the Privacy Policy when you do
      (it says Gmail sends the sign-in emails).
- [ ] **Replace the default email templates** with the ones in
      [docs/backend/README.md](../backend/README.md), so the "confirm your
      email" and "reset your password" links work in any browser, not only the
      one that asked for the email. (They were still Supabase's defaults when
      last checked; look before assuming.)
- [ ] **Confirm what backups your plan gives you** (Project Settings, Backups).
      The free plan has no point-in-time restore.
- [ ] **If the site gets its own domain:** add it to Site URL and Redirect URLs
      first, then set `NEXT_PUBLIC_SITE_URL` on Vercel, then redeploy.
- [ ] **Change the administrator's password** (Admin, Settings, Change password).
      The first one was typed into a chat, so treat it as known.

## 3. Publishing on Vercel

### Releasing a change (what you do every time)

You do not "deploy" by hand. The site is connected to the GitHub repository
`afnanramz-netizen/autovera`:

1. Work on a branch, never on `main`. Push it to GitHub.
2. Open a pull request. Vercel builds a **preview** of it within minutes and
   shows the result as a check on the pull request.
3. Merge the pull request into `main`. **This is the release**: Vercel builds
   `main` and swaps the live site over when the build succeeds (about two
   minutes). If the build fails, the old version stays live.
4. Afterwards, run `npm run check:site -- https://autovera-murex.vercel.app`
   (see section 4).

To go back, open the project on vercel.com, Deployments, pick the earlier
deployment marked "Ready", and choose **Promote to Production**.

### Setting it up from nothing (a new Vercel project)

1. On vercel.com choose **Add New, Project**, and import the GitHub repository.
2. Leave these as they are: Framework Preset **Next.js**, Build Command
   `npm run build` (Vercel's default), Output Directory (default), Install
   Command (default). The project needs Node.js 20.9 or newer (set in
   `package.json`); leave Vercel on its default Node version.
3. Open **Environment Variables** and add the two required names from section 1
   for the **Production** environment. Type the name and the value yourself: do
   not paste the _secret_ key.
4. Choose **Deploy**.
5. Open **Settings, Domains** to add your own domain, if you have one. Then do
   the domain step at the end of section 2.
6. Back in Supabase, make sure the new address is in Site URL and Redirect URLs
   (section 2).

No `vercel.json` is needed. Next.js settings live in `next.config.ts` (image
sources, security headers, upload size).

## 4. Checks to run before every release

From the project folder, on your computer:

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm run format:check
```

```bash
npm run check:forms
```

```bash
npm run check:finder
npm run check:share
npm run check:compare
```

```bash
npm run db:test
```

```bash
npm run build
```

Then start the built site and test it from outside:

```bash
npm start -- -p 3200
```

and, in a second terminal:

```bash
npm run check:site
```

`check:site` reads a running copy of the site (pages, sharing tags, search
files, private pages, security headers) and prints "ok" or "FAIL" for each
check. After a release, point it at the published site:

```bash
npm run check:site -- https://autovera-murex.vercel.app
```

and ask the live database the stranger's questions:

```bash
npm run db:probe
```

## 5. Launch checklist

Tick these before telling people about the site.

**Content and legal (yours to decide)**

- [ ] **Read the Privacy Policy, the Terms and the About page, and have a
      lawyer check the first two.** They are written (see
      `src/app/(marketing)/privacy`, `terms` and `about`), in plain language, from
      what the site really does. They are still the author's own wording: they
      say so at the top until `legalReviewed` in `src/lib/legal.ts` is set to
      `true`. The site collects names, emails and phone numbers, so they matter.
- [ ] **Decide the open points** the pages leave out on purpose: which
      country's law governs the Terms, and what others may do with the site's
      own code and design. (The Privacy Policy now gives
      `afnanramz3579@gmail.com` for questions about personal data, set in
      `privacyEmail` in `src/lib/legal.ts`; you are then expected to answer
      what arrives there.)
- [ ] **Keep the Privacy Policy true.** Change it in the same piece of work as
      any change to what the site keeps (an analytics tool, a new form field, a
      new service), and move `legalUpdated` in `src/lib/legal.ts`.
- [ ] Keep the "demonstration" labels while listings, prices and specifications
      are demonstration data. Every price on the site is illustrative.
- [ ] Keep every 3D model's credit visible wherever the model is shown (several
      are CC BY or CC BY-SA: the credit is a licence condition). Photography is
      from Unsplash and is credited in the footer.

**Accounts and email**

- [x] Custom email sending set up (section 2: Gmail for now).
- [ ] You have signed up as an ordinary customer with a second email address,
      received the confirmation email, signed in, saved a car, sent an enquiry
      and requested a test drive, and seen each of them in the admin pages.
- [ ] You have signed in as the administrator and done the add, edit, photograph,
      mark-as-sold and delete steps from the hand-test table in
      [docs/backend/README.md](../backend/README.md).
- [ ] Administrator password changed.

**Technical**

- [ ] `supabase/tests/security_checks.sql` run on the live project (section 2).
- [ ] The section 4 checks all pass on the commit you are releasing.
- [ ] `npm run check:site` against the published address passes.
- [ ] If you have your own domain: it is added in Vercel and Supabase, and
      `NEXT_PUBLIC_SITE_URL` is set.
- [ ] Submit `/sitemap.xml` in Google Search Console and Bing Webmaster Tools
      (needs your own sign-in; not something that can be done from the code).
- [ ] Look at Vercel's **Logs** and Supabase's **Logs** after launch day.

## 6. What is still not done

Listed so nothing is assumed to be finished.

- **Privacy Policy and Terms have not been checked by a lawyer.** See section 5.
- **No Content-Security-Policy header.** The other security headers are in
  `next.config.ts`. A strict policy needs careful testing against the 3D
  viewers (they use workers and WebAssembly), the Supabase connection and
  Next.js's own scripts; a wrong policy would break the site, so none is sent.
- **The inventory grid is drawn in the browser.** Its first HTML holds a loading
  skeleton, not the 44 cards. Search engines are told about every car in two
  other ways (the sitemap, and a list inside the page), and every car page is
  complete HTML, but a visitor with JavaScript switched off sees no grid.
- **About 390 KB (compressed) of JavaScript loads on every page.** About 68 KB
  of it is the Supabase library, loaded even for signed-out visitors. Trimming it
  means changing how the page learns whether someone is signed in, which is
  sign-in code and was left alone.
- **No error-monitoring service.** Errors reach the browser's console and
  Vercel's logs only. Adding a service (such as Sentry) needs an account of your
  own and a new dependency.
- **Not tested on real devices or in Safari and Firefox.** Layout was measured
  in Chromium at phone, tablet, laptop and desktop widths.
- **No Lighthouse scores.**
