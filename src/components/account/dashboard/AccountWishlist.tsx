"use client";

import Link from "next/link";
import { DashboardHeader } from "@/components/account/dashboard/ui";
import { Button } from "@/components/ui/Button";
import { AvailabilityBadge } from "@/components/vehicles/AvailabilityBadge";
import { WishlistView } from "@/components/wishlist/WishlistView";
import { getConfiguratorModel, getExplorerModel } from "@/lib/data/vehicles";
import type { Vehicle } from "@/types";

/*
  The wishlist, inside the dashboard.

  It is the same list, drawn by the same component, as the /wishlist page
  and the hearts across the site (src/stores/wishlist.ts), so a vehicle
  saved or removed anywhere shows here at once and the other way round.
  Under each card the dashboard adds where the car stands and the shortcuts
  it really has: the 3D pages are only offered for a car with a tested model.
*/

export function WishlistHeader() {
  return (
    <DashboardHeader
      eyebrow="Wishlist"
      title={
        <>
          Your <em className="text-gold">wishlist</em>
        </>
      }
      description="The vehicles you saved with the heart button, kept with your account."
    >
      <Button href="/inventory" variant="outline">
        Explore Cars
      </Button>
    </DashboardHeader>
  );
}

const link =
  "text-silver hover:text-gold flex h-9 items-center text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300";

function Shortcuts({ vehicle }: { vehicle: Vehicle }) {
  const explorable = getExplorerModel(vehicle) !== null;
  const configurable = getConfiguratorModel(vehicle) !== null;
  return (
    <div className="bg-card border-ivory/10 border-t px-6 pt-4 pb-4 md:px-7">
      <AvailabilityBadge status={vehicle.availability} />
      <ul className="mt-2 flex flex-wrap gap-x-5">
        {explorable && (
          <li>
            <Link href={`/inventory/${vehicle.slug}/explore`} className={link}>
              Explore in 3D
            </Link>
          </li>
        )}
        {configurable && (
          <li>
            <Link href={`/configurator/${vehicle.slug}`} className={link}>
              Configure
            </Link>
          </li>
        )}
        {vehicle.availability !== "Sold" && (
          <li>
            <Link href={`/test-drive?vehicle=${vehicle.slug}`} className={link}>
              Test drive
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}

export function AccountWishlist({ vehicles }: { vehicles: Vehicle[] }) {
  return (
    <WishlistView
      vehicles={vehicles}
      embedded
      pageSize={12}
      extras={(vehicle) => <Shortcuts vehicle={vehicle} />}
    />
  );
}
