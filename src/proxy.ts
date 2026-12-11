import { NextResponse, type NextRequest } from "next/server";
import { refreshSession } from "@/lib/supabase/session";

/*
  Runs before a page is drawn. (Next.js calls this file "proxy"; older
  versions called it "middleware".)

  It does two things:
  1. Renews a signed-in visitor's session, so nobody is signed out in the
     middle of a visit.
  2. Keeps signed-out visitors away from private pages, and saves signed-in
     visitors a trip to the sign-in page.

  This is a convenience, not the lock on the door. The private pages check
  the visitor again themselves, and the database's own security rules decide
  what anyone can read or change.
*/

/** Pages only a signed-in visitor may open. */
const PRIVATE = ["/account", "/admin"];
/** Pages that make no sense once signed in. */
const GUEST_ONLY = ["/login", "/signup"];

const matches = (pathname: string, list: string[]) =>
  list.some((path) => pathname === path || pathname.startsWith(`${path}/`));

export async function proxy(request: NextRequest) {
  const { response, userId } = await refreshSession(request);
  const { pathname, search } = request.nextUrl;

  let destination: URL | null = null;

  if (!userId && matches(pathname, PRIVATE)) {
    destination = new URL("/login", request.url);
    // Where to return to after signing in. Only ever a path on this site.
    destination.searchParams.set("next", `${pathname}${search}`);
  } else if (userId && matches(pathname, GUEST_ONLY)) {
    destination = new URL("/account", request.url);
  }

  if (!destination) return response;

  // Keep any renewed session cookies on the redirect as well.
  const redirect = NextResponse.redirect(destination);
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: [
    {
      /*
        Every address except files that never need a session: Next.js's own
        files, the 3D models and their decoder, and anything that ends in a
        file extension (images, fonts, icons).
      */
      source:
        "/((?!_next/static|_next/image|models/|draco/|.*\\.[a-zA-Z0-9]+$).*)",
      /*
        Pages fetched ahead of time, before anyone has clicked, are skipped:
        the session is renewed when the visitor really opens the page.
      */
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
