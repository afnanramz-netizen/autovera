import "server-only";
import type { z } from "zod";
import type { ActionFailure, FailureReason } from "@/lib/actions/result";
import { getSessionUser, isNetworkError } from "@/lib/supabase/server";
import { fieldMessages } from "@/lib/validation/fields";

/*
  Helpers shared by the server actions. Not an action file itself: nothing
  here can be called from a browser.
*/

export const MESSAGES = {
  unavailable:
    "Accounts are not available on this copy of the site: it has not been connected to its account service.",
  unreachable:
    "We could not reach the account service. Please try again in a moment.",
  signedOut: "Please sign in to continue.",
  notSetUp:
    "The site's database has not been set up yet, so this cannot be saved.",
  needsUpdate:
    "This part of your account needs a database update that has not been run yet (docs/backend/README.md, step 2).",
  noCatalogue:
    "The vehicle catalogue has not been imported into the database yet, so this cannot be saved.",
  invalid: "Please check the highlighted fields.",
  failed: "Something went wrong and nothing was saved. Please try again.",
} as const;

export function ok<T>(data: T, message?: string) {
  return { ok: true as const, data, message };
}

export function fail(
  reason: FailureReason,
  message: string,
  fields?: Record<string, string>,
): ActionFailure {
  return { ok: false, reason, message, fields };
}

export function invalid(error: z.ZodError): ActionFailure {
  return fail("invalid", MESSAGES.invalid, fieldMessages(error));
}

/**
 * The signed-in visitor behind this request, or the failure to send back.
 *
 * Every action that reads or writes someone's data starts here. The id it
 * returns comes from the checked session, never from the form.
 */
export async function requireUser() {
  const session = await getSessionUser();
  if (!session.supabase) {
    return { failure: fail("unavailable", MESSAGES.unavailable) };
  }
  if (!session.user) {
    return {
      failure: session.reachable
        ? fail("signed-out", MESSAGES.signedOut)
        : fail("unavailable", MESSAGES.unreachable),
    };
  }
  return { supabase: session.supabase, user: session.user };
}

type DatabaseError = {
  code?: string;
  message?: string;
  hint?: string | null;
  status?: number;
};

/** True when the error means "that table does not exist". */
export function isMissingTable(error: DatabaseError | null) {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

/**
 * True when the error means "the database is older than the site": a table
 * or a column the site asks for is not there yet. It happens when a newer
 * file in supabase/migrations has not been run on the project.
 */
export function isMissingSchema(error: DatabaseError | null) {
  return (
    isMissingTable(error) ||
    error?.code === "42703" ||
    error?.code === "PGRST204"
  );
}

/**
 * Turns a database error into a sentence for the visitor.
 *
 * `refusals` maps the database's own reasons (a constraint that said no, a
 * limit that was reached) to the wording for this form. The details are
 * written to the server's log and go no further.
 */
export function databaseFailure(
  where: string,
  error: DatabaseError,
  refusals: Record<string, string> = {},
): ActionFailure {
  if (isNetworkError(error)) return fail("unavailable", MESSAGES.unreachable);
  if (isMissingSchema(error)) return fail("not-set-up", MESSAGES.notSetUp);

  // Our own limits arrive as code P0001 with a short name as the message.
  const refusal =
    (error.code === "P0001" && error.message && refusals[error.message]) ||
    (error.code && refusals[error.code]);
  if (refusal) return fail("refused", refusal);

  if (error.code === "42501" || error.code === "PGRST301") {
    return fail("signed-out", "You do not have permission to do that.");
  }

  console.error(`[autovera] ${where}:`, error.code ?? "unknown", error.message);
  return fail("failed", MESSAGES.failed);
}
