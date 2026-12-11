import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ActionResult } from "@/lib/actions/result";

/** Shown when a form could not be sent at all (no connection, say). */
export const NOT_SENT =
  "The form could not be sent. Please check your connection and try again.";

/**
 * Sends a form to a server action and never throws: a request that did not
 * get through comes back as an ordinary failure with a message.
 */
export async function send<T>(
  action: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await action();
  } catch {
    return { ok: false, reason: "unavailable", message: NOT_SENT };
  }
}

/** Puts the server's messages beside the fields they are about. */
export function showFieldErrors<T extends FieldValues>(
  fields: Record<string, string> | undefined,
  setError: UseFormSetError<T>,
) {
  for (const [name, message] of Object.entries(fields ?? {})) {
    setError(name as Path<T>, { type: "server", message });
  }
}
