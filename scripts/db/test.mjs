/*
  Tests the database files on this computer, without touching any real
  project.

      npm run db:test

  It starts an empty PostgreSQL database in memory (PGlite: real PostgreSQL,
  running inside Node), gives it a stand-in for the parts of Supabase the
  migrations rely on, and then:

    1. runs the migrations, twice, to prove they can be run again;
    2. runs the vehicle import, twice, and compares what arrived with the
       vehicle data in the code;
    3. runs the security checks: every rule, tried as a signed-out visitor,
       as two different customers and as an administrator.

  What this proves: the SQL is valid, and the security rules behave as
  intended on a real PostgreSQL engine.
  What it cannot prove: anything about a live Supabase project. For that,
  run supabase/tests/security_checks.sql on the project itself.
*/
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { ROOT } from "./ts-alias.mjs";

const { vehicles } = await import("../../src/lib/data/vehicles.ts");

const read = (path) => readFileSync(join(ROOT, path), "utf8");
const migrations = readdirSync(join(ROOT, "supabase/migrations"))
  .filter((name) => name.endsWith(".sql"))
  .sort();

let failures = 0;
const pass = (label) => console.log(`  ok    ${label}`);
const fail = (label, detail = "") => {
  failures += 1;
  console.log(`  FAIL  ${label}${detail ? `\n          ${detail}` : ""}`);
};
const expect = (ok, label, detail) => (ok ? pass(label) : fail(label, detail));

const db = new PGlite();

async function run(label, sql) {
  try {
    const results = await db.exec(sql);
    pass(label);
    return results;
  } catch (error) {
    fail(label, error.message);
    return null;
  }
}

/* ---------- 1. Migrations ---------- */

console.log("\nMigrations");
await run(
  "stand-in for Supabase's own parts (local tests only)",
  read("supabase/tests/local-supabase-stand-in.sql"),
);
for (const name of migrations) {
  await run(name, read(`supabase/migrations/${name}`));
}
for (const name of migrations) {
  await run(`${name} (run a second time)`, read(`supabase/migrations/${name}`));
}

/* ---------- 2. Vehicle import ---------- */

console.log("\nVehicle import");
const summary = JSON.parse(read("supabase/seed.summary.json"));
const seed = read("supabase/seed.sql");
await run("seed.sql", seed);
const second = await run("seed.sql (run a second time)", seed);

const counts = second?.at(-1)?.rows?.[0];
if (counts) {
  expect(
    Number(counts.vehicles) === vehicles.length,
    `${vehicles.length} vehicles arrived, none twice`,
    `found ${counts.vehicles}`,
  );
  expect(
    Number(counts.brands) === summary.brands,
    `${summary.brands} brands`,
    `found ${counts.brands}`,
  );
  expect(
    Number(counts.pictures) === summary.pictures,
    `${summary.pictures} pictures`,
    `found ${counts.pictures}`,
  );
  expect(
    Number(counts.configurator_choices) === summary.configuratorChoices,
    `${summary.configuratorChoices} Configurator choices`,
    `found ${counts.configurator_choices}`,
  );
  expect(
    Number(counts.vehicles_with_3d) === summary.vehiclesWith3d,
    `${summary.vehiclesWith3d} vehicles with a 3D model`,
    `found ${counts.vehicles_with_3d}`,
  );
} else {
  fail("the import reported what it stored");
}

