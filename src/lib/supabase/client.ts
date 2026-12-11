import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchWithTimeout, getSupabaseSettings } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/*
  The Supabase client for the browser.

  One client is shared by the whole page. It keeps the signed-in session in
  cookies, so the server sees the same session, and renews it in the
  background before it runs out.

  It only ever holds the public key. What it may read and write is decided by
  the database's security rules, never by this file.
*/

let client: SupabaseClient<Database> | null | undefined;

/** The browser's Supabase client, or null when no project is configured. */
export function getBrowserSupabase() {
  if (client === undefined) {
    const settings = getSupabaseSettings();
    client = settings
      ? createBrowserClient<Database>(settings.url, settings.key, {
          global: { fetch: fetchWithTimeout },
        })
      : null;
  }
  return client;
}
