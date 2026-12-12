"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdminUser } from "@/lib/admin/access";
import { CATALOGUE_TAG } from "@/lib/catalogue";
import { formToColumns, mergeSpecifications } from "@/lib/admin/vehicle-form";
import type { ActionResult } from "@/lib/actions/result";
import { databaseFailure, fail, invalid, ok } from "@/lib/actions/shared";
import {
  addImageSchema,
  availabilitySchema,
  bookingStatusSchema,
  brandSchema,
  enquiryNoteSchema,
  enquiryReplySchema,
  enquiryStatusSchema,
  featuredSchema,
  idSchema,
  imageAltSchema,
  imageIdSchema,
  imageOrderSchema,
  preferencesSchema,
  slugify,
  updateVehicleSchema,
  VEHICLE_IMAGE_LIMIT,
  vehicleFormSchema,
} from "@/lib/validation/admin";

/*
  Everything an administrator can change from /admin.

  Each function does the same four things, in this order:

  1. requireAdminUser: the account's role is read from the database, on the
     server. A customer, or anyone signed out, is refused before anything is
     looked at.
  2. The input is checked with the rules in src/lib/validation/admin.ts.
  3. The change is made AS the administrator. The database's row level
     security checks the role a third time, and its triggers write the
     line in the activity log (migration 5), so a change cannot be made
     without being recorded.
  4. The admin pages are redrawn, so what they show matches what was saved.
  5. After a change to a listing, its brand or its pictures, the public
     pages' copy of the catalogue is renewed at once (updateTag), so the
     change is on the public pages by the time the administrator looks.

  The administrator's own id never comes from the form: it is the checked
  session's.
*/

const STORAGE_MARK = "/storage/v1/object/public/vehicle-images/";

function refresh() {
  revalidatePath("/admin", "layout");
}

/** After a change the public pages show too: renew their copy at once. */
function refreshCatalogue() {
  updateTag(CATALOGUE_TAG);
  refresh();
}

const NOT_FOUND = "That record could not be found. It may have been removed.";

/* ---------- Brands ---------- */

export async function createBrand(
  input: unknown,
): Promise<ActionResult<{ id: string; name: string; slug: string }>> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = brandSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const name = parsed.data.name;
  const { data, error } = await session.supabase
    .from("brands")
    .insert({ name, slug: slugify(name) })
    .select("id, name, slug")
    .single();
  if (error) {
    return databaseFailure("create brand", error, {
      "23505": "A brand with this name already exists.",
    });
  }
  refreshCatalogue();
  return ok(data, `${data.name} was added.`);
}

/* ---------- Vehicles ---------- */

export async function createVehicle(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = vehicleFormSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const values = parsed.data;

  const { data, error } = await session.supabase
    .from("vehicles")
    .insert({
      ...formToColumns(values),
      slug: values.slug,
      // A listing made here is not part of the built-in catalogue and has no
      // 3D model: both are written by hand, never through a form.
      legacy_id: null,
      model_3d_url: null,
      model_3d: null,
      specifications: mergeSpecifications(null, values),
    })
    .select("id")
    .single();
  if (error) {
    return databaseFailure("create vehicle", error, {
      "23505":
        "Another listing already uses that web address. Please change it.",
      "23503": "That brand no longer exists. Please choose another.",
    });
  }
  refreshCatalogue();
  return ok({ id: data.id }, "The listing was added.");
}

export async function updateVehicle(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = updateVehicleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...rest } = parsed.data;

  const current = await session.supabase
    .from("vehicles")
    .select("specifications")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return databaseFailure("read vehicle", current.error);
  if (!current.data) return fail("failed", NOT_FOUND);

  // The address is not part of an update: it is fixed for good.
  const values = { ...rest, slug: "unchanged" };
  const { data, error } = await session.supabase
    .from("vehicles")
    .update({
      ...formToColumns(values),
      specifications: mergeSpecifications(current.data.specifications, values),
    })
    .eq("id", id)
    .select("id");
  if (error) {
    return databaseFailure("update vehicle", error, {
      "23503": "That brand no longer exists. Please choose another.",
    });
  }
  if (!data?.length) return fail("failed", NOT_FOUND);
  refreshCatalogue();
  return ok({ id }, "The listing was saved.");
}

export async function setVehicleAvailability(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = availabilitySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { data, error } = await session.supabase
    .from("vehicles")
    .update({ availability_status: parsed.data.availability })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return databaseFailure("set availability", error);
  if (!data?.length) return fail("failed", NOT_FOUND);
  refreshCatalogue();
  return ok(
    null,
    parsed.data.availability === "Sold"
      ? "The listing was marked as sold."
      : `The listing is now ${parsed.data.availability.toLowerCase()}.`,
  );
}

