import "server-only";
import { databaseFailure, fail, MESSAGES } from "@/lib/actions/shared";
import { isDatabaseId, siteIdOf } from "@/lib/catalogue/site-id";
import type { createServerSupabase } from "@/lib/supabase/server";

/*
  The link between the vehicles the pages show and the same vehicles'
  database rows.

  The public pages are drawn from the database (src/lib/catalogue). A
  wishlist, a saved configuration, an enquiry or a booking points at the
  vehicle's row. A listing is known by its slug ("porsche-911-gt3-rs") or by
  the id the pages and the browser use, the "site id": the short id the
  built-in listings have always had ("atv-001"), or, for a listing added in
  the admin pages, its database id. The database's own id is the one the
  rows store.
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
  const idBySiteId = new Map<string, string>();
  const slugById = new Map<string, string>();
  const siteIdById = new Map<string, string>();
  for (const row of data) {
    idBySlug.set(row.slug, row.id);
    slugById.set(row.id, row.slug);
    idBySiteId.set(siteIdOf(row), row.id);
    siteIdById.set(row.id, siteIdOf(row));
  }
  return { catalogue: { idBySlug, idBySiteId, slugById, siteIdById } };
}

/** One vehicle's database id, by slug or by the id the pages use. */
export async function findVehicleId(
  supabase: ServerSupabase,
  by: { slug: string } | { siteId: string },
) {
  const query = supabase.from("vehicles").select("id");
  const { data, error } = await (
    "slug" in by
      ? query.eq("slug", by.slug)
      : // A built-in listing's site id is its short id; any other's is its
        // database id.
        isDatabaseId(by.siteId)
        ? query.eq("id", by.siteId)
        : query.eq("legacy_id", by.siteId)
  ).maybeSingle();
  if (error) return { failure: databaseFailure("find vehicle", error) };
  if (!data) return { failure: fail("not-set-up", MESSAGES.noCatalogue) };
  return { id: data.id };
}
