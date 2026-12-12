"use server";

import { findVehicleId } from "@/lib/account/catalogue";
import type { ActionResult } from "@/lib/actions/result";
import {
  databaseFailure,
  fail,
  invalid,
  ok,
  requireUser,
} from "@/lib/actions/shared";
import { buildCatalogue, cleanSelection } from "@/lib/configurator/options";
import { getVehicles } from "@/lib/catalogue";
import { getConfiguratorModel, getVehicleBySlug } from "@/lib/data/vehicles";
import {
  deleteConfigurationSchema,
  saveConfigurationSchema,
  wishlistItemSchema,
} from "@/lib/validation/account";
import type { ConfigSelection, SavedConfiguration } from "@/types";

/*
  A signed-in visitor's wishlist and saved configurations.

  The browser names a vehicle the way the site's code does (its id or slug).
  That name is checked against the catalogue the pages show here, then looked
  up in the database. The owner of each row is never taken from the request: the
  database fills it in from the signed-in session.
*/

/* ---------- Wishlist ---------- */

/** Puts a vehicle on the visitor's wishlist, or takes it off. */
export async function setWishlistItem(input: unknown): Promise<ActionResult> {
  const parsed = wishlistItemSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { vehicleId, saved } = parsed.data;
  if (!(await getVehicles()).some((vehicle) => vehicle.id === vehicleId)) {
    return fail("invalid", "That vehicle is not in the collection.");
  }

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase, user } = session;

  const found = await findVehicleId(supabase, { siteId: vehicleId });
  if (found.failure) return found.failure;

  const { error } = saved
    ? await supabase
        .from("wishlists")
        .upsert(
          { vehicle_id: found.id },
          { onConflict: "user_id,vehicle_id", ignoreDuplicates: true },
        )
    : await supabase
        .from("wishlists")
        .delete()
        .eq("user_id", user.id)
        .eq("vehicle_id", found.id);
  if (error) {
    return databaseFailure("wishlist", error, {
      wishlist_limit: "A wishlist can hold up to 200 vehicles.",
    });
  }
  return ok(null);
}

/** Empties the visitor's wishlist. */
export async function clearWishlist(): Promise<ActionResult> {
  const session = await requireUser();
  if (session.failure) return session.failure;

  const { error } = await session.supabase
    .from("wishlists")
    .delete()
    .eq("user_id", session.user.id);
  if (error) return databaseFailure("clear wishlist", error);
  return ok(null);
}

/* ---------- Saved configurations ---------- */

export async function saveConfiguration(
  input: unknown,
): Promise<ActionResult<SavedConfiguration>> {
  const parsed = saveConfigurationSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { vehicleSlug, name } = parsed.data;

  const vehicle = getVehicleBySlug(vehicleSlug);
  const model = vehicle ? getConfiguratorModel(vehicle) : null;
  if (!model) return fail("invalid", "That car cannot be configured.");
  // Only this car's real options and choices are kept. Anything else in the
  // request is dropped, so nothing made up can be stored.
  const selection = cleanSelection(
    buildCatalogue(model),
    parsed.data.selection,
  ).selection;

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase } = session;

  const found = await findVehicleId(supabase, { slug: vehicleSlug });
  if (found.failure) return found.failure;

  const { data, error } = await supabase
    .from("saved_configurations")
    .insert({
      vehicle_id: found.id,
      configuration_name: name,
      configuration_data: selection,
    })
    .select("id, configuration_name, configuration_data, created_at")
    .single();
  if (error) {
    return databaseFailure("save configuration", error, {
      "23505":
        "You already have a configuration with that name for this car. Please choose another name.",
      saved_configuration_limit:
        "An account can hold up to 50 saved configurations. Delete one to save another.",
    });
  }

  return ok({
    id: data.id,
    vehicleSlug,
    name: data.configuration_name,
    selection: (data.configuration_data ?? {}) as ConfigSelection,
    savedAt: data.created_at,
  });
}

export async function deleteConfiguration(
  input: unknown,
): Promise<ActionResult> {
  const parsed = deleteConfigurationSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) return session.failure;

  const { error } = await session.supabase
    .from("saved_configurations")
    .delete()
    .eq("id", parsed.data.id)
    // The database's rules already limit this to the visitor's own rows.
    .eq("user_id", session.user.id);
  if (error) return databaseFailure("delete configuration", error);
  return ok(null);
}
