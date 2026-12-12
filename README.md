This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Backend: accounts and database

Customer accounts, the database and file storage run on Supabase. The
customer dashboard (everything under `/account`) and the administrator's
Admin Command Center (everything under `/admin`) are built on them, and the
public pages read their vehicles from the database (with the built-in list as
a fallback). How they fit together, and how to set them up step by step, is in
[docs/backend/README.md](docs/backend/README.md).

```bash
npm run db:test      # test the database files and security rules locally
npm run check:forms  # test every form's rules with good and bad input
npm run check:finder # test the Car Finder's rules against every possible set of answers
npm run check:share  # test share links, preview cards and the credit on photos
npm run check:compare # test the compare radar numbers and the shared 3D camera
npm run db:build     # rebuild supabase/seed.sql and setup.sql from the vehicle data
npm run db:probe     # test the real Supabase project from outside, as a signed-out visitor
```

## Quality checks and launching

Before a release, and after one, the checks below test the code and the running
site. [docs/launch/README.md](docs/launch/README.md) lists the settings the site
needs, the exact Vercel steps and the launch checklist;
[docs/qa/phase-12-audit.md](docs/qa/phase-12-audit.md) is the quality audit.

```bash
npm run typecheck    # TypeScript, no output files
npm run lint         # ESLint
npm run format:check # Prettier
npm run build        # production build
npm run check:site   # read a running copy of the site from outside (default http://localhost:3200)
```
