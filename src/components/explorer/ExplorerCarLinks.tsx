import Image from "next/image";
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
 *
 * With `photos`, each link also shows the listing's cover photograph. The
 * photograph is of the listed car, which is not always the car the 3D model
 * shows, so it carries a caption that says whose photograph it is.
 */
export function ExplorerCarLinks({
  vehicles,
  to = "explorer",
  photos = false,
  className,
}: {
  vehicles: Vehicle[];
  /** Which 3D page the links open. */
  to?: "explorer" | "configurator";
  /** Show each listing's cover photograph above its link. */
  photos?: boolean;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        photos
          ? "grid gap-y-12 sm:grid-cols-2 sm:gap-x-10 lg:gap-x-12"
          : "border-ivory/10 grid border-t sm:grid-cols-2 sm:gap-x-12",
        className,
      )}
    >
      {vehicles.map((vehicle) => {
        const model = vehicle.model3d;
        if (!model) return null;
        const cover = photos ? vehicle.images[0] : undefined;
        return (
          <li key={vehicle.slug} className="border-ivory/10 border-b">
            <Link
              href={
                to === "configurator"
                  ? `/configurator/${vehicle.slug}`
                  : `/inventory/${vehicle.slug}/explore`
              }
              className={cn(
                "group flex gap-5",
                cover ? "flex-col" : "items-center py-6",
              )}
            >
              {cover && (
                <span className="bg-ivory/5 @container relative block aspect-[16/10] overflow-hidden">
                  <Image
                    src={cover.src}
                    alt={cover.alt}
                    fill
                    sizes="(min-width: 1280px) 600px, (min-width: 640px) 50vw, 100vw"
                    className="ease-luxe object-cover transition-transform duration-[1400ms] group-hover:scale-[1.05]"
                  />
                  <span
                    aria-hidden
                    className="from-obsidian/75 absolute inset-0 bg-gradient-to-t via-transparent to-transparent"
                  />
                  {/* A small card has no room for the full caption on one
                      line, so it shows a short one. The line under the name
                      already says which listing the car belongs to. */}
                  <span className="tracking-luxe bg-obsidian/60 text-ivory/90 absolute bottom-4 left-4 px-3 py-2 text-[0.65rem] font-medium whitespace-nowrap uppercase backdrop-blur-md">
                    <span className="@[30rem]:hidden">Listing photograph</span>
                    <span className="hidden @[30rem]:inline">
                      {model.matchesListing
                        ? "Photograph of the listed car"
                        : `Photograph: ${vehicleName(vehicle)} listing`}
                    </span>
                  </span>
                </span>
              )}
              <span
                className={cn(
                  "flex min-w-0 items-center gap-5",
                  cover ? "pb-6" : "flex-1",
                )}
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
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
