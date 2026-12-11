import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { fetchWithTimeout, getSupabaseSettings } from "@/lib/supabase/config";

/*
  Keeps a signed-in visitor signed in.

  A session is a short-lived pass plus a longer-lived ticket for getting the
  next pass. This runs before a page is drawn (from src/proxy.ts): if the
  pass has run out it is renewed here, and the new cookies are attached to
  the response so the browser and the page both see the fresh session.

  It also reports who is signed in, after checking the session's signature,
  so the proxy can keep signed-out visitors away from private pages.
*/

/** Supabase's session cookies are named "sb-<project>-auth-token". */
function hasSessionCookie(request: NextRequest) {
  return request.cookies
    .getAll()
    .some(({ name }) => name.startsWith("sb-") && name.includes("-auth-token"));
}

export async function refreshSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const settings = getSupabaseSettings();
  // A visitor with no session cookie is signed out: nothing to renew and no
  // reason to contact Supabase. This keeps public pages independent of it.
  if (!settings || !hasSessionCookie(request)) {
    return { response, userId: null };
  }

  const supabase = createServerClient(settings.url, settings.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // A response that carries a session must never be stored by a cache
        // that other visitors share.
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
    global: { fetch: fetchWithTimeout },
  });

  try {
    const { data } = await supabase.auth.getClaims();
    return { response, userId: data?.claims?.sub ?? null };
  } catch {
    // Supabase did not answer. Public pages carry on; private pages treat
    // the visitor as signed out and send them to the sign-in page.
    return { response, userId: null };
  }
}
