# AUTOVÉRA: final quality audit (Phase 12)

Written on 12 December 2026, **before** any change was made in this phase.
The numbered findings (F1, F2 …) are what the fixes in this phase refer to.

The site was audited at commit `3bc2821` (the public site as published). Every
result below was measured on a production build (`npm run build` then
`npm start`) unless it says otherwise.

## 1. What passes already

| Check                                              | Result                                                                                                                       |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `npx tsc --noEmit`                                 | Clean                                                                                                                        |
| `npm run lint`                                     | Clean                                                                                                                        |
| `npx prettier --check .`                           | Clean                                                                                                                        |
| `npm run check:forms`                              | 190 of 190                                                                                                                   |
| `npm run db:test` (local PostgreSQL)               | All pass, including 257 security checks                                                                                      |
| `npm run models:check`                             | 4 models, 0 failures, 0 warnings                                                                                             |
| `npm run build`                                    | Passes. 204 pages generated                                                                                                  |
| Signed-out probe of the live database (`db:probe`) | Every answer as expected (checked after migration 5)                                                                         |
| Admin server actions                               | All 15 call `requireAdminUser()` first (read from the code)                                                                  |
| Secrets                                            | No secret key anywhere in client code; the site refuses to start a connection if it finds one (`src/lib/supabase/config.ts`) |
| Environment files                                  | `.env*` is git-ignored; `.env.example` is an empty template                                                                  |
| Public pages                                       | 18 of 18 answer as intended (200, or 404 for a page that does not exist)                                                     |
| Private pages for a signed-out visitor             | `/account` and `/admin` send the visitor to `/login`                                                                         |
| Page structure                                     | Every public page has exactly one `h1`, `lang="en"`, no missing image `alt`, no broken images, no duplicate ids              |
| 3D library on ordinary pages                       | Not loaded (checked: the 891 KB three.js file is not requested by `/about`)                                                  |
| 3D files                                           | 4 models, 1.1 to 1.9 MB each, 6.2 MB in total, Draco-compressed                                                              |
| Reduced motion, focus outline, colour contrast     | Reduced motion is honoured in three places; a focus outline exists; muted text on black measures about 6.9 : 1 (passes AA)   |
| Honest labelling of 3D stand-ins                   | The GT3 RS page says its 3D model is a Carrera 4S and why                                                                    |

## 2. Findings

Severity: **High** = visibly broken or exposes the site; **Medium** = clearly
below the standard asked for; **Low** = polish.

### Search and sharing

| #   | Severity | Finding                                                                                                                                                                                                     |
| --- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | High     | `/sitemap.xml` and `/robots.txt` answer 404. Search engines are not told which pages exist or which must be skipped                                                                                         |
| F2  | High     | No Open Graph or Twitter/X tags, no sharing image, no canonical address on any page. A shared link shows no picture and no description                                                                      |
| F3  | Medium   | No structured data (JSON-LD) anywhere                                                                                                                                                                       |
| F4  | Medium   | Home, About, Privacy and Terms all share one generic description                                                                                                                                            |
| F5  | Medium   | `/inventory` ships no vehicles in its first HTML (the grid waits for the browser because it reads the address). Search engines and visitors without JavaScript see only a skeleton                          |
| F6  | Low      | Personal or utility pages that should not be indexed carry no `noindex`: `/wishlist`, `/compare`, `/login`, `/signup`, `/forgot-password`. (`/reset-password`, `/account/*` and `/admin/*` already have it) |
| F7  | Low      | The "not found" page has the home page's title instead of "Page not found"                                                                                                                                  |

### Layout on phones, tablets and laptops

Measured by loading each page in a frame of the screen's width and comparing
the page's width with the screen's. Coverage: 375 px (phone) 33 pages, 768 px
(tablet) 32 pages, 1024 px (small laptop) the 9 admin and account pages that
are widest, 1280 px (laptop) 4 public pages. The sign-in and sign-up pages could
not be measured in this pass, because the browser used was signed in and they
send a signed-in visitor away; they are re-checked signed out in section 4 of
the delivery report.

