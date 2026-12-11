/*
  Where the Supabase project lives, read from the environment.

  Two values are needed (see .env.example):
  - NEXT_PUBLIC_SUPABASE_URL: the project's address.
  - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: the project's public key.

  Both are public by design: they are part of the browser's code, and they
  only let a visitor do what the database's own security rules allow. The
  secret ("service role") key must never be put in either of them, and this
  file refuses one if it finds it there.

  When a value is missing the site still works: the pages that need an
  account say that accounts are not available, and everything else carries
  on from the vehicle data in the code.
*/

export type SupabaseSettings = { url: string; key: string };

/** True for a key that must stay on a server and never reach a browser. */
function isSecretKey(key: string) {
  if (key.startsWith("sb_secret_")) return true;
  // The older keys are tokens in three parts; the middle part names the role.
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    const json = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    ) as { role?: unknown };
    return json.role === "service_role";
  } catch {
    return false;
  }
}

function read(): SupabaseSettings | null {
  // Written out in full on purpose: Next.js only copies a NEXT_PUBLIC_ value
  // into the browser's code where it sees the complete name.
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    // The older name for the same public key, still accepted.
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";
  if (!rawUrl || !key) return null;

  if (isSecretKey(key)) {
    console.error(
      "AUTOVÉRA: a SECRET Supabase key was found in a NEXT_PUBLIC_ variable. " +
        "It has been ignored. Replace it with the publishable key and rotate the secret key.",
    );
    return null;
  }

  try {
    // Only the origin is kept, so an address copied with "/rest/v1/" on the
    // end still works.
    const url = new URL(rawUrl);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !local) return null;
    return { url: url.origin, key };
  } catch {
    return null;
  }
}

const settings = read();

/** The project's address and public key, or null when they are not set. */
export function getSupabaseSettings() {
  return settings;
}

/** True when the site has been given a Supabase project to talk to. */
export const supabaseConfigured = settings !== null;

/** How long a request to Supabase may take before the site gives up. */
const TIMEOUT_MS = 10_000;

/**
 * `fetch` with a time limit, so a backend that has stopped answering cannot
 * leave a page or a form waiting for ever.
 */
export function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
) {
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  const signal = init.signal ? AbortSignal.any([init.signal, limit]) : limit;
  return fetch(input, { ...init, signal });
}
