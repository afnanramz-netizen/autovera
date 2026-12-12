"use client";

import Image from "next/image";
import { useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { Overlay } from "@/components/ui/Overlay";
import { formatPrice, normalizeText } from "@/lib/format";
import type { Vehicle } from "@/types";

// Pop-up list for choosing a vehicle to add to the comparison.
export function VehiclePicker({
  vehicles,
  open,
  onClose,
  excludeIds,
  onPick,
}: {
  /** The catalogue to choose from. */
  vehicles: Vehicle[];
  open: boolean;
  onClose: () => void;
  /** Vehicles already in the comparison are left out of the list. */
  excludeIds: string[];
  onPick: (id: string) => void;
}) {
  const [query, setQuery] = useState("");

  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  const choices = vehicles.filter((vehicle) => {
    if (excludeIds.includes(vehicle.id)) return false;
    const text = normalizeText(
      `${vehicle.brand} ${vehicle.model} ${vehicle.year}`,
    );
    return words.every((word) => text.includes(word));
  });

  const close = () => {
    setQuery("");
    onClose();
  };

  return (
    <Overlay open={open} onClose={close} label="Add a vehicle to compare">
      <div className="border-ivory/10 flex shrink-0 items-center justify-between border-b px-6 py-5">
        <h2 className="text-ivory font-serif text-3xl font-light">
          Add a vehicle
        </h2>
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="text-ivory hover:text-gold -mr-2 flex size-10 items-center justify-center transition-colors duration-300"
        >
          <X className="size-6" strokeWidth={1.4} />
        </button>
      </div>

      <div className="border-ivory/10 flex shrink-0 items-center gap-3 border-b px-6 py-4">
        <Search className="text-gold size-4 shrink-0" strokeWidth={1.5} />
        <label htmlFor="compare-search" className="sr-only">
          Search vehicles
        </label>
        <input
          id="compare-search"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by brand or model"
          className="text-ivory placeholder:text-muted/70 w-full min-w-0 bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:hidden"
        />
      </div>

      <ul className="divide-ivory/10 min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
        {choices.map((vehicle) => (
          <li key={vehicle.id}>
            <button
              type="button"
              onClick={() => {
                onPick(vehicle.id);
                close();
              }}
              className="group hover:bg-ivory/5 flex w-full items-center gap-4 px-6 py-3.5 text-left transition-colors duration-200"
            >
              <span className="relative block h-14 w-20 shrink-0 overflow-hidden">
                <Image
                  src={vehicle.images[0].src}
                  alt=""
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="tracking-luxe text-gold block text-[0.65rem] font-semibold uppercase">
                  {vehicle.brand}
                </span>
                <span className="text-ivory block truncate font-serif text-xl font-light">
                  {vehicle.model}
                </span>
                <span className="text-muted block text-xs">
                  {vehicle.year} · {formatPrice(vehicle.price)} demo price
                </span>
              </span>
              <Plus
                className="text-muted group-hover:text-gold size-5 shrink-0 transition-colors duration-200"
                strokeWidth={1.4}
              />
            </button>
          </li>
        ))}
        {choices.length === 0 && (
          <li className="text-muted px-6 py-12 text-center text-sm">
            No vehicles found. Try a different search.
          </li>
        )}
      </ul>
    </Overlay>
  );
}
