import "server-only";
import { databaseFailure, fail, MESSAGES } from "@/lib/actions/shared";
import type { createServerSupabase } from "@/lib/supabase/server";

/*
  The link between the site's vehicle data (in the code) and the same
  vehicles in the database.

  The pages are drawn from the code. The database holds a copy of every
  listing so that a wishlist, an enquiry or a booking has a real vehicle to
  point at. A listing is known by its slug ("porsche-911-gt3-rs") or by the
  id the code uses ("atv-001"); the database has its own id for it.
*/

type ServerSupabase = NonNullable<
  Awaited<ReturnType<typeof createServerSupabase>>
>;

/** Every vehicle's database id, findable by slug or by the code's id. */
export async function readCatalogue(supabase: ServerSupabase) {
  const { data, error } = await supabase
    .from("vehicles")
    .select("id, slug, legacy_id");
  if (error) return { failure: databaseFailure("read catalogue", error) };
  if (!data || data.length === 0) {
    return { failure: fail("not-set-up", MESSAGES.noCatalogue) };
  }

  const idBySlug = new Map<string, string>();
  const idByLegacyId = new Map<string, string>();
  const slugById = new Map<string, string>();
  const legacyIdById = new Map<string, string>();
  for (const row of data) {
    idBySlug.set(row.slug, row.id);
    slugById.set(row.id, row.slug);
    if (row.legacy_id) {
      idByLegacyId.set(row.legacy_id, row.id);
      legacyIdById.set(row.id, row.legacy_id);
    }
  }
  return { catalogue: { idBySlug, idByLegacyId, slugById, legacyIdById } };
}

/** One vehicle's database id, by slug or by the code's id. */
export async function findVehicleId(
  supabase: ServerSupabase,
  by: { slug: string } | { legacyId: string },
) {
  const query = supabase.from("vehicles").select("id");
  const { data, error } = await (
    "slug" in by
      ? query.eq("slug", by.slug)
      : query.eq("legacy_id", by.legacyId)
  ).maybeSingle();
  if (error) return { failure: databaseFailure("find vehicle", error) };
  if (!data) return { failure: fail("not-set-up", MESSAGES.noCatalogue) };
  return { id: data.id };
}