| #   | Severity | Finding                                                                                                                                                                                                                                                                                                         |
| --- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F8  | High     | Home page scrolls sideways by 9 px on a 375 px phone. The brand list is a grid with no fixed column, so a long row stretches the whole page                                                                                                                                                                     |
| F9  | High     | `/admin/vehicles` scrolls sideways by 196 px at 768 px and 212 px at 1024 px; `/admin/bookings` by 173 and 189 px. Hidden screen-reader text in the table escapes the table's own scroll box and widens the page. The same latent fault exists in the three other admin tables (activity, customers, enquiries) |
| F10 | Medium   | `/admin/analytics` date-range switch is 437 px wide: the page scrolls sideways by 77 px on a phone                                                                                                                                                                                                              |
| F11 | Medium   | `/admin/enquiries` on a phone: a long unbroken word in a customer's message runs out of its card (19 px sideways). The same can happen anywhere customer-typed text is shown                                                                                                                                    |
| F12 | Medium   | About 170 labels use text between 8 px and 10 px (`text-[0.5rem]` to `text-[0.64rem]`). At 8 px they are not readable for many people                                                                                                                                                                           |
| F13 | Medium   | Touch targets under 24 px (WCAG 2.2 level AA, 2.5.8): the footer's links and social links (14 to 19 px high), breadcrumb links (13 to 16 px) and a few admin "all …" links (15 to 17 px)                                                                                                                        |

No other overflow was found in the pages measured: at 375 px three pages
overflow (home, admin enquiries, admin analytics), at 768 px two (admin
vehicles, admin bookings), at 1024 px the same two, at 1280 px none. (Pages were
checked while signed in as the administrator, so the account and admin pages
are real, not samples.)

### Accessibility and structure

| #   | Severity | Finding                                                                                                                                                    |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F14 | Medium   | Every `/admin/*` page has two `<main>` landmarks (the site's, wrapped around the admin shell's own) and two banners. Screen readers announce a nested main |
| F15 | Medium   | The public site has no "Skip to content" link (only the admin pages have one)                                                                              |
| F16 | Low      | The focus outline is a single 1 px line. It is visible but thin on photographs                                                                             |

Checked and fine: no unnamed buttons or links, no unlabelled form fields, no
duplicate ids, no skipped heading levels except one (`/wishlist`, `/account/wishlist`
and the configurator each jump one level; cosmetic).

### Security hardening

| #   | Severity | Finding                                                                                                                                                                                                                                   |
| --- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F17 | Medium   | The live site sends only the Strict-Transport-Security header. No `X-Content-Type-Options`, no clickjacking protection (`X-Frame-Options`), no `Referrer-Policy`, no `Permissions-Policy`. It also announces `X-Powered-By: Next.js`      |
| F18 | Low      | No Content-Security-Policy. Left out on purpose in this phase: Next.js pages, the 3D viewers (workers, WebAssembly) and Supabase need a carefully tested policy, and a wrong one would break the site. Listed under remaining limitations |

### Errors and monitoring

| #   | Severity | Finding                                                                                                                                                                    |
| --- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F19 | Medium   | No `global-error.tsx`. An error in the root layout itself would show the browser's bare error screen. (The route-level `error.tsx` and `not-found.tsx` exist and are fine) |

### Production configuration

| #   | Severity | Finding                                                                                                                                                                                                                                                                                                                      |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F20 | Low      | `package.json` has no `engines` (Node version) and no one-command checks script                                                                                                                                                                                                                                              |
| F21 | Low      | No single written list of the production environment variables, Vercel steps and a launch checklist (pieces are spread through `docs/backend/README.md`)                                                                                                                                                                     |
| F22 | Info     | A client-side Supabase library (about 68 KB gzip) loads on every page, even for signed-out visitors, because the account indicator reads the session in the browser. First-load JavaScript is about 390 KB gzip on the lightest pages. Left alone: changing it touches sign-in behaviour. Listed under remaining limitations |
| F23 | High     | The **Privacy Policy, Terms and Conditions and About pages are "coming soon" placeholders**, while the site collects names, emails and phone numbers. They are honestly labelled, so nothing is pretended, but a public launch needs them. They are legal text: the owner decides the wording                                |

## 3. What this audit could **not** test, and why

These need something only the site's owner can approve or do. They are **not**
reported as passed.

