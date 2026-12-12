import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  AdminShell,
  AdminWho,
  WaitingSync,
} from "@/components/admin/AdminShell";
import { ConnectionNotice } from "@/components/admin/notice";
import { FormStatus } from "@/components/forms/fields";
import { Container } from "@/components/ui/Container";
import { getAccount, loadIdentity } from "@/lib/account/dashboard";
import { loadWaitingCounts } from "@/lib/admin/data";
import { supabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: {
    default: "Command Center",
    template: "%s · Command Center — AUTOVÉRA",
  },
  robots: { index: false, follow: false },
};

/*
  The administrator area: everything under /admin.

  Four things keep customers out, in order:

  1. src/proxy.ts sends a signed-out visitor to the sign-in page before any
     of this is drawn. A convenience.
  2. This layout checks, on the server, that the signed-in account's role
     is "admin". A customer is shown "page not found", with no sidebar and
     nothing that says an administrator area exists.
  3. Every page checks again before it reads anything (requireAdmin in
     src/lib/admin/access.ts), because moving between admin pages does not
     redraw this layout. Every change goes through a server action that
     checks the role a third time, validates the input, and acts as the
     signed-in person, never with a secret key.
  4. The database refuses an administrator's reads and writes to anyone else
     (row level security). That is the lock; the rest are for manners.
*/

/** The counts for the sidebar's marks. Read after the page has appeared. */
async function Waiting() {
  const account = await getAccount();
  if (account.state !== "ready" || account.profile.role !== "admin")
    return null;
  const waiting = await loadWaitingCounts(account.supabase);
  return (
    <WaitingSync enquiries={waiting.enquiries} bookings={waiting.bookings} />
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  const result = await loadIdentity();

  if (result.state === "signed-out") redirect("/login?next=%2Fadmin");
  if (result.state !== "ready") {
    // The account service could not be asked: who this is, is not known.
    // Say so plainly and show nothing else.
    return (
      <Container className="pt-40 pb-28">
        <ConnectionNotice
          problem={result.state === "not-set-up" ? "not-set-up" : "unavailable"}
        />
      </Container>
    );
  }
  if (!result.identity.isAdmin) notFound();

  const { identity } = result;
  return (
    <AdminShell
      identity={
        <>
          <Suspense fallback={null}>
            <Waiting />
          </Suspense>
          <AdminWho
            name={identity.name}
            email={identity.email}
            avatarUrl={identity.avatarUrl}
            initials={identity.initials}
          />
        </>
      }
    >
      {children}
    </AdminShell>
  );
}

/** Shown for the moment it takes to find out who is signed in. */
function ShellSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading the Command Center"
      className="bg-obsidian min-h-dvh"
    >
      <div className="border-ivory/10 bg-charcoal fixed inset-y-0 left-0 hidden w-[17rem] border-r lg:block" />
      <div className="lg:pl-[17rem]">
        <div className="border-ivory/10 h-16 border-b" />
        <div className="space-y-4 p-8">
          <div className="bg-ivory/[0.06] h-4 w-32 animate-pulse" />
          <div className="bg-ivory/[0.06] h-10 w-72 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!supabaseConfigured) {
    return (
      <Container className="pt-40 pb-28">
        <div className="max-w-2xl">
          <FormStatus tone="info">
            The Command Center is not available on this copy of the site: it has
            not been connected to its account service.
          </FormStatus>
        </div>
      </Container>
    );
  }

  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
