"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { clearAccountCopies } from "@/lib/account/sync";
import { signOut, signOutEverywhere } from "@/lib/actions/auth";
import { getBrowserSupabase } from "@/lib/supabase/client";
import { useAccount } from "@/stores/account";

/*
  Signs the visitor out: the server removes the session's cookies, the
  browser forgets its copies of the account's wishlist and configurations,
  and any other open tab is told.

  With "everywhere" it ends the session on every device, not only this one.
*/
export function SignOutButton({
  variant = "outline",
  everywhere = false,
  className,
  children,
}: {
  variant?: "outline" | "ghost";
  /** Sign out on every device. */
  everywhere?: boolean;
  className?: string;
  /**
   * Draws the trigger itself (the administrator's sidebar uses an icon).
   * What happens when it is pressed stays exactly the same.
   */
  children?: (control: { leaving: boolean; leave: () => void }) => ReactNode;
}) {
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    const result = await (everywhere ? signOutEverywhere() : signOut()).catch(
      () => null,
    );
    if (!result?.ok) {
      setLeaving(false);
      useAccount
        .getState()
        .say(
          everywhere
            ? "Your devices could not be signed out, so nothing was changed. Please check your connection and try again."
            : "You could not be signed out. Please check your connection and try again.",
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

  if (children) return <>{children({ leaving, leave })}</>;

  return (
    <Button
      type="button"
      variant={variant}
      disabled={leaving}
      onClick={leave}
      className={className}
    >
      {leaving
        ? "Signing out"
        : everywhere
          ? "Sign Out Everywhere"
          : "Sign Out"}
    </Button>
  );
}
