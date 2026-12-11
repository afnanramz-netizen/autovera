"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { formatPrice } from "@/lib/format";
import {
  filterGroupTitles,
  listFilterKeys,
  type FilterOption,
  type Filters,
  type ListFilterKey,
} from "@/lib/vehicles/filters";
import { cn } from "@/lib/utils";

const pricePresets = [
  { label: "Under $150k", min: null, max: 150000 },
  { label: "$150k – $250k", min: 150000, max: 250000 },
  { label: "$250k – $1M", min: 250000, max: 1000000 },
  { label: "Over $1M", min: 1000000, max: null },
];

// "float-left w-full" makes the <legend> behave like a normal heading, so the
// spacing above and below it is the same in every group.
const groupTitleClass =
  "tracking-luxe text-ivory float-left w-full text-[0.65rem] font-semibold uppercase";

/*
  The list of filter controls.
  It is rendered twice: in the desktop sidebar and inside the mobile drawer.
  It holds no data of its own; the parent owns the filters and passes them in.
*/
export function FilterPanel({
  idPrefix,
  filters,
  options,
  onToggle,
  onPriceChange,
}: {
  /** Keeps input ids unique between the sidebar and the drawer. */
  idPrefix: string;
  filters: Filters;
  options: Record<ListFilterKey, FilterOption[]>;
  onToggle: (key: ListFilterKey, value: string) => void;
  onPriceChange: (min: number | null, max: number | null) => void;
}) {
  return (
    <div className="divide-ivory/10 flex flex-col divide-y">
      {listFilterKeys.map((key) => (
        <fieldset key={key} className="py-7 first:pt-0">
          <legend className={groupTitleClass}>{filterGroupTitles[key]}</legend>
          <div
            className={cn(
              "clear-both gap-x-4 gap-y-3.5 pt-5",
              key === "year" ? "grid grid-cols-2" : "flex flex-col",
            )}
          >
            {options[key].map((option) => {
              const checked = filters[key].includes(option.value);
              return (
                <label
                  key={option.value}
                  className="group flex cursor-pointer items-center gap-3"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggle(key, option.value)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "peer-focus-visible:outline-gold flex size-4.5 shrink-0 items-center justify-center border transition-colors duration-200 peer-focus-visible:outline peer-focus-visible:outline-offset-2",
                      checked
                        ? "border-gold bg-gold text-obsidian"
                        : "border-ivory/30 group-hover:border-gold",
                    )}
                  >
                    {checked && <Check className="size-3" strokeWidth={3} />}
                  </span>
                  <span
                    className={cn(
                      "flex-1 text-sm transition-colors duration-200",
                      checked
                        ? "text-ivory"
                        : "text-silver group-hover:text-ivory",
                    )}
                  >
                    {option.label}
                  </span>
                  <span className="text-muted/70 text-xs tabular-nums">
                    {option.count}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      {/* The key resets the typed values whenever the price filter changes
          from outside, for example after "Clear all". */}
      <PriceFilter
        key={`${filters.minPrice}-${filters.maxPrice}`}
        idPrefix={idPrefix}
        min={filters.minPrice}
        max={filters.maxPrice}
        onChange={onPriceChange}
      />
    </div>
  );
}

function PriceFilter({
  idPrefix,
  min,
  max,
  onChange,
}: {
  idPrefix: string;
  min: number | null;
  max: number | null;
  onChange: (min: number | null, max: number | null) => void;
}) {
  const [minText, setMinText] = useState(min === null ? "" : String(min));
  const [maxText, setMaxText] = useState(max === null ? "" : String(max));

  const toNumber = (text: string) => {
    const digits = text.replace(/[^\d]/g, "");
    return digits ? Number(digits) : null;
  };

  // Applied when the visitor leaves the field or presses Enter, so the list
  // does not jump around while a number is still being typed.
  const apply = () => {
    const nextMin = toNumber(minText);
    const nextMax = toNumber(maxText);
    if (nextMin !== min || nextMax !== max) onChange(nextMin, nextMax);
  };

  const inputClass =
    "border-ivory/20 text-ivory placeholder:text-muted/60 focus:border-gold h-11 w-full min-w-0 border bg-transparent px-3 text-sm outline-none transition-colors duration-200";

  return (
    <fieldset className="py-7 last:pb-0">
      <legend className={groupTitleClass}>Demo price (USD)</legend>
      <form
        className="clear-both flex items-center gap-3 pt-5"
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
      >
        <label htmlFor={`${idPrefix}-min-price`} className="sr-only">
          Minimum price
        </label>
        <input
          id={`${idPrefix}-min-price`}
          inputMode="numeric"
          placeholder="Min"
          value={minText}
          onChange={(event) => setMinText(event.target.value)}
          onBlur={apply}
          className={inputClass}
        />
        <span aria-hidden className="text-muted">
          –
        </span>
        <label htmlFor={`${idPrefix}-max-price`} className="sr-only">
          Maximum price
        </label>
        <input
          id={`${idPrefix}-max-price`}
          inputMode="numeric"
          placeholder="Max"
          value={maxText}
          onChange={(event) => setMaxText(event.target.value)}
          onBlur={apply}
          className={inputClass}
        />
        {/* Lets the Enter key submit the form. */}
        <button type="submit" className="sr-only">
          Apply price
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {pricePresets.map((preset) => {
          const active = preset.min === min && preset.max === max;
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() =>
                active ? onChange(null, null) : onChange(preset.min, preset.max)
              }
              className={cn(
                "border px-3 py-2 text-xs transition-colors duration-200",
                active
                  ? "border-gold bg-gold/10 text-gold"
                  : "border-ivory/15 text-silver hover:border-gold hover:text-gold",
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      {(min !== null || max !== null) && (
        <p className="text-muted mt-4 text-xs">
          Showing {min !== null ? `from ${formatPrice(min)}` : "any price"}
          {max !== null ? ` up to ${formatPrice(max)}` : ""}.
        </p>
      )}
    </fieldset>
  );
}
