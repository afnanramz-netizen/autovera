/*
  Joins the database files into one, for setting up a project by hand.

      npm run db:bundle

  Writes supabase/setup.sql: the three migrations followed by the vehicle
  import, in order. Pasting that one file into Supabase's SQL Editor and
  pressing Run sets up the whole database. It is the same SQL as the
  separate files, so running it again later is safe.
*/
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (path) => readFileSync(join(ROOT, path), "utf8").trimEnd();

const migrations = readdirSync(join(ROOT, "supabase/migrations"))
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => `supabase/migrations/${name}`);
const parts = [...migrations, "supabase/seed.sql"];

const rule = "-- " + "=".repeat(75);
const sql = `-- AUTOVÉRA · the whole database in one file
--
-- WRITTEN BY A SCRIPT: do not edit by hand. Change the files it is made
-- from and run \`npm run db:bundle\`.
--
-- How to use it: open your Supabase project, go to SQL Editor, paste this
-- whole file and press Run. It creates the tables, the security rules and
-- the storage buckets, then imports the vehicle catalogue. The last result
-- it shows is a count of what was imported.
--
-- Safe to run more than once.
--
-- Made from, in this order:
${parts.map((path) => `--   ${path}`).join("\n")}

${parts.map((path) => `${rule}\n-- ${path}\n${rule}\n\n${read(path)}`).join("\n\n")}
`;

writeFileSync(join(ROOT, "supabase/setup.sql"), sql);
console.log(
  `supabase/setup.sql written from ${parts.length} files (${(Buffer.byteLength(sql) / 1024).toFixed(0)} KB).`,
);
