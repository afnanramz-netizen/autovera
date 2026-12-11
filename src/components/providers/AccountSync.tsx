"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import { clearAccountCopies, syncAccount } from "@/lib/account/sync";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { useAccount } from "@/stores/account";
import { useConfigurator } from "@/stores/configurator";
import { useWishlist } from "@/stores/wishlist";

/*
  Tells the rest of the site whether someone is signed in, and keeps it
  true as that changes. Draws nothing.

  The session lives in cookies. It can change in three ways, and each is
  covered here:
  - in this tab, by the browser's own Supabase client (renewing the session
    in the background, or another tab signing out);
  - by the server, when a sign-in or sign-out form is sent: noticed when the
    page's address changes afterwards;
  - by running out while the tab was in the background: noticed when the
    visitor comes back to it.
*/

/** Reads the session from the browser's cookies into the account store. */
async function readSession() {
  const supabase = getBrowserSupabase();
  if (!supabase) return;
  try {
    const { data, error } = await supabase.auth.getSession();
    // An error here means "could not find out" (no network, say), not
    // "signed out". Leave things as they are.
    if (error) return;
    useAccount.getState().setSession(
      data.session
        ? {
            userId: data.session.user.id,
            email: data.session.user.email ?? null,
          }
        : null,
    );
  } catch {
    // As above.
  }
}

export function AccountSync() {
  const pathname = usePathname();
  const status = useAccount((state) => state.status);
  const userId = useAccount((state) => state.userId);
  const wishlistReady = useHydrated(useWishlist);
  const configuratorReady = useHydrated(useConfigurator);

  // Follow the session for as long as the site is open.
  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      useAccount.getState().setUnavailable();
      return;
    }

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") useAccount.getState().setSession(null);
      else if (session) {
        useAccount.getState().setSession({
          userId: session.user.id,
          email: session.user.email ?? null,
        });
      }
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") void readSession();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      data.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // While developing only: `__autovera` in the browser console lets a test
  // draw the signed-in pages without an account. It changes what is drawn
  // and nothing else: the server still refuses every request, because it
  // checks the real session.
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const host = window as unknown as { __autovera?: unknown };
    host.__autovera = {
      account: useAccount,
      wishlist: useWishlist,
      configurator: useConfigurator,
    };
    return () => {
      delete host.__autovera;
    };
  }, []);

  // Look again on every new page: a form handled by the server may have
  // signed the visitor in or out.
  useEffect(() => {
    void readSession();
  }, [pathname]);

  // Bring the account's lists into the browser, or clear them away.
  useEffect(() => {
    if (!wishlistReady || !configuratorReady) return;
    if (status === "signed-in" && userId) void syncAccount(userId);
    else if (status === "signed-out") clearAccountCopies();
  }, [status, userId, pathname, wishlistReady, configuratorReady]);

  return null;
}