- **Registration, email confirmation, login and logout as a customer.** Making a
  new account on the live project, and receiving the confirmation email, is
  yours to approve and do. What was tested instead: the form rules (190 checks),
  the database's account triggers and rules (257 checks), and the signed-out
  probe of the live project.
- **Submitting an enquiry and a test-drive request, saving to a wishlist while
  signed in, and the admin add / edit / delete / photograph-upload actions on
  the live project.** Each writes to your real database. Their database side is
  covered by the local database test (257 checks); clicking them through on the
  live project needs your go-ahead (see the delivery report).
- **A real phone, Safari and Firefox.** Layout was measured in Chromium at
  phone, tablet, laptop and desktop widths. Touch behaviour and other browsers
  were not tested.
- **Page speed scores (Lighthouse).** No Lighthouse run was done; speed here
  means file sizes and what each page downloads.

## 4. Status after this phase

Filled in when the fixes were finished and re-measured (see the delivery
report for the results of each re-check).

| #   | Result                                                                                                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | **Fixed.** `robots.txt` and `sitemap.xml` exist (`src/app/robots.ts`, `src/app/sitemap.ts`)                                                                                                                                                                                                                     |
| F2  | **Fixed.** Base address, Open Graph and Twitter/X tags, a generated sharing picture and canonical links on every public page                                                                                                                                                                                    |
| F3  | **Fixed.** Organization and WebSite on the home page; Car and BreadcrumbList on each car page (no price or offer, because the prices are demonstrations); a list of every car on `/inventory`                                                                                                                   |
| F4  | **Fixed.** Every public page now has its own description, including About, Privacy and Terms (see F23)                                                                                                                                                                                                          |
| F5  | **Partly.** The sitemap and the list inside the page tell search engines about every car. The grid itself is still drawn in the browser                                                                                                                                                                         |
| F6  | **Fixed.** `noindex` on the wishlist, comparison and the four sign-in pages                                                                                                                                                                                                                                     |
| F7  | **Fixed.** "Page not found" title                                                                                                                                                                                                                                                                               |
| F8  | **Fixed.** Brand list on the home page                                                                                                                                                                                                                                                                          |
| F9  | **Fixed.** All five admin tables                                                                                                                                                                                                                                                                                |
| F10 | **Fixed.** Analytics range switch scrolls inside itself on a phone                                                                                                                                                                                                                                              |
| F11 | **Fixed.** Customer-typed text wraps in the admin enquiry pages and the listing preview                                                                                                                                                                                                                         |
| F12 | **Fixed.** No label is smaller than 0.65rem (10.4 px) any more                                                                                                                                                                                                                                                  |
| F13 | **Fixed** for buttons and links that stand on their own (footer, breadcrumbs, admin links, "Clear" buttons, sign-in helper links). Links inside a sentence keep their natural height, which WCAG 2.2 allows                                                                                                     |
| F14 | **Fixed.** One main landmark on every page                                                                                                                                                                                                                                                                      |
| F15 | **Fixed.** "Skip to content" on the public site                                                                                                                                                                                                                                                                 |
| F16 | **Fixed.** Focus outline is 2 px                                                                                                                                                                                                                                                                                |
| F17 | **Fixed.** Four security headers added; `X-Powered-By` removed                                                                                                                                                                                                                                                  |
| F18 | **Open, on purpose.** No Content-Security-Policy                                                                                                                                                                                                                                                                |
| F19 | **Fixed.** `src/app/global-error.tsx`                                                                                                                                                                                                                                                                           |
| F20 | **Fixed.** `engines`, `typecheck`, `format:check` and `check:site` scripts                                                                                                                                                                                                                                      |
| F21 | **Fixed.** [docs/launch/README.md](../launch/README.md)                                                                                                                                                                                                                                                         |
| F22 | **Open, on purpose.** See the launch guide, section 6                                                                                                                                                                                                                                                           |
| F23 | **Drafted, awaiting the owner.** About, Privacy and Terms are written in plain language from what the site really does (drafted on 12 December 2026, on the branch `legal-pages-draft`). They say they are unreviewed until `legalReviewed` is set. Open: a lawyer's check, a real contact email, governing law |
