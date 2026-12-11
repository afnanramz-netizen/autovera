"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { FormSkeleton } from "@/components/auth/FormSkeleton";
import { Button } from "@/components/ui/Button";
import { useAccount } from "@/stores/account";

/*
  Shows a form to signed-in visitors and a sign-in prompt to everyone else.

  This decides what to draw, nothing more. The form's own server action
  checks the session again, and the database refuses rows from anyone who is
  not signed in.
*/
export function SignInGate({
  what,
  children,
}: {
  /** What signing in is for, e.g. "send an enquiry". */
  what: string;
  children: ReactNode;
}) {
  const status = useAccount((state) => state.status);
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = encodeURIComponent(`${pathname}${search ? `?${search}` : ""}`);

  if (status === "loading") return <FormSkeleton fields={3} />;

  if (status === "unavailable") {
    return (
      <div className="border-ivory/15 border p-6 md:p-8">
        <p className="text-ivory font-serif text-3xl font-light">
          Not available here
        </p>
        <p className="text-muted mt-3 text-sm leading-relaxed">
          This copy of the site has not been connected to its account service,
          so nothing can be sent from this page. Everything else on AUTOVÉRA
          works as usual.
        </p>
      </div>
    );
  }

  if (status === "signed-out") {
    return (
      <div className="border-gold/40 border p-6 md:p-8">
        <p className="text-ivory font-serif text-3xl font-light">
          Sign in to {what}
        </p>
        <p className="text-muted mt-3 text-sm leading-relaxed">
          Requests are kept with your AUTOVÉRA account, so you can find them
          again. Signing in takes a moment, and you will come straight back
          here.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button href={`/login?next=${here}`}>Sign In</Button>
          <Button href="/signup" variant="outline">
            Create Account
          </Button>
        </div>
      </div>
    );
  }

  return children;
}
