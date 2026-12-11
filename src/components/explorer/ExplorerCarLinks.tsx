import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { buildCatalogue, categorySummary } from "@/lib/configurator/options";
import { vehicleName } from "@/lib/data/vehicles";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types";

/**
 * Links to the cars that have a 3D model: to their 3D Explorer, or to their
 * Configurator.
 *
 * Each link is named after what the 3D model really shows, with the listing
 * it belongs to underneath, so nobody expects a car the model is not.
 */
export function ExplorerCarLinks({
  vehicles,
  to = "explorer",
  className,
}: {
  vehicles: Vehicle[];
  /** Which 3D page the links open. */
  to?: "explorer" | "configurator";
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "border-ivory/10 grid border-t sm:grid-cols-2 sm:gap-x-12",
        className,
      )}
    >
      {vehicles.map((vehicle) => {
        const model = vehicle.model3d;
        if (!model) return null;
        return (
          <li key={vehicle.slug} className="border-ivory/10 border-b">
            <Link
              href={
                to === "configurator"
                  ? `/configurator/${vehicle.slug}`
                  : `/inventory/${vehicle.slug}/explore`
              }
              className="group flex items-center gap-5 py-6"
            >
              <span className="min-w-0 flex-1">
                <span className="text-ivory group-hover:text-gold block font-serif text-2xl font-light transition-colors duration-300">
                  {model.name}
                </span>
                <span className="text-muted mt-1.5 block text-xs leading-relaxed">
                  {model.matchesListing
                    ? "The listed vehicle"
                    : `Shown for the ${vehicleName(vehicle)} listing`}
                  {" · "}
                  {to === "configurator"
                    ? // What can really be changed on this model.
                      categorySummary(buildCatalogue(model))
                    : model.interiorViewAvailable
                      ? "Exterior and interior"
                      : "Exterior"}
                </span>
              </span>
              <ArrowUpRight
                className="text-muted group-hover:text-gold size-4 shrink-0 transition-colors duration-300"
                strokeWidth={1.5}
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
