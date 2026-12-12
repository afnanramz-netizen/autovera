import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { vehicles as codeVehicles } from "@/lib/data/vehicles";
import { getSupabaseSettings } from "@/lib/supabase/config";
import { createPublicSupabase } from "@/lib/supabase/public";
import type { Vehicle } from "@/types";
import { CATALOGUE_COLUMNS, type CatalogueRow, rowsToCatalogue } from "./map";

/*
  THE VEHICLE CATALOGUE THE PUBLIC PAGES DRAW.

  The pages read the database, where the Admin Command Center writes. Two
  things keep that safe and quick:

  1. The answer is kept in Next.js's cache and shared between visitors, so a
     page does not ask the database each time. It is renewed at once when an
     administrator saves something (the "vehicles" tag, see
     src/lib/actions/admin.ts), and in any case every five minutes, which
     also picks up a change made in the SQL Editor or by re-running seed.sql.

  2. If the database cannot be reached, is not set up, or holds no vehicles,
     the pages draw the built-in list from the code (src/lib/data/vehicles.ts)
     instead of failing. That list is the same 44 listings the database was
     filled from. The fallback is asked again after one minute, so the site
     returns to the database soon after it answers again.

  The lifetimes are chosen on purpose (see the cacheLife notes in the Next.js
  docs): "stale" of at least five minutes lets the catalogue be part of a
  page's shared first screen (a shorter one would be left out of it), and an
  "expire" of at least five minutes keeps it prerendered rather than fetched
  at request time.

  Only a signed-out visitor's rights are used (see supabase/public.ts).
*/

/** The cache tag an administrator's save renews. */
export const CATALOGUE_TAG = "vehicles";

export type Catalogue = {
  vehicles: Vehicle[];
  /** Where the listings came from this time. */
  source: "database" | "code";
};

async function readCatalogue(): Promise<Catalogue> {
  "use cache";
  cacheTag(CATALOGUE_TAG);

  // A failure is answered, not thrown: a thrown error would reach the page.
  const builtIn = (why: string): Catalogue => {
    cacheLife({ stale: 300, revalidate: 60, expire: 600 });
    console.warn(
      `AUTOVÉRA: drawing the built-in vehicle list, not the database (${why}).`,
    );
    return { vehicles: codeVehicles, source: "code" };
  };

  const supabase = createPublicSupabase();
  if (!supabase) return builtIn("no Supabase project is set up");

  let rows: CatalogueRow[] | null;
  try {
    const { data, error } = await supabase
      .from("vehicles")
      .select(CATALOGUE_COLUMNS)
      .returns<CatalogueRow[]>();
    if (error) return builtIn(`the database said: ${error.message}`);
    rows = data;
  } catch (error) {
    return builtIn(
      error instanceof Error ? error.message : "the database did not answer",
    );
  }
  if (!rows || rows.length === 0) {
    return builtIn("the database holds no vehicles");
  }

  const { vehicles, skipped } = rowsToCatalogue(rows, codeVehicles, {
    storageOrigin: getSupabaseSettings()?.url,
  });
  if (vehicles.length === 0) {
    return builtIn("none of the database's listings could be drawn");
  }
  for (const item of skipped) {
    console.warn(
      `AUTOVÉRA: the listing "${item.slug}" is not shown on the public pages: ${item.reason}.`,
    );
  }

  cacheLife({ stale: 300, revalidate: 300, expire: 86400 });
  return { vehicles, source: "database" };
}

/** Every listing the public pages show, and where they came from. */
export async function getCatalogue(): Promise<Catalogue> {
  return readCatalogue();
}

export async function getVehicles() {
  return (await readCatalogue()).vehicles;
}

export async function findVehicle(slug: string) {
  return (await readCatalogue()).vehicles.find(
    (vehicle) => vehicle.slug === slug,
  );
}

export async function getFeaturedVehicles() {
  return (await readCatalogue()).vehicles.filter((vehicle) => vehicle.featured);
}
