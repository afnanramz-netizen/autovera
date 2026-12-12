"use server";

import { readCatalogue } from "@/lib/account/catalogue";
import type { AccountProfile, AccountSnapshot } from "@/lib/account/types";
import type { ActionResult } from "@/lib/actions/result";
import {
  databaseFailure,
  fail,
  invalid,
  isMissingTable,
  MESSAGES,
  ok,
  requireUser,
} from "@/lib/actions/shared";
import { buildCatalogue, cleanSelection } from "@/lib/configurator/options";
import { getConfiguratorModel, getVehicleBySlug } from "@/lib/data/vehicles";
import {
  accountSyncSchema,
  AVATAR_MAX_BYTES,
  profileSchema,
  sniffImage,
} from "@/lib/validation/account";
import type { ConfigSelection, SavedConfiguration } from "@/types";

/*
  A signed-in visitor's own account: what their browser loads after sign-in,
  and the changes they may make to their profile.

  Every function works as the signed-in visitor. The database's row level
  security decides what that visitor can reach, so even a mistake here could
  not show one customer another customer's data.
*/

/** Only the Configurator's real choices for this car are ever stored. */
function cleanForVehicle(slug: string, raw: Record<string, string>) {
  const vehicle = getVehicleBySlug(slug);
  const model = vehicle ? getConfiguratorModel(vehicle) : null;
  if (!model) return null;
  return cleanSelection(buildCatalogue(model), raw).selection;
}

/**
 * Loads the account into a browser that has just signed in.
 *
 * `input` carries what the device had saved before there was an account
 * (a wishlist, some configurations). They are added to the account first,
 * so nothing a visitor saved as a guest is lost by signing in.
 */
export async function loadAccount(
  input: unknown,
): Promise<ActionResult<AccountSnapshot>> {
  const parsed = accountSyncSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase, user } = session;

  const read = await readCatalogue(supabase);
  if (read.failure) return read.failure;
  const { catalogue } = read;

  /* 1. Bring the device's own lists into the account. */

  const wishes = [...new Set(parsed.data.wishlist)]
    .map((legacyId) => catalogue.idByLegacyId.get(legacyId))
    .filter((id) => id !== undefined)
    .map((vehicle_id) => ({ vehicle_id }));
  if (wishes.length > 0) {
    const { error } = await supabase
      .from("wishlists")
      // A vehicle already on the account's wishlist is simply skipped.
      .upsert(wishes, {
        onConflict: "user_id,vehicle_id",
        ignoreDuplicates: true,
      });
    if (error) return databaseFailure("merge wishlist", error);
  }

  if (parsed.data.configurations.length > 0) {
    const { data: existing, error } = await supabase
      .from("saved_configurations")
      .select("vehicle_id, configuration_name");
    if (error) return databaseFailure("read configurations", error);

    const taken = new Set(
      (existing ?? []).map(
        (row) => `${row.vehicle_id}:${row.configuration_name.toLowerCase()}`,
      ),
    );
    const rows = [];
    // Oldest first, so the newest ends up on top once they are stored.
    for (const item of [...parsed.data.configurations].reverse()) {
      const vehicle_id = catalogue.idBySlug.get(item.vehicleSlug);
      const selection = cleanForVehicle(item.vehicleSlug, item.selection);
      const key = `${vehicle_id}:${item.name.toLowerCase()}`;
      if (!vehicle_id || !selection || taken.has(key)) continue;
      taken.add(key);
      rows.push({
        vehicle_id,
        configuration_name: item.name,
        configuration_data: selection,
      });
    }
    if (rows.length > 0) {
      const { error: insertError } = await supabase
        .from("saved_configurations")
        .insert(rows);
      // A clash or a full account must not stop the sign-in: what could not
      // be added stays out, and the account's own list is still loaded.
      if (insertError && !["23505", "P0001"].includes(insertError.code)) {
        return databaseFailure("merge configurations", insertError);
      }
    }
  }

  /* 2. Read the account back. */

  const [profileResult, wishlistResult, configurationsResult, unreadResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, phone, role")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("wishlists")
        .select("vehicle_id, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("saved_configurations")
        .select(
          "id, vehicle_id, configuration_name, configuration_data, created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .order("configuration_name"),
      // For the mark beside "Account" in the site's bar. If notifications
      // are not set up yet this simply stays unknown.
      supabase
        .from("notifications")
        .select("id", { count: "exact" })
        .eq("user_id", user.id)
        .is("read_at", null)
        .limit(1),
    ]);

  const firstError =
    profileResult.error ?? wishlistResult.error ?? configurationsResult.error;
  if (firstError) return databaseFailure("load account", firstError);

  const profile: AccountProfile | null = profileResult.data
    ? {
        fullName: profileResult.data.full_name,
        phone: profileResult.data.phone,
        role: profileResult.data.role,
      }
    : null;

  const wishlist = (wishlistResult.data ?? [])
    .map((row) => catalogue.legacyIdById.get(row.vehicle_id))
    .filter((id) => id !== undefined);

  const configurations: SavedConfiguration[] = [];
  for (const row of configurationsResult.data ?? []) {
    const vehicleSlug = catalogue.slugById.get(row.vehicle_id);
    if (!vehicleSlug) continue;
    configurations.push({
      id: row.id,
      vehicleSlug,
      name: row.configuration_name,
      selection: (row.configuration_data ?? {}) as ConfigSelection,
      savedAt: row.created_at,
    });
  }

  return ok({
    profile,
    wishlist,
    configurations,
    unread: unreadResult.error ? null : (unreadResult.count ?? 0),
  });
}

