import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Rotate3d } from "lucide-react";
import { CompareButton } from "@/components/vehicles/CompareButton";
import { WishlistButton } from "@/components/vehicles/WishlistButton";
import { getCategory } from "@/lib/data/demo";
import { getExplorerModel, vehicleName } from "@/lib/data/vehicles";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types";
import {
  accelerationFigure,
  figureText,
  powerFigure,
} from "@/lib/vehicles/figures";

// One vehicle as a card. Used on the homepage, inventory and wishlist.
export function VehicleCard({
  vehicle,
  sizes,
  imageClassName = "aspect-[4/3]",
  className,
}: {
  vehicle: Vehicle;
  /** Tells the browser how wide the photo is, so it downloads the right size. */
  sizes: string;
  /** Controls the photo's shape, e.g. "aspect-[4/3]". */
  imageClassName?: string;
  className?: string;
}) {
  const name = vehicleName(vehicle);
  const cover = vehicle.images[0];
  const model = getExplorerModel(vehicle);

  return (
    <article className={cn("group bg-card relative flex flex-col", className)}>
      <div className={cn("relative overflow-hidden", imageClassName)}>
        <Image
          src={cover.src}
          alt={cover.alt}
          fill
          sizes={sizes}
          className="ease-luxe object-cover transition-transform duration-[1400ms] group-hover:scale-[1.06]"
        />
        <div
          aria-hidden
          className="from-obsidian/70 absolute inset-0 bg-gradient-to-t via-transparent to-transparent"
        />
        <span className="tracking-luxe bg-obsidian/55 text-ivory absolute top-4 left-4 px-3 py-2 text-[0.65rem] font-medium uppercase backdrop-blur-md">
          {getCategory(vehicle.category).label}
        </span>
        {vehicle.availability !== "Available" && (
          <span className="tracking-luxe border-gold/50 bg-obsidian/70 text-gold absolute bottom-4 left-4 border px-3 py-1.5 text-[0.65rem] font-medium uppercase backdrop-blur-md">
            {vehicle.availability}
          </span>
        )}
        <div className="absolute top-4 right-4 z-10">
          <WishlistButton id={vehicle.id} name={name} />
        </div>
        {/* Opens the 3D Explorer. It says so when the model is a similar car. */}
        {model && (
          <Link
            href={`/inventory/${vehicle.slug}/explore`}
            aria-label={`Explore in 3D: ${model.name}`}
            title={
              model.matchesListing
                ? "Explore this car in 3D"
                : `The 3D model shows a ${model.label}`
            }
            className="tracking-luxe border-ivory/15 bg-obsidian/70 text-ivory hover:border-gold hover:text-gold absolute right-4 bottom-4 z-10 flex items-center gap-2 border px-3 py-1.5 text-[0.65rem] font-medium uppercase backdrop-blur-md transition-colors duration-300"
          >
            <Rotate3d className="size-3.5" strokeWidth={1.5} />
            {model.matchesListing ? "3D view" : "3D · similar model"}
          </Link>
        )}
      </div>

      <div className="flex flex-1 flex-col p-6 md:p-7">
        <div className="flex items-baseline justify-between gap-4">
          <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
            {vehicle.brand}
          </p>
          <p className="text-muted text-xs">{vehicle.year}</p>
        </div>
        <h3 className="text-ivory mt-2 font-serif text-3xl leading-tight font-light">
          {/* The stretched link makes the whole card clickable. */}
          <Link
            href={`/inventory/${vehicle.slug}`}
            className="after:absolute after:inset-0"
          >
            {vehicle.model}
          </Link>
        </h3>

        <dl className="text-muted mt-4 mb-6 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {vehicle.engineShort && (
            <div>
              <dt className="sr-only">Engine</dt>
              <dd>{vehicle.engineShort}</dd>
            </div>
          )}
          <div>
            <dt className="sr-only">Power</dt>
            <dd>{figureText(powerFigure(vehicle))}</dd>
          </div>
          <div>
            <dt className="sr-only">0 to 100 km/h</dt>
            <dd>
              {vehicle.zeroToHundred == null
                ? "0–100: —"
                : `0–100 in ${figureText(accelerationFigure(vehicle))}`}
            </dd>
          </div>
        </dl>

        <div className="border-ivory/10 mt-auto border-t pt-5">
          <p className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
            Demo price
          </p>
          <p className="text-ivory mt-1 font-serif text-2xl">
            {formatPrice(vehicle.price)}
          </p>
        </div>

        <div className="border-ivory/10 mt-5 flex items-center justify-between gap-4 border-t pt-5">
          <CompareButton id={vehicle.id} name={name} />
          <span className="tracking-luxe text-silver group-hover:text-gold flex items-center gap-2 text-[0.65rem] font-semibold uppercase transition-colors duration-300">
            View Details
            <ArrowUpRight
              className="size-4 transition-transform duration-500 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              strokeWidth={1.5}
            />
          </span>
        </div>
      </div>
    </article>
  );
}

// Grey placeholder with the same shape as a card, shown while content loads.
export function VehicleCardSkeleton() {
  return (
    <div aria-hidden className="bg-card flex animate-pulse flex-col">
      <div className="bg-ivory/5 aspect-[4/3]" />
      <div className="flex flex-col gap-4 p-6 md:p-7">
        <div className="bg-ivory/10 h-2.5 w-24" />
        <div className="bg-ivory/10 h-7 w-3/5" />
        <div className="bg-ivory/5 h-2.5 w-4/5" />
        <div className="bg-ivory/5 mt-4 h-px w-full" />
        <div className="bg-ivory/10 h-6 w-32" />
        <div className="bg-ivory/5 h-px w-full" />
        <div className="bg-ivory/5 h-2.5 w-full" />
      </div>
    </div>
  );
}
