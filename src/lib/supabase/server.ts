import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { fetchWithTimeout, getSupabaseSettings } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/*
  The Supabase client for the server: server actions, route handlers and
  server components.

  A new client is made for every request and reads that request's cookies,
  so it acts as the visitor who sent the request and as nobody else. It holds
  the public key only: the database's security rules still apply to
  everything it does.
*/

/** A client for the current request, or null when no project is configured. */
export async function createServerSupabase() {
  const settings = getSupabaseSettings();
  if (!settings) return null;

  const cookieStore = await cookies();

  // The client looks at the session as soon as it is made, and that reads
  // the clock (has the session expired?). So it must be made for a real
  // request, never while Next.js prepares a page ahead of time. This line
  // says so; during a request it does nothing.
  await io();

  return createServerClient<Database>(settings.url, settings.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // A server component may read cookies but not write them. That is
          // fine: src/proxy.ts renews the session before the page is drawn.
        }
      },
    },
    global: { fetch: fetchWithTimeout },
  });
}

export type SessionUser = {
  id: string;
  email: string | null;
};

/**
 * The visitor behind the current request, checked properly.
 *
 * `getClaims` verifies the session's signature instead of trusting what the
 * cookie says, so the id returned here can be relied on. Use this, never the
 * raw session, before reading or writing anything on someone's behalf.
 */
export async function getSessionUser() {
  const supabase = await createServerSupabase();
  if (!supabase) return { supabase: null, user: null, reachable: false };

  try {
    const { data, error } = await supabase.auth.getClaims();
    if (error || !data?.claims?.sub) {
      return { supabase, user: null, reachable: !isNetworkError(error) };
    }
    const email = data.claims.email;
    const user: SessionUser = {
      id: data.claims.sub,
      email: typeof email === "string" ? email : null,
    };
    return { supabase, user, reachable: true };
  } catch {
    return { supabase, user: null, reachable: false };
  }
}

/** True when an error means "Supabase did not answer", not "you may not". */
export function isNetworkError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const { name, status, message } = error as {
    name?: unknown;
    status?: unknown;
    message?: unknown;
  };
  return (
    name === "AuthRetryableFetchError" ||
    name === "AbortError" ||
    name === "TimeoutError" ||
    status === 0 ||
    (typeof message === "string" &&
      /fetch failed|network|timed? ?out|aborted/i.test(message))
  );
}