export async function setVehicleFeatured(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = featuredSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { data, error } = await session.supabase
    .from("vehicles")
    .update({ featured: parsed.data.featured })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return databaseFailure("set featured", error);
  if (!data?.length) return fail("failed", NOT_FOUND);
  refreshCatalogue();
  return ok(
    null,
    parsed.data.featured
      ? "The listing is now featured."
      : "The listing is no longer featured.",
  );
}

export async function deleteVehicle(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = idSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { id } = parsed.data;

  const current = await session.supabase
    .from("vehicles")
    .select("legacy_id")
    .eq("id", id)
    .maybeSingle();
  if (current.error) return databaseFailure("read vehicle", current.error);
  if (!current.data) return fail("failed", NOT_FOUND);
  if (current.data.legacy_id !== null) {
    return fail(
      "refused",
      "This listing is one of the site's built-in listings, so it cannot be deleted here: its 3D model, wishlists and the code refer to it. Mark it as sold or change its availability instead.",
    );
  }

  // Pictures this site uploaded are removed from storage after the listing.
  const pictures = await session.supabase
    .from("vehicle_images")
    .select("image_url")
    .eq("vehicle_id", id);
  const files = (pictures.data ?? []).flatMap((picture) => {
    const at = picture.image_url.indexOf(STORAGE_MARK);
    return at === -1
      ? []
      : [decodeURIComponent(picture.image_url.slice(at + STORAGE_MARK.length))];
  });

  const { data, error } = await session.supabase
    .from("vehicles")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) {
    return databaseFailure("delete vehicle", error, {
      "23503":
        "This listing has test-drive requests, so it cannot be deleted. Mark it as sold instead.",
    });
  }
  if (!data?.length) return fail("failed", NOT_FOUND);

  if (files.length) {
    const removed = await session.supabase.storage
      .from("vehicle-images")
      .remove(files);
    if (removed.error) {
      console.error("[autovera] admin remove files:", removed.error.message);
    }
  }
  refreshCatalogue();
  return ok(null, "The listing was deleted.");
}

/* ---------- Photographs ---------- */

export async function addVehicleImage(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = addImageSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { vehicleId, path, alt } = parsed.data;
  const { supabase } = session;

  const [folder, file] = path.split("/");
  const stored = await supabase.storage
    .from("vehicle-images")
    .list(folder, { limit: 100, search: file });
  if (stored.error || !stored.data?.some((item) => item.name === file)) {
    return fail("failed", "The photograph did not arrive. Please try again.");
  }

  const existing = await supabase
    .from("vehicle_images")
    .select("display_order")
    .eq("vehicle_id", vehicleId)
    .order("display_order", { ascending: false });
  if (existing.error) return databaseFailure("read pictures", existing.error);
  if ((existing.data?.length ?? 0) >= VEHICLE_IMAGE_LIMIT) {
    await supabase.storage.from("vehicle-images").remove([path]);
    return fail(
      "refused",
      `A listing can have at most ${VEHICLE_IMAGE_LIMIT} photographs.`,
    );
  }
  const next = (existing.data?.[0]?.display_order ?? -1) + 1;

  const { data, error } = await supabase
    .from("vehicle_images")
    .insert({
      vehicle_id: vehicleId,
      image_url: supabase.storage.from("vehicle-images").getPublicUrl(path).data
        .publicUrl,
      alt_text: alt,
      display_order: next,
    })
    .select("id")
    .single();
  if (error) {
    // Do not leave a file behind that no listing shows.
    await supabase.storage.from("vehicle-images").remove([path]);
    return databaseFailure("add picture", error, {
      "23503": "That listing no longer exists.",
      "23505":
        "Another photograph was added at the same moment. Please try again.",
    });
  }
  refreshCatalogue();
  return ok({ id: data.id }, "The photograph was added.");
}

