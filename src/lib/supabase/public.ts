import "server-only";
import { createClient } from "@supabase/supabase-js";
import { fetchWithTimeout, getSupabaseSettings } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/*
  A Supabase client for reading what EVERYONE may read: the vehicle catalogue.

  It has no cookies and no session, so it acts as a signed-out visitor and as
  nobody else, and its answer is the same for every visitor. That is what
  makes it safe to keep the answer in Next.js's cache and share it between
  visitors. (The client in ./server.ts reads the visitor's cookies and must
  never be used for anything that is cached.)

  It holds the public key only, so the database's security rules still apply:
  it can read the catalogue and nothing else.
*/

/** A client that acts as a signed-out visitor, or null when no project is set. */
export function createPublicSupabase() {
  const settings = getSupabaseSettings();
  if (!settings) return null;

  return createClient<Database>(settings.url, settings.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { fetch: fetchWithTimeout },
  });
}
