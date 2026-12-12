"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { GitCompareArrows, Plus, X } from "lucide-react";
import { CompareRadar } from "@/components/compare/CompareRadar";
import { CompareThreeD } from "@/components/compare/CompareThreeD";
import { VehiclePicker } from "@/components/compare/VehiclePicker";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { useHydrated } from "@/hooks/useHydrated";
import { buildRadar } from "@/lib/compare/radar";
import { getCategory } from "@/lib/data/demo";
import { vehicleName } from "@/lib/data/vehicles";
import { formatPrice } from "@/lib/format";
import { MAX_COMPARE, useCompare } from "@/stores/compare";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types";
import {
  accelerationFigure,
  figureText,
  mileageFigure,
  powerFigure,
  topSpeedFigure,
} from "@/lib/vehicles/figures";

/*
  One line of the comparison.
  "number" and "best" are only given for rows where a leading figure makes
  sense (most power, quickest 0-100 ...). Those get a gold highlight.
*/
type Row = {
  label: string;
  text: (vehicle: Vehicle) => string;
  number?: (vehicle: Vehicle) => number | undefined;
  best?: "highest" | "lowest";
};

const rows: Row[] = [
  {
    label: "Demo price",
    text: (v) => formatPrice(v.price),
    number: (v) => v.price,
    best: "lowest",
  },
  { label: "Brand", text: (v) => v.brand },
  {
    label: "Model year",
    text: (v) => String(v.year),
    number: (v) => v.year,
    best: "highest",
  },
  { label: "Category", text: (v) => getCategory(v.category).label },
  { label: "Engine", text: (v) => v.engineShort || "—" },
  {
    label: "Power",
    text: (v) => figureText(powerFigure(v)),
    number: (v) => v.powerHp ?? undefined,
    best: "highest",
  },
  {
    label: "Torque",
    text: (v) => (v.torqueNm ? `${v.torqueNm} Nm` : "—"),
    number: (v) => v.torqueNm,
    best: "highest",
  },
  {
    label: "0–100 km/h",
    text: (v) => figureText(accelerationFigure(v)),
    number: (v) => v.zeroToHundred ?? undefined,
    best: "lowest",
  },
  {
    label: "Top speed",
    text: (v) => figureText(topSpeedFigure(v)),
    number: (v) => v.topSpeedKmh ?? undefined,
    best: "highest",
  },
  { label: "Fuel type", text: (v) => v.fuelType },
  { label: "Transmission", text: (v) => v.transmissionDetail || "—" },
  { label: "Drivetrain", text: (v) => v.drivetrain || "—" },
  { label: "Body type", text: (v) => v.bodyType },
  {
    label: "Mileage",
    text: (v) => figureText(mileageFigure(v)),
    number: (v) => v.mileageKm ?? undefined,
    best: "lowest",
  },
];

// Phone: the label sits on its own line above the values.
// Desktop: label column on the left, then always three vehicle columns.
const rowGrid =
  "grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-x-3 md:grid-cols-[10rem_repeat(3,minmax(0,1fr))] md:gap-x-6 lg:grid-cols-[12rem_repeat(3,minmax(0,1fr))]";

