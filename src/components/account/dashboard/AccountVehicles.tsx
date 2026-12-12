"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CarFront } from "lucide-react";
import {
  DashboardHeader,
  EmptyState,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { Button } from "@/components/ui/Button";
import { AvailabilityBadge } from "@/components/vehicles/AvailabilityBadge";
import { useHydrated } from "@/hooks/useHydrated";
import type { VehicleActivity } from "@/lib/account/dashboard-types";
import {
  getConfiguratorModel,
  getExplorerModel,
  vehicleName,
} from "@/lib/data/vehicles";
import { formatPrice } from "@/lib/format";
import { useConfigurator } from "@/stores/configurator";
import { useWishlist } from "@/stores/wishlist";
import type { Vehicle } from "@/types";
import {
  accelerationFigure,
  figureText,
  powerFigure,
} from "@/lib/vehicles/figures";

/*
  "My vehicles": every car the visitor has a connection with, in one list.

  A car is here because it is saved (on the wishlist), because a
  configuration of it is saved, or because a test drive or an enquiry was
  made about it. Nothing is stored for this page: it reads the same wishlist
  and saved configurations as the rest of the site, plus a count of the
  visitor's own requests from the server. The listings themselves come from
  the site's one vehicle list, so no car exists twice.
*/

export function VehiclesHeader() {
  return (
    <DashboardHeader
      eyebrow="My vehicles"
      title={
        <>
          Your <em className="text-gold">vehicles</em>
        </>
      }
      description="Every car you have saved, configured, asked to drive or written about, with its key figures."
    >
      <Button href="/inventory" variant="outline">
        Explore Cars
      </Button>
    </DashboardHeader>
  );
}

type Entry = {
  vehicle: Vehicle;
  saved: boolean;
  configurations: number;
  testDrives: number;
  enquiries: number;
};

const PAGE = 8;

const link =
  "text-silver hover:text-gold flex h-9 items-center text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300";

function Tag({ children }: { children: string }) {
  return (
    <li className="border-ivory/15 text-silver border px-2 py-1 text-[0.65rem] font-semibold tracking-[0.16em] uppercase">
      {children}
    </li>
  );
}

const times = (count: number, one: string, many: string) =>
  count === 1 ? one : `${count} ${many}`;

export function AccountVehicles({
  activity,
  vehicles,
}: {
  /** The catalogue the saved, configured and requested cars are found in. */
  vehicles: Vehicle[];
  /** The visitor's requests per listing, or null if they could not be read. */
  activity: VehicleActivity | null;
}) {
  const wishlistReady = useHydrated(useWishlist);
  const configuratorReady = useHydrated(useConfigurator);
  const ids = useWishlist((state) => state.ids);
  const remove = useWishlist((state) => state.remove);
  const configurations = useConfigurator((state) => state.saved);
  const [shown, setShown] = useState(PAGE);

  if (!wishlistReady || !configuratorReady) return <ListSkeleton rows={2} />;

  // Saved vehicles first (newest first), then the rest in the site's order.
  const entries = new Map<string, Entry>();
  const entryFor = (vehicle: Vehicle) => {
    let entry = entries.get(vehicle.slug);
    if (!entry) {
      entry = {
        vehicle,
        saved: false,
        configurations: 0,
        testDrives: 0,
        enquiries: 0,
      };
      entries.set(vehicle.slug, entry);
    }
    return entry;
  };
  for (const id of ids) {
    const vehicle = vehicles.find((item) => item.id === id);
    if (vehicle) entryFor(vehicle).saved = true;
  }
  for (const item of configurations) {
    const vehicle = vehicles.find((entry) => entry.slug === item.vehicleSlug);
    if (vehicle) entryFor(vehicle).configurations += 1;
  }
  for (const [slug, counts] of Object.entries(activity ?? {})) {
    const vehicle = vehicles.find((entry) => entry.slug === slug);
    if (!vehicle) continue;
    const entry = entryFor(vehicle);
    entry.testDrives = counts.testDrives;
    entry.enquiries = counts.enquiries;
  }
  const list = [...entries.values()];

  if (list.length === 0) {
    return (
      <div className="mt-10">
        <EmptyState
          icon={<CarFront className="size-10" strokeWidth={1} />}
          title="No vehicles yet"
          action={{ label: "Explore Cars", href: "/inventory" }}
        >
          A car appears here once you save it with the heart, save a
          configuration of it, ask for a test drive or send an enquiry about it.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      {activity === null && (
        <p className="border-ivory/10 text-muted mt-8 border px-5 py-4 text-xs leading-relaxed">
          Your test-drive requests and enquiries could not be read just now, so
          this list shows your saved and configured vehicles only.
        </p>
      )}

      <p aria-live="polite" className="text-muted mt-8 text-sm">
        <span className="text-ivory font-serif text-2xl">{list.length}</span>{" "}
        {list.length === 1 ? "vehicle" : "vehicles"}
      </p>

      <ul className="mt-6 space-y-5">
        {list.slice(0, shown).map((entry) => {
          const { vehicle } = entry;
          const name = vehicleName(vehicle);
          const cover = vehicle.images[0];
          return (
            <li
              key={vehicle.slug}
              className="border-ivory/10 bg-card/40 flex flex-col border md:flex-row"
            >
              <div className="relative aspect-[4/3] shrink-0 overflow-hidden md:aspect-auto md:w-64">
                <Image
                  src={cover.src}
                  alt={cover.alt}
                  fill
                  sizes="(min-width: 768px) 256px, 100vw"
                  className="object-cover"
                />
              </div>

              <div className="min-w-0 flex-1 p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
                      {vehicle.brand} · {vehicle.year}
                    </p>
                    <h2 className="text-ivory mt-1.5 font-serif text-2xl leading-tight font-light">
                      <Link
                        href={`/inventory/${vehicle.slug}`}
                        className="hover:text-gold transition-colors duration-300"
                      >
                        {vehicle.model}
                      </Link>
                    </h2>
                  </div>
                  <AvailabilityBadge status={vehicle.availability} />
                </div>

                <ul
                  aria-label={`Why ${name} is here`}
                  className="mt-4 flex flex-wrap gap-2"
                >
                  {entry.saved && <Tag>Saved</Tag>}
                  {entry.configurations > 0 && (
                    <Tag>
                      {times(
                        entry.configurations,
                        "1 configuration",
                        "configurations",
                      )}
                    </Tag>
                  )}
                  {entry.testDrives > 0 && (
                    <Tag>
                      {times(
                        entry.testDrives,
                        "1 test-drive request",
                        "test-drive requests",
                      )}
                    </Tag>
                  )}
                  {entry.enquiries > 0 && (
                    <Tag>
                      {times(entry.enquiries, "1 enquiry", "enquiries")}
                    </Tag>
                  )}
                </ul>

                <dl className="border-ivory/10 mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-5 xl:grid-cols-4">
                  <div>
                    <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                      Engine
                    </dt>
                    <dd className="text-ivory mt-1 text-sm">
                      {vehicle.engineShort}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                      Power
                    </dt>
                    <dd className="text-ivory mt-1 text-sm">
                      {figureText(powerFigure(vehicle))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                      0–100 km/h
                    </dt>
                    <dd className="text-ivory mt-1 text-sm">
                      {figureText(accelerationFigure(vehicle))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                      Demo price
                    </dt>
                    <dd className="text-ivory mt-1 text-sm">
                      {formatPrice(vehicle.price)}
                    </dd>
                  </div>
                </dl>
                {!vehicle.specsVerified && (
                  <p className="text-muted/70 mt-3 text-[0.68rem] leading-relaxed">
                    Demonstration figures and price, not checked against the
                    manufacturer.
                  </p>
                )}

                <div className="border-ivory/10 mt-4 flex flex-wrap items-center gap-x-5 border-t pt-2">
                  <Link href={`/inventory/${vehicle.slug}`} className={link}>
                    Details
                  </Link>
                  {getExplorerModel(vehicle) && (
                    <Link
                      href={`/inventory/${vehicle.slug}/explore`}
                      className={link}
                    >
                      Explore in 3D
                    </Link>
                  )}
                  {getConfiguratorModel(vehicle) && (
                    <Link
                      href={`/configurator/${vehicle.slug}`}
                      className={link}
                    >
                      Configure
                    </Link>
                  )}
                  {entry.saved && (
                    <button
                      type="button"
                      aria-label={`Remove ${name} from your saved vehicles`}
                      onClick={() => remove(vehicle.id)}
                      className={`${link} text-muted sm:ml-auto`}
                    >
                      Remove from saved
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {list.length > shown && (
        <div className="mt-10 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShown((count) => count + PAGE)}
          >
            Show More ({list.length - shown} left)
          </Button>
        </div>
      )}
    </>
  );
}
