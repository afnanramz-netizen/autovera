/*
  Turns the site's own vehicle data into a file the database can import.

      npm run db:seed:build

  It reads src/lib/data/vehicles.ts (which already includes the 3D model
  records from vehicle-models.ts) and the Configurator's option lists, and
  writes supabase/seed.sql.

  Nothing is invented and nothing is changed on the way: every figure, name,
  3D model address, readiness flag and licence credit in the import file is
  copied from the code. The code stays the source of truth. Run this again,
  and import the new file, whenever the vehicle data in the code changes.

  The import file is safe to run more than once: it updates the rows it made
  before instead of adding them again.
*/
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./ts-alias.mjs";

const { vehicles, getConfiguratorModel } =
  await import("../../src/lib/data/vehicles.ts");
const { buildCatalogue } =
  await import("../../src/lib/configurator/options.ts");

/* ---------- Writing values as SQL ---------- */

const text = (value) =>
  value === null || value === undefined
    ? "null"
    : `'${String(value).replace(/'/g, "''")}'`;
const json = (value) =>
  value === null || value === undefined
    ? "null"
    : `${text(JSON.stringify(value))}::jsonb`;
const number = (value) =>
  value === null || value === undefined ? "null" : String(Number(value));
const bool = (value) => (value ? "true" : "false");
const rows = (list) => list.map((row) => `  (${row.join(", ")})`).join(",\n");

/* ---------- Checks before anything is written ---------- */

const problems = [];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const seenSlugs = new Set();
const seenIds = new Set();

for (const vehicle of vehicles) {
  if (!SLUG.test(vehicle.slug)) problems.push(`${vehicle.slug}: bad slug`);
  if (seenSlugs.has(vehicle.slug)) problems.push(`${vehicle.slug}: slug twice`);
  if (seenIds.has(vehicle.id)) problems.push(`${vehicle.id}: id twice`);
  seenSlugs.add(vehicle.slug);
  seenIds.add(vehicle.id);
  if (!SLUG.test(vehicle.brandSlug)) {
    problems.push(`${vehicle.slug}: bad brand slug "${vehicle.brandSlug}"`);
  }
  if (vehicle.images.length === 0) problems.push(`${vehicle.slug}: no images`);
}

/* ---------- Brands ---------- */

const brands = new Map();
for (const vehicle of vehicles) {
  const known = brands.get(vehicle.brandSlug);
  if (known && known !== vehicle.brand) {
    problems.push(
      `brand slug "${vehicle.brandSlug}" is used for both "${known}" and "${vehicle.brand}"`,
    );
  }
  brands.set(vehicle.brandSlug, vehicle.brand);
}

/* ---------- Vehicles ---------- */

const vehicleRows = vehicles.map((vehicle) => [
  text(vehicle.brandSlug),
  text(vehicle.model),
  text(vehicle.slug),
  text(vehicle.id),
  number(vehicle.year),
  number(vehicle.price),
  text(vehicle.description),
  // Everything the listing knows that has no column of its own.
  json({
    tagline: vehicle.tagline,
    engine: vehicle.engine,
    engineShort: vehicle.engineShort,
    drivetrain: vehicle.drivetrain,
    transmissionDetail: vehicle.transmissionDetail,
    mileageKm: vehicle.mileageKm,
    exteriorColor: vehicle.exteriorColor,
    highlights: vehicle.highlights,
    features: vehicle.features,
  }),
  text(vehicle.category),
  text(vehicle.fuelType),
  text(vehicle.transmission),
  text(vehicle.bodyType),
  number(vehicle.powerHp),
  number(vehicle.torqueNm),
  number(vehicle.topSpeedKmh),
  number(vehicle.zeroToHundred),
  text(vehicle.model3d?.path),
  // The whole 3D record: what the model really shows, its readiness flags,
  // what can be customised, and the credit its licence requires.
  json(vehicle.model3d),
  text(vehicle.availability),
  bool(vehicle.featured),
  bool(vehicle.specsVerified),
]);

/* ---------- Pictures ---------- */

