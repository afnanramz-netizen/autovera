"use server";

import { revalidatePath } from "next/cache";
import { checkPassword, passwordCheckMessage } from "@/lib/account/password";
import type { ActionResult } from "@/lib/actions/result";
import {
  databaseFailure,
  fail,
  invalid,
  isMissingSchema,
  MESSAGES,
  ok,
  requireUser,
} from "@/lib/actions/shared";
import {
  deletionRequestSchema,
  renameConfigurationSchema,
  rowIdSchema,
} from "@/lib/validation/dashboard";

/*
  What a signed-in visitor can change from their dashboard.

  Each function starts from the checked session (requireUser), names the
  visitor's own id in every query, and names the row by an id that is checked
  to be an id. The database's rules then decide once more: a customer can
  only ever touch their own rows, and only in the ways those rules allow.
*/

/** Redraws the dashboard, so its numbers match what was just changed. */
function refreshDashboard() {
  revalidatePath("/account", "layout");
}

/* ---------- Test-drive requests ---------- */

const NOT_CANCELLABLE =
  "This request can no longer be cancelled. Only a request that is still pending can be.";

/**
 * Cancels the visitor's own test-drive request while it is still pending.
 *
 * The database allows a customer exactly this change and no other: not a
 * confirmed request, not someone else's, not a new date.
 */
export async function cancelBooking(input: unknown): Promise<ActionResult> {
  const parsed = rowIdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase, user } = session;

  const { data, error } = await supabase
    .from("test_drive_bookings")
    .update({ status: "cancelled" })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("status", "pending")
    .select("id");
  if (error) {
    return databaseFailure("cancel test drive", error, {
      "42501": NOT_CANCELLABLE,
    });
  }
  if (!data || data.length === 0) return fail("refused", NOT_CANCELLABLE);

  refreshDashboard();
  return ok(null, "Your request has been cancelled.");
}

/* ---------- Saved configurations ---------- */

export async function renameConfiguration(
  input: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  const parsed = renameConfigurationSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) return session.failure;
  const { supabase, user } = session;

  const { data, error } = await supabase
    .from("saved_configurations")
    .update({ configuration_name: parsed.data.name })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id, configuration_name")
    .maybeSingle();
  if (error) {
    return databaseFailure("rename configuration", error, {
      "23505":
        "You already have a configuration with that name for this car. Please choose another name.",
    });
  }
  if (!data) {
    return fail("refused", "That configuration is no longer in your account.");
  }
  return ok({ id: data.id, name: data.configuration_name });
}

/* ---------- Notifications ---------- */

type Session = Exclude<
  Awaited<ReturnType<typeof requireUser>>,
  { failure: unknown }
>;

/** How many notifications are still unread, or null if that is not known. */
async function countUnread({ supabase, user }: Session) {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact" })
    .eq("user_id", user.id)
    .is("read_at", null)
    .limit(1);
  return error ? null : (count ?? 0);
}

/** Marks one of the visitor's notifications as read. */
export async function markNotificationRead(
  input: unknown,
): Promise<ActionResult<{ unread: number | null }>> {
  const parsed = rowIdSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) return session.failure;

  // The database records the real time itself, whatever is sent here.
  const { error } = await session.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("user_id", session.user.id)
    .is("read_at", null);
  if (error) {
    return isMissingSchema(error)
      ? fail("not-set-up", MESSAGES.needsUpdate)
      : databaseFailure("read notification", error);
  }

  refreshDashboard();
  return ok({ unread: await countUnread(session) });
}

/** Marks every one of the visitor's notifications as read. */
export async function markAllNotificationsRead(): Promise<
  ActionResult<{ unread: number | null }>
> {
  const session = await requireUser();
  if (session.failure) return session.failure;

  const { error } = await session.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", session.user.id)
    .is("read_at", null);
  if (error) {
    return isMissingSchema(error)
      ? fail("not-set-up", MESSAGES.needsUpdate)
      : databaseFailure("read notifications", error);
  }

  refreshDashboard();
  return ok({ unread: await countUnread(session) });
}

/* ---------- Asking for the account to be deleted ---------- */

/**
 * Stores a request to delete the visitor's account.
 *
 * Nothing is deleted here, and nothing could be: deleting an account needs
 * a key this website does not hold. An administrator carries the request
 * out in Supabase (docs/backend/README.md), and the database then removes
 * everything that belonged to the account.
 *
 * The current password is asked for, so a browser left signed in cannot be
 * used to do this.
 */
export async function requestAccountDeletion(
  input: unknown,
): Promise<ActionResult> {
  const parsed = deletionRequestSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) return session.failure;

  const check = await checkPassword(session.user, parsed.data.password);
  if (check !== "correct") {
    const failure = passwordCheckMessage(check, "password");
    return fail(failure.reason, failure.message, failure.fields);
  }

  const { error } = await session.supabase
    .from("account_deletion_requests")
    .insert({ reason: parsed.data.reason === "" ? null : parsed.data.reason });
  if (error) {
    if (isMissingSchema(error)) return fail("not-set-up", MESSAGES.needsUpdate);
    return databaseFailure("deletion request", error, {
      "23505": "You already have an open request to delete this account.",
      deletion_request_limit:
        "You have made three requests in the last 24 hours. Please try again tomorrow.",
    });
  }

  refreshDashboard();
  return ok(null, "Your request has been stored.");
}

/** Withdraws the visitor's open deletion request. */
export async function withdrawAccountDeletion(): Promise<ActionResult> {
  const session = await requireUser();
  if (session.failure) return session.failure;

  const { data, error } = await session.supabase
    .from("account_deletion_requests")
    .update({ status: "withdrawn" })
    .eq("user_id", session.user.id)
    .eq("status", "pending")
    .select("id");
  if (error) {
    if (isMissingSchema(error)) return fail("not-set-up", MESSAGES.needsUpdate);
    return databaseFailure("withdraw deletion request", error);
  }
  if (!data || data.length === 0) {
    return fail("refused", "There is no open request to withdraw.");
  }

  refreshDashboard();
  return ok(null, "Your request has been withdrawn. Your account stays.");
}
