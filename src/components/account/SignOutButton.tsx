"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { clearAccountCopies } from "@/lib/account/sync";
import { signOut } from "@/lib/actions/auth";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { useAccount } from "@/stores/account";

/*
  Signs the visitor out: the server removes the session's cookies, the
  browser forgets its copies of the account's wishlist and configurations,
  and any other open tab is told.
*/
export function SignOutButton({
  variant = "outline",
  className,
}: {
  variant?: "outline" | "ghost";
  className?: string;
}) {
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    const result = await signOut().catch(() => null);
    if (!result?.ok) {
      setLeaving(false);
      useAccount
        .getState()
        .say(
          "You could not be signed out. Please check your connection and try again.",
          "error",
        );
      return;
    }
    // The cookies are already gone, so this only tells the browser's own
    // client, and through it any other tab that is open.
    await getBrowserSupabase()
      ?.auth.signOut({ scope: "local" })
      .catch(() => null);
    useAccount.getState().setSession(null);
    clearAccountCopies();
    // A full page load on purpose, not a soft navigation: it throws away
    // everything the browser was holding in memory for the signed-in visitor.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <Button
      type="button"
      variant={variant}
      disabled={leaving}
      onClick={leave}
      className={className}
    >
      {leaving ? "Signing out" : "Sign Out"}
    </Button>
  );
}