export async function removeVehicleImage(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = imageIdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { supabase } = session;

  const picture = await supabase
    .from("vehicle_images")
    .select("id, vehicle_id, image_url")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (picture.error) return databaseFailure("read picture", picture.error);
  if (!picture.data) return fail("failed", NOT_FOUND);

  const all = await supabase
    .from("vehicle_images")
    .select("id")
    .eq("vehicle_id", picture.data.vehicle_id)
    .order("display_order");
  if (all.error) return databaseFailure("read pictures", all.error);
  if ((all.data?.length ?? 0) <= 1) {
    return fail(
      "refused",
      "A listing needs at least one photograph. Add another before removing this one.",
    );
  }

  const { data, error } = await supabase
    .from("vehicle_images")
    .delete()
    .eq("id", picture.data.id)
    .select("id");
  if (error) return databaseFailure("remove picture", error);
  if (!data?.length) return fail("failed", NOT_FOUND);

  // The first picture is the cover: close the gap so there is always a
  // picture in first place.
  const gone = picture.data;
  const remaining = (all.data ?? [])
    .map((row) => row.id)
    .filter((id) => id !== gone.id);
  const packed = await supabase.rpc("admin_reorder_vehicle_images", {
    p_vehicle: gone.vehicle_id,
    p_ids: remaining,
  });
  if (packed.error) {
    console.error("[autovera] admin close gap:", packed.error.code);
  }

  const at = gone.image_url.indexOf(STORAGE_MARK);
  if (at !== -1) {
    const file = decodeURIComponent(
      gone.image_url.slice(at + STORAGE_MARK.length),
    );
    const removed = await supabase.storage
      .from("vehicle-images")
      .remove([file]);
    if (removed.error) {
      console.error("[autovera] admin remove file:", removed.error.message);
    }
  }
  refreshCatalogue();
  return ok(null, "The photograph was removed.");
}

export async function reorderVehicleImages(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = imageOrderSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { error } = await session.supabase.rpc("admin_reorder_vehicle_images", {
    p_vehicle: parsed.data.vehicleId,
    p_ids: parsed.data.ids,
  });
  if (error) {
    return databaseFailure("reorder pictures", error, {
      "22023":
        "The photographs have changed. Please reload the page and try again.",
    });
  }
  refreshCatalogue();
  return ok(null, "The photographs were re-ordered.");
}

export async function updateImageAlt(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = imageAltSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { data, error } = await session.supabase
    .from("vehicle_images")
    .update({ alt_text: parsed.data.alt })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return databaseFailure("update picture", error);
  if (!data?.length) return fail("failed", NOT_FOUND);
  refreshCatalogue();
  return ok(null, "The description was saved.");
}

/* ---------- Enquiries ---------- */

export async function updateEnquiryStatus(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = enquiryStatusSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { data, error } = await session.supabase
    .from("enquiries")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return databaseFailure("enquiry status", error);
  if (!data?.length) return fail("failed", NOT_FOUND);
  refresh();
  return ok(null, "The status was updated.");
}

export async function replyToEnquiry(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = enquiryReplySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { data, error } = await session.supabase
    .from("enquiries")
    .update({ response: parsed.data.response })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return databaseFailure("enquiry reply", error);
  if (!data?.length) return fail("failed", NOT_FOUND);
  refresh();
  return ok(
    null,
    "The reply was saved. The customer can read it, and has been notified.",
  );
}

export async function addEnquiryNote(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = enquiryNoteSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { error } = await session.supabase
    .from("enquiry_notes")
    .insert({ enquiry_id: parsed.data.id, note: parsed.data.note });
  if (error) {
    return databaseFailure("enquiry note", error, {
      "23503": "That enquiry no longer exists.",
    });
  }
  refresh();
  return ok(null, "The note was added. Only administrators can see it.");
}

/* ---------- Test-drive requests ---------- */

export async function updateBookingStatus(
  input: unknown,
): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = bookingStatusSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const { data, error } = await session.supabase
    .from("test_drive_bookings")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .select("id");
  if (error) return databaseFailure("booking status", error);
  if (!data?.length) return fail("failed", NOT_FOUND);
  refresh();
  return ok(null, "The request was updated. The customer has been notified.");
}

/* ---------- Preferences ---------- */

export async function savePreferences(input: unknown): Promise<ActionResult> {
  const session = await requireAdminUser();
  if (session.failure) return session.failure;
  const parsed = preferencesSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const values = {
    page_size: parsed.data.pageSize,
    analytics_range: parsed.data.analyticsRange,
    vehicle_view: parsed.data.vehicleView,
  };
  const existing = await session.supabase
    .from("admin_preferences")
    .select("user_id")
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (existing.error)
    return databaseFailure("read preferences", existing.error);

  const { error } = existing.data
    ? await session.supabase
        .from("admin_preferences")
        .update(values)
        .eq("user_id", session.user.id)
    : await session.supabase.from("admin_preferences").insert(values);
  if (error) return databaseFailure("save preferences", error);
  refresh();
  return ok(null, "Your preferences were saved.");
}