const imageRows = [];
const imageCounts = [];
for (const vehicle of vehicles) {
  vehicle.images.forEach((image, index) => {
    imageRows.push([
      text(vehicle.slug),
      text(image.src),
      text(image.alt),
      number(index),
    ]);
  });
  imageCounts.push([text(vehicle.slug), number(vehicle.images.length)]);
}

/* ---------- Configurator options ---------- */

const optionRows = [];
const VALUE = /^[a-z0-9][a-z0-9_-]{0,79}$/;
const CATEGORY = /^[a-z][a-z0-9_-]{0,39}$/;
const configurable = [];

for (const vehicle of vehicles) {
  const model = getConfiguratorModel(vehicle);
  if (!model) continue;
  configurable.push(vehicle.slug);

  for (const category of buildCatalogue(model).categories) {
    for (const option of category.options) {
      if (!CATEGORY.test(option.id)) {
        problems.push(`${vehicle.slug}: bad option id "${option.id}"`);
      }
      for (const choice of option.choices) {
        if (!VALUE.test(choice.id)) {
          problems.push(
            `${vehicle.slug}: bad choice id "${choice.id}" in "${option.id}"`,
          );
        }
        optionRows.push([
          text(vehicle.slug),
          text(option.id),
          text(choice.label),
          text(choice.id),
          // The site has no option prices: the Configurator shows none.
          "0",
          "null",
          "true",
          json({
            step: category.id,
            stepLabel: category.label,
            optionLabel: option.label,
            kind: option.kind,
            swatch: choice.swatch,
            original: choice.original,
            ...(choice.description ? { description: choice.description } : {}),
          }),
        ]);
      }
    }
  }
}

