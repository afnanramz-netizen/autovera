import type { Metadata } from "next";
import { Suspense } from "react";
import { UnreadSync } from "@/components/account/dashboard/AccountNav";
import {
  AccountIdentity,
  AccountIdentitySkeleton,
  AccountShell,
} from "@/components/account/dashboard/AccountShell";
import { FormStatus } from "@/components/forms/fields";
import { Container } from "@/components/ui/Container";
import { loadIdentity } from "@/lib/account/dashboard";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: { default: "Your Account", template: "%s · Your Account — AUTOVÉRA" },
  robots: { index: false, follow: false },
};

/*
  The customer dashboard: everything under /account.

  This layout draws the frame (sidebar, navigation) and says who is signed
  in. It is not what keeps strangers out. Three things do that, in order:

  1. src/proxy.ts sends a signed-out visitor to the sign-in page before any
     of this is drawn. A convenience.
  2. Every page checks the session itself, on the server, before it reads
     anything (requireAccount in src/lib/account/dashboard.ts).
  3. The database only ever hands a customer their own rows, whatever a
     page asks for. That is the lock.
*/

/** Who is signed in. Read after the frame has appeared. */
async function Identity() {
  const result = await loadIdentity();
  if (result.state !== "ready") {
    // The page itself explains what is wrong, or sends the visitor to sign in.
    return (
      <AccountIdentity
        identity={{
          name: null,
          email: "email" in result ? result.email : null,
          avatarUrl: null,
          initials: "A",
          unread: null,
          isAdmin: false,
        }}
      />
    );
  }
  return (
    <>
      <AccountIdentity identity={result.identity} />
      <UnreadSync count={result.identity.unread} />
    </>
  );
}

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!supabaseConfigured) {
    return (
      <Container className="pt-40 pb-28">
        <div className="max-w-2xl">
          <FormStatus tone="info">
            Accounts are not available on this copy of the site: it has not been
            connected to its account service.
          </FormStatus>
        </div>
      </Container>
    );
  }

  return (
    <AccountShell
      identity={
        <Suspense fallback={<AccountIdentitySkeleton />}>
          <Identity />
        </Suspense>
      }
    >
      {children}
    </AccountShell>
  );
}
