import { siteIdOf } from "@/lib/catalogue/site-id";
import { categories } from "@/lib/data/demo";
import type { Json } from "@/lib/supabase/database.types";
import type {
  Availability,
  BodyType,
  CategorySlug,
  FuelType,
  TransmissionType,
  Vehicle,
} from "@/types";

/*
  Turning the database's rows into the listings the public pages draw.

  This file is plain data in, plain data out: no database, no Next.js, so the
  rules can be tested on their own (npm run db:test does exactly that, against
  the real import, and npm run check:forms against made-up rows).

  What the database holds, and what it does not
  ---------------------------------------------
  A listing's columns and its "specifications" record hold everything the
  public pages show, and its pictures are rows of their own. The one thing
  that never comes from the database is a listing's 3D model: its record
  (what the model really shows, whether it passed its tests, the credit its
  licence requires) is written by hand in the code and is taken from there,
  matched by the listing's web address. A listing added in the Admin Command
  Center therefore never has a 3D model, which is exactly what the admin
  pages promise.

  A row that cannot be drawn properly is left out, with the reason, rather
  than drawn wrongly.
*/

/** What is asked of the database: the columns of a listing, its brand, its pictures. */
export const CATALOGUE_COLUMNS =
  "id, slug, name, legacy_id, model_year, price, description, specifications, category, fuel_type, transmission, body_type, horsepower, torque, top_speed, acceleration, availability_status, featured, specs_verified, created_at, brands(name, slug), vehicle_images(image_url, alt_text, display_order)";

type BrandPart = { name: string; slug: string };

/** One listing as the database returns it. */
export type CatalogueRow = {
  id: string;
  slug: string;
  name: string;
  legacy_id: string | null;
  model_year: number;
  price: number | string;
  description: string;
  specifications: Json;
  category: string | null;
  fuel_type: string;
  transmission: string;
  body_type: string;
  horsepower: number | null;
  torque: number | null;
  top_speed: number | null;
  acceleration: number | string | null;
  availability_status: string;
  featured: boolean;
  specs_verified: boolean;
  created_at: string;
  /** One brand; some clients wrap it in a list of one. */
  brands: BrandPart | BrandPart[] | null;
  vehicle_images:
    { image_url: string; alt_text: string; display_order: number }[] | null;
};

export type MapOptions = {
  /**
   * The address of the Supabase project, e.g. "https://abc.supabase.co".
   * Pictures stored there are allowed; so are Unsplash's. Any other address
   * is not one the site's image settings accept, so it is left out instead of
   * breaking the page.
   */
  storageOrigin?: string | null;
};

export type Skipped = { slug: string; reason: string };

/* ---------- The values a listing may hold ---------- */

const CATEGORY_SLUGS = new Set<string>(categories.map((item) => item.slug));
const BODY_TYPES = new Set<string>([
  "Coupe",
  "Convertible",
  "Sedan",
  "SUV",
] satisfies BodyType[]);
const FUEL_TYPES = new Set<string>([
  "Petrol",
  "Mild Hybrid",
  "Hybrid",
  "Plug-in Hybrid",
  "Electric",
] satisfies FuelType[]);
const TRANSMISSIONS = new Set<string>([
  "Dual-Clutch",
  "Automatic",
  "Automated Manual",
] satisfies TransmissionType[]);
const AVAILABILITIES = new Set<string>([
  "Available",
  "Reserved",
  "Arriving Soon",
  "Sold",
] satisfies Availability[]);

/* ---------- Reading loosely typed data ---------- */

