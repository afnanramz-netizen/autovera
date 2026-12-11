import Link from "next/link";
import { ArrowUpRight, Palette, Rotate3d } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AvailabilityBadge } from "@/components/vehicles/AvailabilityBadge";
import { CompareButton } from "@/components/vehicles/CompareButton";
import { WishlistButton } from "@/components/vehicles/WishlistButton";
import { vehicleName } from "@/lib/data/vehicles";
import { formatNumber, formatPrice } from "@/lib/format";
import type { Vehicle } from "@/types";

// The price and action panel that stays beside the page on large screens.
export function VehicleSummary({ vehicle }: { vehicle: Vehicle }) {
  const name = vehicleName(vehicle);

  const stats = [
    { label: "Power", value: String(vehicle.powerHp), unit: "hp" },
    { label: "0–100 km/h", value: vehicle.zeroToHundred.toFixed(1), unit: "s" },
    { label: "Top speed", value: String(vehicle.topSpeedKmh), unit: "km/h" },
    { label: "Mileage", value: formatNumber(vehicle.mileageKm), unit: "km" },
  ];

  // Planned experiences. They are not built yet and say so.
  const experiences = [
    {
      label: "Explore in 3D",
      note: "360° view and zoom",
      href: `/inventory/${vehicle.slug}/explore`,
      icon: Rotate3d,
    },
    {
      label: "Customize Vehicle",
      note: "Paint, wheels and interior",
      href: `/configurator/${vehicle.slug}`,
      icon: Palette,
    },
  ];

  return (
    <div className="border-ivory/10 bg-card border p-6 md:p-7">
      <div className="flex items-center justify-between gap-4">
        <AvailabilityBadge status={vehicle.availability} />
        <p className="text-muted text-xs">Ref. {vehicle.id.toUpperCase()}</p>
      </div>

      <p className="text-muted mt-6 text-[0.6rem] tracking-[0.18em] uppercase">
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
            <dt className="text-muted mt-1 text-[0.6rem] tracking-[0.18em] uppercase">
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
        <Button href={`/test-drive?vehicle=${vehicle.slug}`} className="h-12">
          Book a Test Drive
        </Button>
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
              <span className="tracking-luxe border-gold/40 text-gold shrink-0 border px-2 py-1 text-[0.55rem] font-semibold uppercase">
                Coming soon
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
