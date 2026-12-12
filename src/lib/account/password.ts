import "server-only";
import { createClient } from "@supabase/supabase-js";
import { fetchWithTimeout, getSupabaseSettings } from "@/lib/supabase/config";
import { isNetworkError, type SessionUser } from "@/lib/supabase/server";

/*
  Checks that the signed-in visitor knows their current password.

  Asked before the two things that should never be done from an unattended
  browser: changing the password, and asking for the account to be deleted.

  The password is handed straight to Supabase's sign-in service, exactly as
  the sign-in form does. It is never stored and never written to a log.
*/

export type PasswordCheck =
  /** The password is the account's own. */
  | "correct"
  | "wrong"
  /** Too many attempts: the sign-in service asks for a pause. */
  | "limited"
  /** The sign-in service could not be asked just now. */
  | "unavailable";

export async function checkPassword(
  user: SessionUser,
  password: string,
): Promise<PasswordCheck> {
  const settings = getSupabaseSettings();
  if (!settings || !user.email) return "unavailable";

  // A client of its own that keeps nothing: the visitor's real session, in
  // their cookies, is not touched by this check.
  const client = createClient(settings.url, settings.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: fetchWithTimeout },
  });

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (error) {
      if (error.code === "invalid_credentials") return "wrong";
      if (error.status === 429 || error.code?.includes("rate_limit")) {
        return "limited";
      }
      if (!isNetworkError(error)) {
        console.error(
          "[autovera] password check:",
          error.code ?? error.status ?? "unknown",
        );
      }
      return "unavailable";
    }
    const same = data.user?.id === user.id;
    // The check started a session of its own. End that one, and only it.
    await client.auth.signOut({ scope: "local" }).catch(() => null);
    return same ? "correct" : "wrong";
  } catch {
    return "unavailable";
  }
}

/** The sentence, and the field it belongs to, for a check that did not pass. */
export function passwordCheckMessage(
  check: Exclude<PasswordCheck, "correct">,
  field: string,
) {
  if (check === "wrong") {
    return {
      reason: "invalid" as const,
      message: "Please check the highlighted fields.",
      fields: { [field]: "That is not your current password." },
    };
  }
  if (check === "limited") {
    return {
      reason: "refused" as const,
      message: "Too many attempts. Please wait a minute and try again.",
    };
  }
  return {
    reason: "unavailable" as const,
    message:
      "Your password could not be checked just now, so nothing was changed. Please try again in a moment.",
  };
}