/* ---------- Profile ---------- */

/**
 * Changes the visitor's own name and telephone number.
 *
 * Nothing else can be changed here. The role and the email are not even
 * read from the form, and the database refuses a change to them anyway.
 */
export async function updateProfile(
  input: unknown,
): Promise<ActionResult<AccountProfile>> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase, user } = session;

  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone === "" ? null : parsed.data.phone,
    })
    .eq("id", user.id)
    .select("full_name, phone, role")
    .maybeSingle();
  if (error) return databaseFailure("update profile", error);
  if (!data) {
    return fail(
      "not-set-up",
      "This account has no profile yet. Please sign out and in again.",
    );
  }

  // Keep the name Supabase's sign-in service holds in step. Not essential:
  // the profile is what the site reads.
  await supabase.auth
    .updateUser({ data: { full_name: parsed.data.fullName } })
    .catch(() => null);

  return ok(
    { fullName: data.full_name, phone: data.phone, role: data.role },
    "Your details have been saved.",
  );
}

/* ---------- Profile picture ---------- */

const AVATARS = "avatars";
const HOUR = 60 * 60;

/** Removes every picture in the visitor's own folder except `keep`. */
async function clearAvatarFolder(
  supabase: NonNullable<Awaited<ReturnType<typeof requireUser>>["supabase"]>,
  userId: string,
  keep?: string,
) {
  const { data } = await supabase.storage.from(AVATARS).list(userId);
  const old = (data ?? [])
    .map((file) => `${userId}/${file.name}`)
    .filter((path) => path !== keep);
  if (old.length > 0) await supabase.storage.from(AVATARS).remove(old);
}

/**
 * Stores a new profile picture.
 *
 * The file is checked here, on the server: its size, and what it really is
 * (read from its first bytes, not from its name). The storage bucket then
 * checks size and type once more, and its rules only let a visitor write
 * inside the folder named after their own id.
 */
export async function uploadAvatar(
  formData: FormData,
): Promise<ActionResult<{ url: string | null }>> {
  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase, user } = session;

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return fail("invalid", "Please choose a picture.");
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return fail("invalid", "That picture is larger than 2 MB.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) {
    return fail("invalid", "Please choose a JPEG, PNG or WebP picture.");
  }

  // The name is ours, never the visitor's: nothing from the upload reaches
  // the file's address.
  const path = `${user.id}/avatar-${Date.now()}.${kind.extension}`;
  const { error: uploadError } = await supabase.storage
    .from(AVATARS)
    .upload(path, bytes, { contentType: kind.mime, upsert: false });
  if (uploadError) {
    console.error("[autovera] avatar upload:", uploadError.message);
    return /bucket not found/i.test(uploadError.message)
      ? fail("not-set-up", MESSAGES.notSetUp)
      : fail("failed", "The picture could not be stored. Please try again.");
  }

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: path })
    .eq("id", user.id);
  if (error) {
    await supabase.storage.from(AVATARS).remove([path]);
    return isMissingTable(error)
      ? fail("not-set-up", MESSAGES.notSetUp)
      : databaseFailure("save avatar", error);
  }

  await clearAvatarFolder(supabase, user.id, path);

  // The bucket is private: the picture is shown through a link that works
  // for an hour and only for whoever holds it.
  const { data: signed } = await supabase.storage
    .from(AVATARS)
    .createSignedUrl(path, HOUR);
  return ok({ url: signed?.signedUrl ?? null }, "Your picture has been saved.");
}

export async function removeAvatar(): Promise<ActionResult> {
  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase, user } = session;

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", user.id);
  if (error) return databaseFailure("remove avatar", error);

  await clearAvatarFolder(supabase, user.id);
  return ok(null, "Your picture has been removed.");
}
