import type { Metadata } from "next";
import { Suspense } from "react";
import {
  OverviewSkeleton,
  OverviewView,
} from "@/components/account/dashboard/OverviewView";
import {
  AccountProblemNotice,
  DashboardHeader,
} from "@/components/account/dashboard/ui";
import { loadOverview, requireAccount } from "@/lib/account/dashboard";

export const metadata: Metadata = { title: "Overview" };

/*
  The dashboard's first page: /account

  The page checks who is asking for itself (see the layout beside this
  file), then counts that visitor's own rows. Nothing here is made up.
*/
async function Overview() {
  const account = await requireAccount("/account");
  const data = account.state === "ready" ? await loadOverview(account) : null;

  if (account.state !== "ready" || !data) {
    return (
      <>
        <DashboardHeader
          eyebrow="Your account"
          title={
            <>
              Your <em className="text-gold">account</em>
            </>
          }
        />
        <AccountProblemNotice
          problem={account.state === "ready" ? "failed" : account.state}
        />
      </>
    );
  }
  return <OverviewView data={data} />;
}

export default function AccountOverviewPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  );
}
