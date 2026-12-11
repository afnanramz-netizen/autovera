import { z } from "zod";

/*
  The building blocks every form shares.

  The same rules run twice: in the browser, so a visitor hears about a
  mistake at once, and again on the server, because a request can be sent
  without ever opening the form. The server's check is the one that counts.

  The limits match the database's own constraints (supabase/migrations), so
  a value that passes here is one the database will accept.
*/

export const PHONE_PATTERN = /^[0-9+() .-]{6,24}$/;

export const emailField = z
  .string()
  .trim()
  .min(1, "Please enter your email address.")
  .max(320, "That email address is too long.")
  .pipe(z.email("Please enter a valid email address."));

export const nameField = z
  .string()
  .trim()
  .min(2, "Please enter your name.")
  .max(120, "Please use at most 120 characters.");

export const phoneField = z
  .string()
  .trim()
  .min(1, "Please enter a telephone number.")
  .regex(
    PHONE_PATTERN,
    "Use 6 to 24 digits. Spaces, +, brackets and dashes are fine.",
  );

/** A telephone number that may be left empty. */
export const optionalPhoneField = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || PHONE_PATTERN.test(value),
    "Use 6 to 24 digits. Spaces, +, brackets and dashes are fine.",
  );

/** A password someone is typing in to sign in: any password they have. */
export const currentPasswordField = z
  .string()
  .min(1, "Please enter your password.")
  .max(72, "That password is too long.");

/** A password someone is choosing. */
export const newPasswordField = z
  .string()
  .min(8, "Use at least 8 characters.")
  // The sign-in service only reads the first 72 characters of a password.
  .max(72, "Use at most 72 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/[0-9]/, "Include at least one number.");

/** The first message for each field, for showing beside the form. */
export function fieldMessages(error: z.ZodError) {
  const messages: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    messages[field] ??= issue.message;
  }
  return messages;
}

/**
 * Where to send someone after signing in.
 *
 * The address comes from the page's "?next=", which anyone can write, so
 * only a path on this site is accepted. Anything else (another website, a
 * trick like "//evil.example") is replaced by the fallback.
 */
export function safeNextPath(value: unknown, fallback = "/account") {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) {
    return fallback;
  }
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  // Backslashes and control characters are how some browsers are fooled.
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    const base = "https://autovera.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return fallback;
    // The sign-in machinery itself is never a destination.
    if (url.pathname.startsWith("/auth/")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
