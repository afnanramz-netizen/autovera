"use server";

import { cookies, headers } from "next/headers";
import type { ActionResult } from "@/lib/actions/result";
import { fail, invalid, MESSAGES, ok, requireUser } from "@/lib/actions/shared";
import { createServerSupabase, isNetworkError } from "@/lib/supabase/server";
import {
  emailOnlySchema,
  newPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";

/*
  Signing up, signing in and out, and resetting a password.

  Passwords are handed straight to Supabase's sign-in service, which stores
  only a scrambled form of them. This site never stores a password and never
  writes one to a log.

  Each function checks its input again here, on the server, whatever the
  form in the browser already checked.
*/

type AuthError = { code?: string; status?: number; message?: string };

/** A sentence for the visitor. The service's own wording stays here. */
function authFailure(where: string, error: AuthError) {
  if (isNetworkError(error)) return fail("unavailable", MESSAGES.unreachable);

  switch (error.code) {
    case "invalid_credentials":
      return fail("invalid", "The email or password is not correct.");
    case "email_not_confirmed":
      return fail(
        "refused",
        "Please confirm your email address first: open the link we sent you. You can ask for a new link below.",
      );
    case "weak_password":
      return fail("invalid", "Please choose a stronger password.", {
        password:
          "That password is too easy to guess. Try a longer one, or one that is less common.",
      });
    case "same_password":
      return fail("invalid", "Please choose a new password.", {
        password: "This is your current password. Choose a different one.",
      });
    case "email_address_invalid":
    case "validation_failed":
      return fail("invalid", "Please check the highlighted fields.", {
        email: "This email address was not accepted. Please check it.",
      });
    case "signup_disabled":
    case "email_provider_disabled":
    // Supabase's built-in email only writes to the project's own team. Until
    // an email provider is connected, everyone else is turned away with this.
    case "email_address_not_authorized":
      return fail("refused", "New accounts cannot be created at the moment.");
    case "user_banned":
      return fail("refused", "This account cannot sign in.");
    case "reauthentication_needed":
    case "session_not_found":
    case "session_expired":
      return fail(
        "signed-out",
        "This session has run out. Please ask for a new reset link and try again.",
      );
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return fail(
        "refused",
        "Too many attempts. Please wait a minute and try again.",
      );
  }
  if (error.status === 429) {
    return fail(
      "refused",
      "Too many attempts. Please wait a minute and try again.",
    );
  }

  console.error(
    `[autovera] ${where}:`,
    error.code ?? error.status ?? "unknown",
  );
  return fail("failed", "Something went wrong. Please try again.");
}

/**
 * This site's own address, for the links in the emails Supabase sends.
 *
 * Supabase only accepts an address that is on the project's list of allowed
 * redirect addresses (see docs/backend/README.md), so a forged one cannot
 * send anyone elsewhere.
 */
async function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the address the request came to.
    }
  }
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) {
    try {
      return new URL(origin).origin;
    } catch {
      // Fall through.
    }
  }
  const host =
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "";
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const protocol =
    requestHeaders.get("x-forwarded-proto") ?? (local ? "http" : "https");
  return `${protocol}://${host}`;
}

const confirmLink = (origin: string, next: string) =>
  `${origin}/auth/confirm?next=${encodeURIComponent(next)}`;

/* ---------- Sign in ---------- */

export async function signIn(input: unknown): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createServerSupabase();
  if (!supabase) return fail("unavailable", MESSAGES.unavailable);

  try {
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return authFailure("sign in", error);
  } catch (error) {
    return authFailure("sign in", error as AuthError);
  }
  return ok(null);
}

/* ---------- Create an account ---------- */

export async function signUp(
  input: unknown,
): Promise<ActionResult<{ signedIn: boolean }>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createServerSupabase();
  if (!supabase) return fail("unavailable", MESSAGES.unavailable);

  const { fullName, email, password } = parsed.data;
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        // Only the name is sent along. The database gives every new account
        // the "customer" role, whatever is sent here.
        data: { full_name: fullName },
        emailRedirectTo: confirmLink(await siteOrigin(), "/account"),
      },
    });
    if (error) {
      // Saying "this address already has an account" would tell a stranger
      // who is registered here. Answer exactly as for a new address.
      if (
        error.code === "user_already_exists" ||
        error.code === "email_exists"
      ) {
        return ok({ signedIn: false });
      }
      return authFailure("sign up", error);
    }
    // A session straight away means the project does not ask for email
    // confirmation. Otherwise the visitor must open the link first.
    return ok({ signedIn: data.session !== null });
  } catch (error) {
    return authFailure("sign up", error as AuthError);
  }
}

/** Sends the confirmation email again. */
export async function resendConfirmation(
  input: unknown,
): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createServerSupabase();
  if (!supabase) return fail("unavailable", MESSAGES.unavailable);

  try {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: parsed.data.email,
      options: { emailRedirectTo: confirmLink(await siteOrigin(), "/account") },
    });
    if (error && (isNetworkError(error) || error.status === 429)) {
      return authFailure("resend confirmation", error);
    }
  } catch (error) {
    return authFailure("resend confirmation", error as AuthError);
  }
  // The same answer whether or not the address is waiting for confirmation.
  return ok(null);
}

/* ---------- Sign out ---------- */

export async function signOut(): Promise<ActionResult> {
  const supabase = await createServerSupabase();
  if (supabase) {
    try {
      // "local": this browser's session only, not the visitor's other devices.
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Unreachable: the cookies are removed below all the same.
    }
  }
  // Whatever Supabase answered, this browser must end up signed out.
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (name.startsWith("sb-") && name.includes("-auth-token")) {
      cookieStore.delete(name);
    }
  }
  return ok(null);
}

/* ---------- Forgotten password ---------- */

export async function requestPasswordReset(
  input: unknown,
): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createServerSupabase();
  if (!supabase) return fail("unavailable", MESSAGES.unavailable);

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      { redirectTo: confirmLink(await siteOrigin(), "/reset-password") },
    );
    if (error && (isNetworkError(error) || error.status === 429)) {
      return authFailure("password reset request", error);
    }
  } catch (error) {
    return authFailure("password reset request", error as AuthError);
  }
  // The same answer whether or not the address has an account, so this form
  // cannot be used to find out who is registered.
  return ok(null);
}

/** Sets a new password for the signed-in visitor (after a reset link). */
export async function updatePassword(input: unknown): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  const session = await requireUser();
  if (session.failure) {
    return session.failure.reason === "signed-out"
      ? fail(
          "signed-out",
          "This reset link has run out or was already used. Please ask for a new one.",
        )
      : session.failure;
  }

  try {
    const { error } = await session.supabase.auth.updateUser({
      password: parsed.data.password,
    });
    if (error) return authFailure("password update", error);
    // Anyone still signed in elsewhere with the old password is signed out.
    await session.supabase.auth.signOut({ scope: "others" }).catch(() => null);
  } catch (error) {
    return authFailure("password update", error as AuthError);
  }
  return ok(null);
}
