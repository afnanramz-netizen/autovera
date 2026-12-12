import Image from "next/image";
import { CarFront } from "lucide-react";
import { AvailabilityPill } from "@/components/admin/ui";
import { CATEGORY_LABEL } from "@/lib/admin/labels";
import { formatNumber, formatPrice } from "@/lib/admin/format";
import { parseLines } from "@/lib/admin/vehicle-form";
import type { VehicleFormValues } from "@/lib/validation/admin";

/*
  How a listing will look, drawn from what is in the form right now, before
  anything is saved. "Card" is the small tile (as in an inventory list);
  "page" is a fuller view with the facts and the description.

  This is a preview inside the Command Center. There is no draft or
  unpublished state in the database: a listing saved here is on the public
  pages straight away, as long as it has a photograph.
*/

const num = (value: string) => {
  const cleaned = value.replace(/[,\s]/g, "");
  return cleaned !== "" && Number.isFinite(Number(cleaned))
    ? Number(cleaned)
    : null;
};

export function ListingPreview({
  values,
  brand,
  cover,
  variant = "card",
}: {
  values: VehicleFormValues;
  brand: string;
  cover: { src: string; alt: string } | null;
  variant?: "card" | "page";
}) {
  const price = num(values.price);
  const power = num(values.horsepower);
  const torque = num(values.torque);
  const top = num(values.topSpeed);
  const facts: Array<[string, string]> = [
    ["Year", values.year || "—"],
    ["Power", power ? `${formatNumber(power)} hp` : "—"],
    ["Torque", torque ? `${formatNumber(torque)} Nm` : "—"],
    ["Top speed", top ? `${formatNumber(top)} km/h` : "—"],
    ["0–100 km/h", values.acceleration ? `${values.acceleration} s` : "—"],
    ["Fuel", values.fuelType],
    ["Transmission", values.transmission],
    ["Body", values.bodyType],
  ];
  const features = parseLines(values.features);

  const image = (
    <div
      className={`bg-charcoal relative overflow-hidden ${variant === "page" ? "aspect-[16/8]" : "aspect-[16/10]"}`}
    >
      {cover ? (
        <Image
          src={cover.src}
          alt=""
          fill
          sizes="(min-width: 1024px) 40rem, 100vw"
          className="object-cover"
        />
      ) : (
        <span className="text-muted/50 absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs">
          <CarFront className="size-7" strokeWidth={1.1} />
          No photograph yet
        </span>
      )}
      <div className="absolute top-3 left-3">
        <AvailabilityPill status={values.availability} />
      </div>
    </div>
  );

  return (
    <article className="border-ivory/10 bg-charcoal border">
      {image}
      <div className="p-5 md:p-6">
        <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
          {brand || "Brand"} ·{" "}
          {CATEGORY_LABEL[values.category] ?? values.category}
        </p>
        <h3 className="text-ivory mt-2 font-serif text-3xl leading-tight font-light">
          {values.name.trim() || "Model name"}
        </h3>
        {values.tagline && (
          <p className="text-silver mt-2 text-sm leading-relaxed">
            {values.tagline}
          </p>
        )}
        <p className="text-ivory mt-4 font-serif text-2xl tabular-nums">
          {price !== null ? formatPrice(price) : "Price"}
          <span className="text-muted ml-2 font-sans text-[0.65rem] tracking-[0.16em] uppercase">
            Demo price
          </span>
        </p>
        {variant === "page" && (
          <>
            <dl className="border-ivory/10 mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t pt-6 sm:grid-cols-4">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
                    {label}
                  </dt>
                  <dd className="text-ivory mt-1 text-sm">{value}</dd>
                </div>
              ))}
            </dl>
            {values.description.trim() && (
              <p className="text-silver mt-6 text-sm leading-relaxed break-words whitespace-pre-line">
                {values.description.trim()}
              </p>
            )}
            {features.length > 0 && (
              <ul className="mt-6 grid gap-2 sm:grid-cols-2">
                {features.map((feature, index) => (
                  <li
                    key={`${feature}-${index}`}
                    className="text-silver flex gap-3 text-sm"
                  >
                    <span
                      aria-hidden
                      className="bg-gold mt-2 size-1 shrink-0 rounded-full"
                    />
                    {feature}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </article>
  );
}