// Every listing, field by field, against the code.
const stored = await db.query(`
  select v.*, b.slug as brand_slug, b.name as brand_name,
    (select count(*) from public.vehicle_images i where i.vehicle_id = v.id) as pictures,
    (select i.image_url from public.vehicle_images i
      where i.vehicle_id = v.id and i.display_order = 0) as cover
  from public.vehicles v join public.brands b on b.id = v.brand_id
`);
const bySlug = new Map(stored.rows.map((row) => [row.slug, row]));
const differences = [];
for (const vehicle of vehicles) {
  const row = bySlug.get(vehicle.slug);
  if (!row) {
    differences.push(`${vehicle.slug}: missing`);
    continue;
  }
  const same = (label, a, b) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      differences.push(
        `${vehicle.slug}: ${label} is ${JSON.stringify(a)}, code says ${JSON.stringify(b)}`,
      );
    }
  };
  same("legacy id", row.legacy_id, vehicle.id);
  same("brand", row.brand_name, vehicle.brand);
  same("brand slug", row.brand_slug, vehicle.brandSlug);
  same("name", row.name, vehicle.model);
  same("year", row.model_year, vehicle.year);
  same("price", Number(row.price), vehicle.price);
  same("description", row.description, vehicle.description);
  same("category", row.category, vehicle.category);
  same("fuel", row.fuel_type, vehicle.fuelType);
  same("transmission", row.transmission, vehicle.transmission);
  same("body", row.body_type, vehicle.bodyType);
  same("horsepower", row.horsepower, vehicle.powerHp);
  same("torque", row.torque, vehicle.torqueNm ?? null);
  same("top speed", row.top_speed, vehicle.topSpeedKmh);
  same("0-100", Number(row.acceleration), vehicle.zeroToHundred);
  same("availability", row.availability_status, vehicle.availability);
  same("featured", row.featured, vehicle.featured);
  same("specs verified", row.specs_verified, vehicle.specsVerified);
  same("3D file", row.model_3d_url, vehicle.model3d?.path ?? null);
  same("pictures", Number(row.pictures), vehicle.images.length);
  same("cover picture", row.cover, vehicle.images[0].src);
  same("engine", row.specifications.engine, vehicle.engine);
  same("features", row.specifications.features, vehicle.features);
  if (vehicle.model3d) {
    // jsonb does not keep the order of keys, so compare piece by piece.
    for (const key of Object.keys(vehicle.model3d)) {
      const sort = (value) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.fromEntries(
              Object.keys(value)
                .sort()
                .map((name) => [name, sort(value[name])]),
            )
          : Array.isArray(value)
            ? value.map(sort)
            : value;
      same(
        `3D record "${key}"`,
        sort(row.model_3d[key]),
        sort(vehicle.model3d[key]),
      );
    }
  }
}
expect(
  differences.length === 0,
  "every stored listing matches the code, field by field (including each 3D record, its readiness flags and its credit)",
  differences.slice(0, 8).join("\n          "),
);

/* ---------- 2b. What the public pages read ---------- */

console.log("\nWhat the public pages read");
{
  // The public pages draw their cars from the database through one mapper
  // (src/lib/catalogue/map.ts). Here it is fed the rows of the import above,
  // in the shape Supabase hands them over, in a scrambled order, and what
  // comes out must be exactly the code's own list: the same 44 listings, in
  // the same order, every field, every picture and every 3D record.
  const { rowsToCatalogue } = await import("../../src/lib/catalogue/map.ts");
  const { deepStrictEqual } = await import("node:assert");

  const joined = await db.query(`
    select v.id, v.slug, v.name, v.legacy_id, v.model_year, v.price,
      v.description, v.specifications, v.category, v.fuel_type,
      v.transmission, v.body_type, v.horsepower, v.torque, v.top_speed,
      v.acceleration, v.availability_status, v.featured, v.specs_verified,
      v.created_at,
      (select json_build_object('name', b.name, 'slug', b.slug)
        from public.brands b where b.id = v.brand_id) as brands,
      coalesce((select json_agg(json_build_object(
          'image_url', i.image_url, 'alt_text', i.alt_text,
          'display_order', i.display_order) order by random())
        from public.vehicle_images i where i.vehicle_id = v.id), '[]'::json)
        as vehicle_images
    from public.vehicles v
    order by random()
  `);
  const rows = joined.rows.map((row) => ({
    ...row,
    created_at: new Date(row.created_at).toISOString(),
  }));

  const mapped = rowsToCatalogue(rows, vehicles);
  expect(
    mapped.skipped.length === 0,
    "no imported listing is left out",
    mapped.skipped
      .slice(0, 5)
      .map((item) => `${item.slug}: ${item.reason}`)
      .join("\n          "),
  );
  expect(
    mapped.vehicles.length === vehicles.length,
    `${vehicles.length} listings come out`,
    `got ${mapped.vehicles.length}`,
  );
  expect(
    mapped.vehicles.map((vehicle) => vehicle.slug).join() ===
      vehicles.map((vehicle) => vehicle.slug).join(),
    "in the order the code lists them",
  );

  const wrong = [];
  for (const [index, vehicle] of vehicles.entries()) {
    try {
      deepStrictEqual(mapped.vehicles[index], vehicle);
    } catch (error) {
      const lines = String(error.message).split("\n");
      wrong.push(`${vehicle.slug}: ${lines.slice(0, 6).join(" ")}`);
    }
  }
  expect(
    wrong.length === 0,
    "every one is the code's own listing, field for field (the database round trip loses nothing the pages draw)",
    wrong.slice(0, 3).join("\n          "),
  );
}

