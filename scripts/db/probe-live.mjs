/*
  Knocks on the real Supabase project's door as a stranger.

      npm run db:probe

  Uses only what every visitor's browser already has: the project's address
  and its public key, read from .env.local. No account, no password, no
  secret key. It asks for things a signed-out visitor should get (the
  vehicle catalogue) and for things they must never get (customers' data,
  the right to write, uploads), and reports each answer.

  Every write it attempts is built to be harmless even if a rule were
  broken: the rows are empty or target nothing. The one exception is the two
  upload attempts, which send a one-pixel picture; if either were ever
  accepted the script says so loudly and names the file to remove.

  This complements supabase/tests/security_checks.sql, which tests the rules
  from inside the database as signed-in customers and an administrator.
*/
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

function readSettings() {
  const values = { ...process.env };
  const file = join(ROOT, ".env.local");
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (match && !(match[1] in process.env)) {
        values[match[1]] = match[2].replace(/^["']|["']$/g, "");
      }
    }
  }
  const url = (values.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const key =
    values.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    values.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  return { url, key };
}

const { url, key } = readSettings();
if (!url || !key) {
  console.error(
    "No Supabase address or public key found. Fill in .env.local first (see docs/backend/README.md, step 1).",
  );
  process.exit(1);
}
if (key.startsWith("sb_secret_")) {
  console.error(
    "That is a secret key. This script only ever uses the public one.",
  );
  process.exit(1);
}

const expected = JSON.parse(
  readFileSync(join(ROOT, "supabase/seed.summary.json"), "utf8"),
);

async function ask(method, path, { body, headers = {}, raw } = {}) {
  try {
    const response = await fetch(url + path, {
      method,
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        ...(body !== undefined && !raw
          ? { "Content-Type": "application/json" }
          : {}),
        ...headers,
      },
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    const text = method === "HEAD" ? "" : await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { status: response.status, text, json, headers: response.headers };
  } catch (error) {
    return {
      status: 0,
      text: String(error.message || error),
      json: null,
      headers: new Headers(),
    };
  }
}

let failures = 0;
function report(ok, label, detail) {
  if (!ok) failures += 1;
  console.log(
    `  ${ok ? "ok  " : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`,
  );
}

const brief = (answer) => {
  const message =
    answer.json?.message ||
    answer.json?.error ||
    answer.json?.msg ||
    answer.text;
  return `${answer.status} ${String(message).replace(/\s+/g, " ").slice(0, 90)}`;
};

/** Refused outright: the database or the service said no. */
const refused = (answer) =>
  answer.status === 401 ||
  answer.status === 403 ||
  answer.json?.code === "42501" ||
  String(answer.json?.statusCode) === "403";

/** Refused, or answered with nothing at all. Both keep the data private. */
const nothingGiven = (answer) =>
  refused(answer) ||
  (answer.status === 200 &&
    Array.isArray(answer.json) &&
    answer.json.length === 0);

/**
 * The table is not there at all. Only expected for the two tables that the
 * customer dashboard's database update adds, before that update is run.
 */
const absent = (answer) =>
  answer.status === 404 || answer.json?.code === "PGRST205";
const DASHBOARD_TABLES = ["notifications", "account_deletion_requests"];
let dashboardMissing = false;
/** The same, for what the administrator update (Phase 10) adds. */
const ADMIN_TABLES = ["admin_activity", "enquiry_notes", "admin_preferences"];
const ADMIN_FUNCTIONS = [
  ["admin_overview", {}],
  ["admin_trends", { p_since: null, p_bucket: "week" }],
  ["admin_rankings", { p_limit: 5 }],
  ["admin_customers", {}],
  [
    "admin_reorder_vehicle_images",
    { p_vehicle: "00000000-0000-4000-8000-000000000000", p_ids: [] },
  ],
];
let adminMissing = false;

console.log(`\nProbing ${new URL(url).host} as a signed-out visitor\n`);

// --- the public catalogue: should be readable --------------------------------
console.log("The public catalogue can be read");
const counts = [
  ["brands", expected.brands],
  ["vehicles", expected.vehicles],
  ["vehicle_images", expected.pictures],
  ["config_options", expected.configuratorChoices],
];
let reachable = true;
for (const [table, want] of counts) {
  const answer = await ask("HEAD", `/rest/v1/${table}?select=id`, {
    headers: { Prefer: "count=exact", Range: "0-0" },
  });
  const total = Number(
    (answer.headers.get("content-range") || "").split("/")[1],
  );
  if (answer.status === 0) reachable = false;
  report(
    total === want,
    `${table}: ${want} rows`,
    Number.isFinite(total) ? `found ${total}` : `status ${answer.status}`,
  );
}
if (!reachable) {
  console.log("\nThe project could not be reached. Nothing else was tried.\n");
  process.exit(1);
}
{
  const answer = await ask(
    "GET",
    "/rest/v1/vehicles?select=slug,specs_verified,model_3d_url&model_3d_url=not.is.null",
  );
  const rows = Array.isArray(answer.json) ? answer.json : [];
  report(
    rows.length === expected.vehiclesWith3d &&
      rows.every((row) => row.model_3d_url.startsWith("/models/cars/")),
    `${expected.vehiclesWith3d} vehicles carry a 3D model, at the site's own addresses`,
    `found ${rows.length}`,
  );
}

// --- customers' data: must not be readable -----------------------------------
console.log("\nCustomers' data cannot be read");
for (const table of [
  "profiles",
  "wishlists",
  "saved_configurations",
  "enquiries",
  "test_drive_bookings",
]) {
  const answer = await ask("GET", `/rest/v1/${table}?select=*&limit=1`);
  report(nothingGiven(answer), `${table}`, brief(answer));
}
for (const table of DASHBOARD_TABLES) {
  const answer = await ask("GET", `/rest/v1/${table}?select=*&limit=1`);
  if (absent(answer)) {
    dashboardMissing = true;
    console.log(`  --    ${table}  (not created yet)`);
    continue;
  }
  report(nothingGiven(answer), `${table}`, brief(answer));
}
for (const table of ADMIN_TABLES) {
  const answer = await ask("GET", `/rest/v1/${table}?select=*&limit=1`);
  if (absent(answer)) {
    adminMissing = true;
    console.log(`  --    ${table}  (not created yet)`);
    continue;
  }
  report(nothingGiven(answer), `${table}`, brief(answer));
}

// --- writing: must be refused -------------------------------------------------
console.log("\nNothing can be written");
for (const table of [
  "brands",
  "vehicles",
  "vehicle_images",
  "config_options",
  "profiles",
  "wishlists",
  "saved_configurations",
  "enquiries",
  "test_drive_bookings",
]) {
  // An empty row: even if the right to write existed, it could not be stored.
  const answer = await ask("POST", `/rest/v1/${table}`, { body: {} });
  report(refused(answer), `${table}: add a row`, brief(answer));
}
for (const table of DASHBOARD_TABLES) {
  const answer = await ask("POST", `/rest/v1/${table}`, { body: {} });
  if (absent(answer)) continue;
  report(refused(answer), `${table}: add a row`, brief(answer));
}
for (const table of ADMIN_TABLES) {
  const answer = await ask("POST", `/rest/v1/${table}`, { body: {} });
  if (absent(answer)) continue;
  report(refused(answer), `${table}: add a row`, brief(answer));
}
{
  // The activity log is written by the database alone: nobody can edit or erase it.
  for (const method of ["PATCH", "DELETE"]) {
    const answer = await ask(
      method,
      "/rest/v1/admin_activity?id=eq.00000000-0000-4000-8000-000000000000",
      method === "PATCH" ? { body: { description: "x" } } : {},
    );
    if (absent(answer)) continue;
    report(
      refused(answer),
      `admin_activity: ${method === "PATCH" ? "change" : "delete"} a row`,
      brief(answer),
    );
  }
}
{
  // These name a row that does not exist, so nothing could change either way.
  let answer = await ask(
    "PATCH",
    "/rest/v1/vehicles?slug=eq.__no_such_vehicle__",
    {
      body: { description: "x" },
    },
  );
  report(refused(answer), "vehicles: change a row", brief(answer));
  answer = await ask("DELETE", "/rest/v1/vehicles?slug=eq.__no_such_vehicle__");
  report(refused(answer), "vehicles: delete a row", brief(answer));
  answer = await ask("POST", "/rest/v1/profiles", { body: { role: "admin" } });
  report(refused(answer), "profiles: create an administrator", brief(answer));
  answer = await ask("PATCH", "/rest/v1/profiles?email=eq.__nobody__", {
    body: { role: "admin" },
  });
  report(refused(answer), "profiles: change a role", brief(answer));
}

// --- helper functions: must not be callable -----------------------------------
console.log("\nThe database's helper functions cannot be called");
for (const name of [
  "is_admin",
  "handle_new_user",
  "handle_user_email_change",
]) {
  const answer = await ask("POST", `/rest/v1/rpc/${name}`, { body: {} });
  report(answer.status === 404 || refused(answer), name, brief(answer));
}

console.log("\nThe administrator's reports cannot be called by a visitor");
for (const [name, body] of ADMIN_FUNCTIONS) {
  const answer = await ask("POST", `/rest/v1/rpc/${name}`, { body });
  if (answer.status === 404 || answer.json?.code === "PGRST202") {
    adminMissing = true;
    console.log(`  --    ${name}  (not created yet)`);
    continue;
  }
  report(refused(answer), name, brief(answer));
}

// --- storage ------------------------------------------------------------------
console.log("\nStored files");
{
  let answer = await ask("POST", "/storage/v1/object/list/avatars", {
    body: { prefix: "", limit: 10 },
  });
  report(
    nothingGiven(answer),
    "profile pictures cannot be listed",
    brief(answer),
  );

  // The smallest valid PNG: one transparent pixel.
  const pixel = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  );
  const stamp = Date.now();
  const attempts = [
    [
      "avatars",
      `00000000-0000-4000-8000-000000000000/probe-${stamp}.png`,
      "a profile picture",
    ],
    ["vehicle-images", `probe-${stamp}.png`, "a vehicle picture"],
  ];
  for (const [bucket, path, what] of attempts) {
    answer = await ask("POST", `/storage/v1/object/${bucket}/${path}`, {
      body: pixel,
      raw: true,
      headers: { "Content-Type": "image/png" },
    });
    const stored = answer.status >= 200 && answer.status < 300;
    report(
      !stored && refused(answer),
      `${what} cannot be uploaded`,
      brief(answer),
    );
    if (stored) {
      console.log(
        `        A file WAS stored: bucket "${bucket}", "${path}". Remove it in the dashboard (Storage) and check the storage rules.`,
      );
    }
  }
}

// --- sign-up settings ----------------------------------------------------------
console.log("\nAccounts");
{
  const answer = await ask("GET", "/auth/v1/settings");
  const settings = answer.json || {};
  report(
    answer.status === 200,
    "the sign-in service answers",
    `status ${answer.status}`,
  );
  report(
    settings.mailer_autoconfirm === false,
    "a new account must confirm its email before signing in",
    `autoconfirm: ${settings.mailer_autoconfirm}`,
  );
}

if (dashboardMissing) {
  console.log(
    "\nThe customer dashboard's tables are not in this project yet: run supabase/migrations/20261213100000_customer_dashboard.sql (docs/backend/README.md, step 2).",
  );
}

if (adminMissing) {
  console.log(
    "\nThe administrator update is not in this project yet: run supabase/migrations/20261214100000_admin_command_center.sql (docs/backend/README.md, step 2).",
  );
}

console.log(
  failures === 0
    ? "\nEvery probe got the answer it should. (This tests a signed-out visitor only.)\n"
    : `\n${failures} probe(s) did not get the expected answer. See FAIL above.\n`,
);
process.exit(failures === 0 ? 0 : 1);