const text = (value: unknown) => (typeof value === "string" ? value : "");
const list = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
/** A finite number from a number or a numeric string (the database's `numeric`), else null. */
function number(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** True for an address the site's image settings accept. */
function imageAllowed(src: string, storageOrigin: string | null | undefined) {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.hostname === "images.unsplash.com") return true;
  // The same rule as images.remotePatterns in next.config.ts.
  if (!storageOrigin || !url.hostname.endsWith(".supabase.co")) return false;
  try {
    return (
      url.origin === new URL(storageOrigin).origin &&
      url.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

/* ---------- One row ---------- */

export function rowToVehicle(
  row: CatalogueRow,
  code: ReadonlyMap<string, Vehicle>,
  options: MapOptions = {},
): { vehicle: Vehicle } | { skipped: Skipped } {
  const skip = (reason: string) => ({ skipped: { slug: row.slug, reason } });

  const brand = Array.isArray(row.brands) ? row.brands[0] : row.brands;
  if (!brand?.name || !brand.slug) return skip("it has no brand");

  if (!row.category || !CATEGORY_SLUGS.has(row.category)) {
    return skip(`its category "${row.category ?? ""}" is not one the site has`);
  }
  if (!BODY_TYPES.has(row.body_type)) {
    return skip(`its body type "${row.body_type}" is not one the site has`);
  }
  if (!FUEL_TYPES.has(row.fuel_type)) {
    return skip(`its fuel type "${row.fuel_type}" is not one the site has`);
  }
  if (!TRANSMISSIONS.has(row.transmission)) {
    return skip(
      `its transmission "${row.transmission}" is not one the site has`,
    );
  }
  if (!AVAILABILITIES.has(row.availability_status)) {
    return skip(`its availability "${row.availability_status}" is unknown`);
  }
  const price = number(row.price);
  if (price === null || price < 0) return skip("it has no valid price");

  const images = [...(row.vehicle_images ?? [])]
    .sort((a, b) => a.display_order - b.display_order)
    .filter((image) => imageAllowed(image.image_url, options.storageOrigin))
    .map((image) => ({ src: image.image_url, alt: image.alt_text }));
  // A listing is shown once it has a photograph: every page draws the first
  // one as its cover.
  if (images.length === 0) return skip("it has no photograph yet");

  const specs = record(row.specifications);
  const highlights = record(specs.highlights);
  const torque = number(row.torque);

  const vehicle: Vehicle = {
    // Built-in listings keep the short id the code and browsers already use
    // ("atv-001"); a listing added in the admin pages is known by its
    // database id, which is just as stable.
    id: siteIdOf(row),
    slug: row.slug,
    brand: brand.name,
    brandSlug: brand.slug,
    model: row.name,
    year: row.model_year,
    price,
    category: row.category as CategorySlug,
    bodyType: row.body_type as BodyType,
    fuelType: row.fuel_type as FuelType,
    transmission: row.transmission as TransmissionType,
    transmissionDetail: text(specs.transmissionDetail),
    drivetrain: text(specs.drivetrain),
    engine: text(specs.engine),
    engineShort: text(specs.engineShort),
    powerHp: number(row.horsepower),
    ...(torque === null ? {} : { torqueNm: torque }),
    zeroToHundred: number(row.acceleration),
    topSpeedKmh: number(row.top_speed),
    mileageKm: number(specs.mileageKm),
    exteriorColor: text(specs.exteriorColor),
    tagline: text(specs.tagline),
    description: row.description,
    highlights: {
      design: list(highlights.design),
      performance: list(highlights.performance),
      interior: list(highlights.interior),
    },
    features: list(specs.features),
    images,
    featured: row.featured,
    availability: row.availability_status as Availability,
    // Never from the database: see the note at the top of this file.
    model3d: code.get(row.slug)?.model3d ?? null,
    specsVerified: row.specs_verified,
  };
  return { vehicle };
}

/* ---------- All rows ---------- */

/**
 * The whole collection, in the order the pages show it: listings added in the
 * admin pages first, newest first, then the built-in ones in the order the
 * code lists them.
 */
export function rowsToCatalogue(
  rows: readonly CatalogueRow[],
  codeVehicles: readonly Vehicle[],
  options: MapOptions = {},
) {
  const code = new Map(codeVehicles.map((vehicle) => [vehicle.slug, vehicle]));
  const position = new Map(
    codeVehicles.map((vehicle, index) => [vehicle.slug, index]),
  );

  const added: { vehicle: Vehicle; createdAt: string }[] = [];
  const builtIn: { vehicle: Vehicle; at: number }[] = [];
  const skipped: Skipped[] = [];

  for (const row of rows) {
    const mapped = rowToVehicle(row, code, options);
    if ("skipped" in mapped) {
      skipped.push(mapped.skipped);
    } else if (row.legacy_id === null) {
      added.push({ vehicle: mapped.vehicle, createdAt: row.created_at });
    } else {
      builtIn.push({
        vehicle: mapped.vehicle,
        at: position.get(row.slug) ?? Number.MAX_SAFE_INTEGER,
      });
    }
  }

  added.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  builtIn.sort((a, b) => a.at - b.at);

  return {
    vehicles: [...added, ...builtIn].map((item) => item.vehicle),
    skipped,
  };
}
