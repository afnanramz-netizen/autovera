import type { Metadata } from "next";
import { Suspense } from "react";
import {
  AccountConfigurations,
  ConfigurationsHeader,
  type ConfigurableCars,
} from "@/components/account/dashboard/AccountConfigurations";
import {
  AccountProblemNotice,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { requireAccount } from "@/lib/account/dashboard";
import { buildCatalogue } from "@/lib/configurator/options";
import { getVehicles } from "@/lib/catalogue";
import { getConfiguratorVehicles } from "@/lib/data/vehicles";

export const metadata: Metadata = { title: "Configurations" };

/** What the list needs to describe a configuration and link to it. */
async function configurableCars(): Promise<ConfigurableCars> {
  return Object.fromEntries(
    getConfiguratorVehicles(await getVehicles()).flatMap((vehicle) =>
      vehicle.model3d
        ? [
            [
              vehicle.slug,
              {
                name: vehicle.model3d.name,
                image: vehicle.images[0],
                catalogue: buildCatalogue(vehicle.model3d),
              },
            ],
          ]
        : [],
    ),
  );
}

async function Configurations() {
  const account = await requireAccount("/account/configurations");
  if (account.state !== "ready") {
    return <AccountProblemNotice problem={account.state} />;
  }
  return <AccountConfigurations cars={await configurableCars()} />;
}

export default function AccountConfigurationsPage() {
  return (
    <>
      <ConfigurationsHeader />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <Configurations />
      </Suspense>
    </>
  );
}
