import Link from "next/link";
import { ArrowUpRight, Palette, Rotate3d } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AvailabilityBadge } from "@/components/vehicles/AvailabilityBadge";
import { CompareButton } from "@/components/vehicles/CompareButton";
import { WishlistButton } from "@/components/vehicles/WishlistButton";
import { buildCatalogue, categorySummary } from "@/lib/configurator/options";
import {
  getConfiguratorModel,
  getExplorerModel,
  vehicleName,
} from "@/lib/data/vehicles";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types";
import {
  accelerationFigure,
  mileageFigure,
  powerFigure,
  topSpeedFigure,
  vehicleRef,
} from "@/lib/vehicles/figures";

// The price and action panel that stays beside the page on large screens.
export function VehicleSummary({ vehicle }: { vehicle: Vehicle }) {
  const name = vehicleName(vehicle);

  const stats = [
    { label: "Power", ...powerFigure(vehicle) },
    { label: "0–100 km/h", ...accelerationFigure(vehicle) },
    { label: "Top speed", ...topSpeedFigure(vehicle) },
    { label: "Mileage", ...mileageFigure(vehicle) },
  ];

  // The 3D Explorer exists for the cars that have a tested 3D model. Where
  // that model is not this exact car, the row says what it shows instead.
  const model = getExplorerModel(vehicle);
  const explorerNote = !model
    ? "No 3D model of this car yet"
    : !model.matchesListing
      ? `Shows a ${model.label}, not this exact car`
      : model.interiorViewAvailable
        ? "360° view, zoom and interior"
        : "360° view and zoom";

  // The Configurator, likewise. Its note lists what this model can really
  // change, e.g. "Paint, wheels and brakes" for a model without an interior.
  const configurable = getConfiguratorModel(vehicle);
  const configuratorNote = !configurable
    ? "No 3D model of this car yet"
    : !configurable.matchesListing
      ? `On a ${configurable.label}, not this exact car`
      : categorySummary(buildCatalogue(configurable));

  // "live" is true once the experience is built and open for this car.
  const experiences = [
    {
      label: "Explore in 3D",
      note: explorerNote,
      href: `/inventory/${vehicle.slug}/explore`,
      icon: Rotate3d,
      live: model !== null,
      status: model ? "Available" : "Not yet",
    },
    {
      label: "Customize Vehicle",
      note: configuratorNote,
      href: `/configurator/${vehicle.slug}`,
      icon: Palette,
      live: configurable !== null,
      status: configurable ? "Available" : "Not yet",
    },
  ];

  return (
    <div className="border-ivory/10 bg-card border p-6 md:p-7">
      <div className="flex items-center justify-between gap-4">
        <AvailabilityBadge status={vehicle.availability} />
        <p className="text-muted text-xs">Ref. {vehicleRef(vehicle)}</p>
      </div>

      <p className="text-muted mt-6 text-[0.65rem] tracking-[0.18em] uppercase">
        Demo price
      </p>
      <p className="text-ivory mt-1 font-serif text-5xl font-light">
        {formatPrice(vehicle.price)}
      </p>
      <p className="text-muted mt-3 text-xs leading-relaxed">
        Illustrative price for demonstration only. This is not an offer of sale.
      </p>

      <dl className="border-ivory/10 mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t pt-6">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col-reverse">
            <dt className="text-muted mt-1 text-[0.65rem] tracking-[0.18em] uppercase">
              {stat.label}
            </dt>
            <dd className="text-ivory font-serif text-2xl">
              {stat.value}
              <span className="text-silver ml-1.5 font-sans text-xs">
                {stat.unit}
              </span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-7 flex flex-col gap-3">
        {vehicle.availability === "Sold" ? (
          <p className="border-ivory/15 text-silver border px-4 py-3.5 text-sm leading-relaxed">
            This car has been sold, so test drives for it are closed. You can
            still ask about it, or about something similar.
          </p>
        ) : (
          <Button href={`/test-drive?vehicle=${vehicle.slug}`} className="h-12">
            Book a Test Drive
          </Button>
        )}
        <Button
          href={`/contact?vehicle=${vehicle.slug}`}
          variant="outline"
          className="h-12"
        >
          Contact About This Vehicle
        </Button>
        <div className="grid grid-cols-2 gap-3">
          <WishlistButton id={vehicle.id} name={name} variant="full" />
          <CompareButton id={vehicle.id} name={name} variant="full" />
        </div>
      </div>

      <ul className="border-ivory/10 divide-ivory/10 mt-7 divide-y border-t">
        {experiences.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="group flex items-center gap-4 py-4 last:pb-0"
            >
              <item.icon
                className="text-gold size-5 shrink-0"
                strokeWidth={1.3}
              />
              <span className="min-w-0 flex-1">
                <span className="text-ivory group-hover:text-gold block text-sm font-medium transition-colors duration-300">
                  {item.label}
                </span>
                <span className="text-muted block text-xs">{item.note}</span>
              </span>
              <span
                className={cn(
                  "tracking-luxe shrink-0 border px-2 py-1 text-[0.65rem] font-semibold uppercase",
                  item.live
                    ? "border-gold bg-gold text-obsidian"
                    : "border-gold/40 text-gold",
                )}
              >
                {item.status}
              </span>
              <ArrowUpRight
                className="text-muted group-hover:text-gold size-4 shrink-0 transition-colors duration-300"
                strokeWidth={1.5}
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
