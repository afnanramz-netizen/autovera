import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AccountVehicles,
  VehiclesHeader,
} from "@/components/account/dashboard/AccountVehicles";
import {
  AccountProblemNotice,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { loadVehicleActivity, requireAccount } from "@/lib/account/dashboard";
import { getVehicles } from "@/lib/catalogue";

export const metadata: Metadata = { title: "My Vehicles" };

async function Vehicles() {
  const account = await requireAccount("/account/vehicles");
  if (account.state !== "ready") {
    return <AccountProblemNotice problem={account.state} />;
  }
  return (
    <AccountVehicles
      activity={await loadVehicleActivity(account)}
      vehicles={await getVehicles()}
    />
  );
}

export default function AccountVehiclesPage() {
  return (
    <>
      <VehiclesHeader />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <Vehicles />
      </Suspense>
    </>
  );
}