/* ---------- 3. Security checks ---------- */

console.log("\nSecurity checks");
let checks = null;
try {
  const results = await db.exec(read("supabase/tests/security_checks.sql"));
  checks = results.at(-1)?.rows ?? null;
} catch (error) {
  fail("the security checks ran", error.message);
}

if (checks) {
  let area = "";
  for (const row of checks) {
    if (row.area !== area) {
      area = row.area;
      console.log(`  ${area}`);
    }
    if (row.passed) console.log(`    ok    ${row.check}`);
    else {
      failures += 1;
      console.log(
        `    FAIL  ${row.check}\n            expected ${row.expected}, got ${row.got}`,
      );
    }
  }
  expect(
    checks.length >= 150,
    `${checks.length} checks ran`,
    "fewer than expected",
  );

  // The checks must clean up after themselves.
  const left = await db.query(`
    select
      (select count(*) from auth.users) as users,
      (select count(*) from public.profiles) as profiles,
      (select count(*) from public.wishlists) as wishlists,
      (select count(*) from public.enquiries) as enquiries,
      (select count(*) from public.test_drive_bookings) as bookings,
      (select count(*) from public.saved_configurations) as configurations,
      (select count(*) from public.notifications) as notifications,
      (select count(*) from public.account_deletion_requests) as deletion_requests,
      (select count(*) from storage.objects) as files,
      (select count(*) from public.brands) as brands
  `);
  const after = left.rows[0];
  expect(
    Number(after.users) === 0 &&
      Number(after.profiles) === 0 &&
      Number(after.wishlists) === 0 &&
      Number(after.enquiries) === 0 &&
      Number(after.bookings) === 0 &&
      Number(after.configurations) === 0 &&
      Number(after.notifications) === 0 &&
      Number(after.deletion_requests) === 0 &&
      Number(after.files) === 0 &&
      Number(after.brands) === summary.brands,
    "the checks left nothing behind",
    JSON.stringify(after),
  );
}

await db.close();

/* ---------- 4. The one-file setup ---------- */

console.log("\nOne-file setup (supabase/setup.sql)");
const fresh = new PGlite();
try {
  await fresh.exec(read("supabase/tests/local-supabase-stand-in.sql"));
  const bundle = read("supabase/setup.sql");
  const parts = [
    ...migrations.map((name) => `supabase/migrations/${name}`),
    "supabase/seed.sql",
  ];
  expect(
    parts.every((path) => bundle.includes(read(path).trimEnd())),
    "it holds the current migrations and vehicle import, unchanged",
    "it is out of date: run `npm run db:bundle`",
  );
  const results = await fresh.exec(bundle);
  const imported = results.at(-1)?.rows?.[0];
  expect(
    Number(imported?.vehicles) === vehicles.length,
    `on an empty database it creates everything and imports ${vehicles.length} vehicles`,
    `found ${imported?.vehicles}`,
  );
  const again = await fresh.exec(bundle);
  expect(
    Number(again.at(-1)?.rows?.[0]?.vehicles) === vehicles.length,
    "it can be run a second time",
  );
  const rechecked =
    (await fresh.exec(read("supabase/tests/security_checks.sql"))).at(-1)
      ?.rows ?? [];
  const broken = rechecked.filter((row) => !row.passed);
  expect(
    rechecked.length > 0 && broken.length === 0,
    `the security checks pass on it too (${rechecked.length - broken.length} of ${rechecked.length})`,
    broken.map((row) => row.check).join("; "),
  );
} catch (error) {
  fail("supabase/setup.sql ran", error.message);
}
await fresh.close();

console.log(
  failures === 0
    ? "\nAll database tests passed (on a local PostgreSQL, not on a live project).\n"
    : `\n${failures} database test(s) FAILED.\n`,
);
process.exit(failures === 0 ? 0 : 1);