if (problems.length > 0) {
  console.error("The vehicle data cannot be imported as it is:");
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

/* ---------- The file ---------- */

const brandRows = [...brands].map(([slug, name]) => [text(name), text(slug)]);

const sql = `-- AUTOVÉRA · vehicle import
--
-- WRITTEN BY A SCRIPT: do not edit by hand. To change it, change the vehicle
-- data in the code and run \`npm run db:seed:build\`.
--
-- Copies the site's ${vehicles.length} demonstration listings into the database:
-- ${brandRows.length} brands, ${vehicleRows.length} vehicles, ${imageRows.length} pictures, and ${optionRows.length} Configurator
-- choices for the ${configurable.length} cars that have a tested 3D model.
--
-- Every listing is a DEMONSTRATION: prices and mileage are illustrative and
-- the specifications have not been checked against the manufacturers' data
-- (specs_verified is false on every row).
--
-- Run the three migrations first. Safe to run more than once: rows are
-- matched by their slug and updated, never added twice.

begin;

-- Brands ---------------------------------------------------------------------
insert into public.brands (name, slug)
values
${rows(brandRows)}
on conflict (slug) do update
set name = excluded.name;

-- Vehicles -------------------------------------------------------------------
insert into public.vehicles (
  brand_id, name, slug, legacy_id, model_year, price, description,
  specifications, category, fuel_type, transmission, body_type, horsepower,
  torque, top_speed, acceleration, model_3d_url, model_3d,
  availability_status, featured, specs_verified
)
select
  b.id, v.name, v.slug, v.legacy_id, v.model_year::smallint, v.price::numeric,
  v.description, v.specifications::jsonb, v.category, v.fuel_type,
  v.transmission, v.body_type, v.horsepower::integer, v.torque::integer,
  v.top_speed::integer, v.acceleration::numeric, v.model_3d_url,
  v.model_3d::jsonb, v.availability_status, v.featured::boolean,
  v.specs_verified::boolean
from (
values
${rows(vehicleRows)}
) as v (
  brand_slug, name, slug, legacy_id, model_year, price, description,
  specifications, category, fuel_type, transmission, body_type, horsepower,
  torque, top_speed, acceleration, model_3d_url, model_3d,
  availability_status, featured, specs_verified
)
join public.brands b on b.slug = v.brand_slug
on conflict (slug) do update
set
  brand_id = excluded.brand_id,
  name = excluded.name,
  legacy_id = excluded.legacy_id,
  model_year = excluded.model_year,
  price = excluded.price,
  description = excluded.description,
  specifications = excluded.specifications,
  category = excluded.category,
  fuel_type = excluded.fuel_type,
  transmission = excluded.transmission,
  body_type = excluded.body_type,
  horsepower = excluded.horsepower,
  torque = excluded.torque,
  top_speed = excluded.top_speed,
  acceleration = excluded.acceleration,
  model_3d_url = excluded.model_3d_url,
  model_3d = excluded.model_3d,
  availability_status = excluded.availability_status,
  featured = excluded.featured,
  specs_verified = excluded.specs_verified;

-- Pictures -------------------------------------------------------------------
insert into public.vehicle_images (vehicle_id, image_url, alt_text, display_order)
select v.id, i.image_url, i.alt_text, i.display_order::integer
from (
values
${rows(imageRows)}
) as i (vehicle_slug, image_url, alt_text, display_order)
join public.vehicles v on v.slug = i.vehicle_slug
on conflict (vehicle_id, display_order) do update
set image_url = excluded.image_url, alt_text = excluded.alt_text;

-- A gallery that became shorter loses its extra pictures.
delete from public.vehicle_images vi
using public.vehicles v, (
values
${rows(imageCounts)}
) as c (vehicle_slug, total)
where vi.vehicle_id = v.id
  and v.slug = c.vehicle_slug
  and vi.display_order >= c.total::integer;

-- Configurator choices -------------------------------------------------------
insert into public.config_options (
  vehicle_id, category, option_name, option_value, price_adjustment,
  asset_url, is_available, metadata
)
select
  v.id, o.category, o.option_name, o.option_value,
  o.price_adjustment::numeric, o.asset_url, o.is_available::boolean,
  o.metadata::jsonb
from (
values
${rows(optionRows)}
) as o (
  vehicle_slug, category, option_name, option_value, price_adjustment,
  asset_url, is_available, metadata
)
join public.vehicles v on v.slug = o.vehicle_slug
on conflict (vehicle_id, category, option_value) do update
set
  option_name = excluded.option_name,
  price_adjustment = excluded.price_adjustment,
  asset_url = excluded.asset_url,
  is_available = excluded.is_available,
  metadata = excluded.metadata;

-- A choice the code no longer offers is switched off, not deleted: a saved
-- configuration may still name it.
update public.config_options co
set is_available = false
from public.vehicles v
where co.vehicle_id = v.id
  and v.legacy_id is not null
  and co.is_available
  and not exists (
    select 1
    from (
    values
${rows(optionRows.map((row) => [row[0], row[1], row[3]]))}
    ) as keep (vehicle_slug, category, option_value)
    where keep.vehicle_slug = v.slug
      and keep.category = co.category
      and keep.option_value = co.option_value
  );

commit;

-- What is in the database now.
select
  (select count(*) from public.brands) as brands,
  (select count(*) from public.vehicles) as vehicles,
  (select count(*) from public.vehicles where model_3d_url is not null) as vehicles_with_3d,
  (select count(*) from public.vehicle_images) as pictures,
  (select count(*) from public.config_options where is_available) as configurator_choices;
`;

writeFileSync(join(ROOT, "supabase/seed.sql"), sql);

/* A small summary beside it, so the tests can compare without guessing. */
writeFileSync(
  join(ROOT, "supabase/seed.summary.json"),
  `${JSON.stringify(
    {
      brands: brandRows.length,
      vehicles: vehicleRows.length,
      vehiclesWith3d: vehicles.filter((vehicle) => vehicle.model3d).length,
      pictures: imageRows.length,
      configuratorChoices: optionRows.length,
      configurable,
    },
    null,
    2,
  )}\n`,
);

console.log(
  `supabase/seed.sql written: ${brandRows.length} brands, ${vehicleRows.length} vehicles, ` +
    `${imageRows.length} pictures, ${optionRows.length} Configurator choices ` +
    `(${(Buffer.byteLength(sql) / 1024).toFixed(0)} KB).`,
);