export function CompareView({ vehicles }: { vehicles: Vehicle[] }) {
  const hydrated = useHydrated(useCompare);
  const ids = useCompare((state) => state.ids);
  const add = useCompare((state) => state.add);
  const remove = useCompare((state) => state.remove);
  const clear = useCompare((state) => state.clear);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [differencesOnly, setDifferencesOnly] = useState(false);

  if (!hydrated) return <CompareSkeleton />;

  const selected = ids
    .map((id) => vehicles.find((vehicle) => vehicle.id === id))
    .filter((vehicle) => vehicle !== undefined);

  const picker = (
    <VehiclePicker
      vehicles={vehicles}
      open={pickerOpen}
      onClose={() => setPickerOpen(false)}
      excludeIds={ids}
      onPick={add}
    />
  );

  if (selected.length === 0) {
    return (
      <Container className="py-20 md:py-28">
        <div className="border-ivory/10 flex flex-col items-center border px-6 py-20 text-center md:py-28">
          <GitCompareArrows className="text-gold size-10" strokeWidth={1} />
          <h2 className="text-ivory mt-7 font-serif text-3xl font-light md:text-5xl">
            Nothing to compare yet
          </h2>
          <p className="text-muted mt-5 max-w-md text-sm leading-relaxed">
            Add up to {MAX_COMPARE} vehicles to see price, performance and
            specification side by side. Your selection is saved in this browser.
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Button onClick={() => setPickerOpen(true)}>
              <Plus className="size-4" strokeWidth={1.8} />
              Add Vehicle
            </Button>
            <Button href="/inventory" variant="outline">
              Explore Cars
            </Button>
          </div>
        </div>
        {picker}
      </Container>
    );
  }

  // Three slots: chosen vehicles first, the rest are "Add vehicle" places.
  const slots: (Vehicle | null)[] = Array.from(
    { length: MAX_COMPARE },
    (_, index) => selected[index] ?? null,
  );
  const hasRoom = selected.length < MAX_COMPARE;
  // On a phone only one empty place is shown, to keep the columns readable.
  const mobileColumns = selected.length + (hasRoom ? 1 : 0);
  const emptyClass = (index: number) =>
    index === selected.length ? "" : "hidden md:block";

  const analysed = rows.map((row) => {
    const texts = selected.map(row.text);
    const differs = new Set(texts).size > 1;

    // Find the leading figure, unless everything is equal.
    let bestValue: number | undefined;
    if (row.number && row.best && differs) {
      const numbers = selected
        .map(row.number)
        .filter((value) => value !== undefined);
      if (numbers.length > 1) {
        bestValue =
          row.best === "highest" ? Math.max(...numbers) : Math.min(...numbers);
      }
    }

    return { row, differs, bestValue };
  });

  const canCompare = selected.length > 1;
  const visibleRows =
    differencesOnly && canCompare
      ? analysed.filter((item) => item.differs)
      : analysed;

  return (
    <Container className="py-12 md:py-16">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <p className="text-muted text-sm">
          <span className="text-ivory font-serif text-2xl">
            {selected.length}
          </span>{" "}
          of {MAX_COMPARE} vehicles selected
        </p>
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          {canCompare && (
            <label className="text-silver flex cursor-pointer items-center gap-3 text-xs">
              <input
                type="checkbox"
                checked={differencesOnly}
                onChange={(event) => setDifferencesOnly(event.target.checked)}
                className="accent-gold size-4"
              />
              Show differences only
            </label>
          )}
          <button
            type="button"
            onClick={clear}
            className="tracking-luxe text-muted hover:text-gold inline-flex min-h-6 items-center text-[0.65rem] font-semibold uppercase transition-colors duration-300"
          >
            Clear comparison
          </button>
          {hasRoom && (
            <Button variant="outline" onClick={() => setPickerOpen(true)}>
              <Plus className="size-4" strokeWidth={1.8} />
              Add Vehicle
            </Button>
          )}
        </div>
      </div>

      {canCompare ? (
        <>
          {/* The shape of the figures, then the cars themselves in 3D. */}
          <ShapeOfFigures selected={selected} catalogue={vehicles} />
          <CompareThreeD
            selected={selected}
            catalogue={vehicles}
            canAdd={hasRoom}
            onAdd={add}
          />
        </>
      ) : (
        <p className="text-muted mt-8 max-w-2xl text-sm leading-relaxed">
          Add a second car to see the two on a radar chart and, where they have
          a 3D model, side by side in 3D.
        </p>
      )}

      <h2 className="text-ivory border-ivory/10 mt-14 border-t pt-12 font-serif text-3xl font-light md:text-4xl">
        Every <em className="text-gold">figure</em>
      </h2>

      <div
        role="table"
        aria-label="Vehicle comparison"
        style={{ "--cols": mobileColumns } as CSSProperties}
        className="mt-8"
      >
        {/* Vehicles */}
        <div role="row" className={cn(rowGrid, "items-stretch pb-8")}>
          <div role="columnheader" className="hidden md:block">
            <span className="sr-only">Specification</span>
          </div>
          {slots.map((vehicle, index) =>
            vehicle ? (
              <div
                key={vehicle.id}
                role="columnheader"
                className="flex min-w-0 flex-col"
              >
                <div className="bg-card relative aspect-[4/3] overflow-hidden">
                  <Image
                    src={vehicle.images[0].src}
                    alt={vehicle.images[0].alt}
                    fill
                    sizes="(min-width: 768px) 28vw, 45vw"
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => remove(vehicle.id)}
                    aria-label={`Remove ${vehicleName(vehicle)} from comparison`}
                    title="Remove"
                    className="border-ivory/20 bg-obsidian/65 text-ivory hover:border-gold hover:text-gold absolute top-2 right-2 flex size-9 items-center justify-center border backdrop-blur-md transition-colors duration-300"
                  >
                    <X className="size-4" strokeWidth={1.5} />
                  </button>
                </div>
                <p className="tracking-luxe text-gold mt-4 truncate text-[0.65rem] font-semibold uppercase">
                  {vehicle.brand}
                </p>
                <Link
                  href={`/inventory/${vehicle.slug}`}
                  className="text-ivory hover:text-gold mt-1 font-serif text-xl leading-tight font-light transition-colors duration-300 md:text-3xl"
                >
                  {vehicle.model}
                </Link>
              </div>
            ) : (
              <div
                key={`empty-${index}`}
                role="columnheader"
                className={cn("min-w-0", emptyClass(index))}
              >
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="group border-ivory/20 text-muted hover:border-gold hover:text-gold flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 border border-dashed transition-colors duration-300"
                >
                  <Plus className="size-6" strokeWidth={1.2} />
                  <span className="tracking-luxe text-[0.65rem] font-semibold uppercase">
                    Add Vehicle
                  </span>
                </button>
              </div>
            ),
          )}
        </div>

        {/* Specification rows */}
        <div role="rowgroup" className="border-ivory/10 border-t">
          {visibleRows.map(({ row, differs, bestValue }) => (
            <div
              key={row.label}
              role="row"
              className={cn(
                rowGrid,
                "border-ivory/10 items-baseline gap-y-2 border-b py-4 md:py-5",
              )}
            >
              <div
                role="rowheader"
                className="text-muted col-span-full flex items-center gap-2.5 text-[0.65rem] tracking-[0.16em] uppercase md:col-span-1 md:text-xs"
              >
                {row.label}
                {canCompare && differs && (
                  <span
                    title="These vehicles differ here"
                    className="bg-gold size-1 shrink-0 rounded-full"
                  >
                    <span className="sr-only">(differs)</span>
                  </span>
                )}
              </div>
              {slots.map((vehicle, index) => {
                if (!vehicle) {
                  return (
                    <div
                      key={`empty-${index}`}
                      role="cell"
                      aria-hidden
                      className={cn("text-muted/40 text-sm", emptyClass(index))}
                    >
                      —
                    </div>
                  );
                }
                const isBest =
                  bestValue !== undefined &&
                  row.number?.(vehicle) === bestValue;
                return (
                  <div
                    key={vehicle.id}
                    role="cell"
                    className={cn(
                      "min-w-0 text-sm leading-snug break-words md:text-base",
                      isBest
                        ? "text-gold font-semibold"
                        : canCompare && !differs
                          ? "text-silver/70"
                          : "text-ivory",
                    )}
                  >
                    {row.text(vehicle)}
                    {isBest && <span className="sr-only"> (leading)</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Links to each vehicle */}
        <div role="row" className={cn(rowGrid, "pt-7")}>
          <div role="cell" className="hidden md:block" />
          {slots.map((vehicle, index) =>
            vehicle ? (
              <div key={vehicle.id} role="cell" className="min-w-0">
                <Button
                  href={`/inventory/${vehicle.slug}`}
                  variant="outline"
                  className="w-full px-2"
                >
                  <span className="hidden sm:inline">View&nbsp;</span>Details
                </Button>
              </div>
            ) : (
              <div
                key={`empty-${index}`}
                role="cell"
                className={emptyClass(index)}
              />
            ),
          )}
        </div>
      </div>

      {visibleRows.length === 0 && (
        <p className="text-muted mt-8 text-sm">
          These vehicles match on every listed specification.
        </p>
      )}

      <p className="text-muted/80 mt-12 max-w-3xl text-xs leading-relaxed">
        {canCompare && (
          <>
            <span className="text-gold font-semibold">Gold</span> marks the
            leading figure in a row, and a gold dot marks rows where the
            vehicles differ.{" "}
          </>
        )}
        These are demonstration listings. Prices and mileage are illustrative
        and are not offers of sale. Specifications are indicative and have not
        been verified against manufacturer data.
      </p>

      {picker}
    </Container>
  );
}

/** The radar chart, with its heading. */
function ShapeOfFigures({
  selected,
  catalogue,
}: {
  selected: Vehicle[];
  catalogue: Vehicle[];
}) {
  const radar = buildRadar(selected, catalogue);
  return (
    <section
      aria-labelledby="compare-radar-heading"
      className="border-ivory/10 mt-14 border-t pt-12"
    >
      <h2
        id="compare-radar-heading"
        className="text-ivory font-serif text-3xl font-light md:text-4xl"
      >
        The shape of the <em className="text-gold">figures</em>
      </h2>
      <p className="text-muted mt-4 max-w-2xl text-sm leading-relaxed">
        Each corner is one figure from the listings, as a share of the best on
        AUTOVÉRA. A bigger shape is a stronger car on those figures. These are
        demonstration figures and have not been verified.
      </p>
      <div className="mt-8">
        {radar.drawable ? (
          <CompareRadar radar={radar} />
        ) : (
          <p className="text-muted max-w-2xl text-sm leading-relaxed">
            These cars do not have enough figures in common to draw a chart (it
            needs at least three).
            {radar.left.length > 0 &&
              ` Left out: ${radar.left.map((item) => `${item.label} (${item.why})`).join("; ")}.`}
          </p>
        )}
      </div>
    </section>
  );
}

function CompareSkeleton() {
  return (
    <Container className="py-12 md:py-16">
      <div
        aria-busy="true"
        aria-label="Loading comparison"
        className="animate-pulse"
      >
        <div className="bg-ivory/10 h-8 w-56" />
        <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-[10rem_repeat(3,minmax(0,1fr))] md:gap-6 lg:grid-cols-[12rem_repeat(3,minmax(0,1fr))]">
          <div className="hidden md:block" />
          <div className="bg-ivory/5 aspect-[4/3]" />
          <div className="bg-ivory/5 aspect-[4/3]" />
          <div className="bg-ivory/5 hidden aspect-[4/3] md:block" />
        </div>
        <div className="mt-8 flex flex-col gap-5">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="bg-ivory/5 h-5 w-full" />
          ))}
        </div>
      </div>
    </Container>
  );
}
