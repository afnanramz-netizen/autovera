"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  ChevronDown,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { FilterPanel } from "@/components/inventory/FilterPanel";
import { Button } from "@/components/ui/Button";
import { Overlay } from "@/components/ui/Overlay";
import {
  VehicleCard,
  VehicleCardSkeleton,
} from "@/components/vehicles/VehicleCard";
import { formatPrice } from "@/lib/format";
import type { Vehicle } from "@/types";
import {
  applyFilters,
  buildFilterOptions,
  countActiveFilters,
  emptyFilters,
  listFilterKeys,
  parseFilters,
  sortOptions,
  toQueryString,
  type Filters,
  type ListFilterKey,
  type SortKey,
} from "@/lib/vehicles/filters";

/** How many vehicles are shown before "Load More" is needed. */
const PAGE_SIZE = 12;

const gridClass =
  "grid gap-6 sm:grid-cols-2 min-[90rem]:grid-cols-3 min-[90rem]:gap-7";
const cardSizes =
  "(min-width: 1440px) 26vw, (min-width: 1024px) 36vw, (min-width: 640px) 46vw, 92vw";
const wideContainer = "mx-auto w-full max-w-[96rem] px-6 md:px-10";

/*
  How the filters work, in plain words:
  the page address (URL) is the single place where the chosen filters live,
  for example /inventory?brand=porsche&sort=price-asc.
  - Ticking a box rewrites the address (without reloading the page).
  - This component reads the address and shows the matching vehicles.
  That is why a filtered view can be bookmarked, shared or reached from a
  homepage category card.
*/
export function InventoryExplorer({ vehicles }: { vehicles: Vehicle[] }) {
  // The filter lists are drawn from the listings being shown, so a brand or
  // a model year added in the admin pages gets its own checkbox.
  const filterOptions = useMemo(() => buildFilterOptions(vehicles), [vehicles]);
  const searchParams = useSearchParams();
  const queryKey = searchParams.toString();

  const filters = useMemo(
    () => parseFilters(new URLSearchParams(queryKey)),
    [queryKey],
  );
  const results = useMemo(
    () => applyFilters(vehicles, filters),
    [vehicles, filters],
  );
  const activeCount = countActiveFilters(filters);

  const [drawerOpen, setDrawerOpen] = useState(false);

  // "Load More": remember how many are shown for the current set of filters.
  // When the filters change, the key no longer matches and it resets by itself.
  const [shown, setShown] = useState({ key: queryKey, count: PAGE_SIZE });
  const visibleCount = shown.key === queryKey ? shown.count : PAGE_SIZE;
  const visible = results.slice(0, visibleCount);
  const remaining = results.length - visible.length;

  const searchInput = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<number | undefined>(undefined);

  // Every change starts from the real, current address and rewrites it.
  const commit = (change: (current: Filters) => Filters) => {
    window.clearTimeout(searchTimer.current);
    const current = parseFilters(new URLSearchParams(window.location.search));
    current.q = searchInput.current?.value ?? current.q;

    const query = toQueryString(change(current));
    window.history.replaceState(
      null,
      "",
      query ? `?${query}` : window.location.pathname,
    );
  };

  // Wait until typing pauses before searching, so the list does not flicker.
  const onSearchInput = () => {
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => commit((f) => f), 220);
  };

  const setSearchText = (text: string) => {
    if (searchInput.current) searchInput.current.value = text;
  };

  // If the address changes from outside (for example the "Explore Cars" link),
  // bring the search box back in step with it.
  useEffect(() => {
    const input = searchInput.current;
    if (!input || document.activeElement === input) return;
    if (input.value.trim() !== filters.q.trim()) input.value = filters.q;
  }, [filters.q]);

  useEffect(() => () => window.clearTimeout(searchTimer.current), []);

  const toggle = (key: ListFilterKey, value: string) =>
    commit((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((item) => item !== value)
        : [...current[key], value],
    }));

  const setPrice = (minPrice: number | null, maxPrice: number | null) =>
    commit((current) => ({ ...current, minPrice, maxPrice }));

  const setSort = (sort: SortKey) =>
    commit((current) => ({ ...current, sort }));

  const clearSearch = () => {
    setSearchText("");
    commit((current) => current);
  };

  const clearAll = () => {
    setSearchText("");
    commit((current) => ({ ...emptyFilters, sort: current.sort }));
  };

  // Small removable labels for everything that is currently filtering the list.
  // Each chip only describes what it stands for; removeChip() does the work.
  type Chip = { id: string; label: string } & (
    | { kind: "search" | "minPrice" | "maxPrice" }
    | { kind: "option"; group: ListFilterKey; value: string }
  );

  const chips: Chip[] = [];
  if (filters.q.trim()) {
    chips.push({ id: "q", kind: "search", label: `“${filters.q.trim()}”` });
  }
  for (const group of listFilterKeys) {
    for (const value of filters[group]) {
      const option = filterOptions[group].find((item) => item.value === value);
      chips.push({
        id: `${group}-${value}`,
        kind: "option",
        group,
        value,
        label: option?.label ?? value,
      });
    }
  }
  if (filters.minPrice !== null) {
    chips.push({
      id: "min",
      kind: "minPrice",
      label: `From ${formatPrice(filters.minPrice)}`,
    });
  }
  if (filters.maxPrice !== null) {
    chips.push({
      id: "max",
      kind: "maxPrice",
      label: `Up to ${formatPrice(filters.maxPrice)}`,
    });
  }

  const removeChip = (chip: Chip) => {
    if (chip.kind === "search") clearSearch();
    else if (chip.kind === "option") toggle(chip.group, chip.value);
    else if (chip.kind === "minPrice") setPrice(null, filters.maxPrice);
    else setPrice(filters.minPrice, null);
  };

  const vehicleWord = results.length === 1 ? "vehicle" : "vehicles";

  return (
    <section
      aria-label="Vehicle inventory"
      className={`${wideContainer} pt-10 pb-24 md:pt-14 md:pb-32`}
    >
      {/* Search */}
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          commit((current) => current);
        }}
        className="border-ivory/15 focus-within:border-gold flex items-center gap-4 border-b pb-4 transition-colors duration-300"
      >
        <Search className="text-gold size-5 shrink-0" strokeWidth={1.4} />
        <label htmlFor="inventory-search" className="sr-only">
          Search by brand or model
        </label>
        <input
          ref={searchInput}
          id="inventory-search"
          type="search"
          autoComplete="off"
          defaultValue={filters.q}
          onInput={onSearchInput}
          placeholder="Search by brand or model, e.g. Porsche 911"
          className="text-ivory placeholder:text-muted/70 w-full min-w-0 bg-transparent font-serif text-xl font-light outline-none md:text-2xl [&::-webkit-search-cancel-button]:hidden"
        />
        {filters.q.trim() && (
          <button
            type="button"
            onClick={clearSearch}
            aria-label="Clear search"
            className="text-muted hover:text-ivory shrink-0 transition-colors duration-300"
          >
            <X className="size-5" strokeWidth={1.4} />
          </button>
        )}
      </form>

      <div className="mt-10 flex gap-10 xl:gap-14">
        {/* Desktop filter sidebar */}
        <aside
          aria-label="Filters"
          data-lenis-prevent
          className="sticky top-28 hidden max-h-[calc(100dvh-9rem)] w-64 shrink-0 [scrollbar-width:thin] [scrollbar-color:rgba(245,245,242,0.15)_transparent] self-start overflow-y-auto overscroll-contain pr-5 lg:block"
        >
          <div className="mb-7 flex items-center justify-between">
            <h2 className="text-ivory font-serif text-2xl font-light">
              Filters
            </h2>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={clearAll}
                className="tracking-luxe text-gold hover:text-gold-soft text-[0.65rem] font-semibold uppercase transition-colors duration-300"
              >
                Clear all
              </button>
            )}
          </div>
          <FilterPanel
            idPrefix="sidebar"
            filters={filters}
            options={filterOptions}
            onToggle={toggle}
            onPriceChange={setPrice}
          />
        </aside>

        <div className="min-w-0 flex-1">
          {/* Toolbar: result count, mobile filter button, sort */}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <p aria-live="polite" className="text-muted text-sm">
              <span className="text-ivory font-serif text-2xl">
                {results.length}
              </span>{" "}
              {activeCount > 0
                ? `of ${vehicles.length} vehicles match`
                : `${vehicleWord} available`}
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="tracking-luxe border-ivory/20 text-ivory hover:border-gold hover:text-gold flex h-11 items-center gap-2.5 border px-4 text-[0.65rem] font-semibold uppercase transition-colors duration-300 lg:hidden"
              >
                <SlidersHorizontal className="size-4" strokeWidth={1.5} />
                Filters
                {activeCount > 0 && (
                  <span className="bg-gold text-obsidian flex size-5 items-center justify-center text-[0.65rem]">
                    {activeCount}
                  </span>
                )}
              </button>

              <div className="relative">
                <label htmlFor="inventory-sort" className="sr-only">
                  Sort vehicles
                </label>
                <select
                  id="inventory-sort"
                  value={filters.sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                  className="border-ivory/20 text-ivory hover:border-gold focus:border-gold h-11 max-w-[11.5rem] cursor-pointer appearance-none truncate border bg-transparent pr-10 pl-4 text-xs transition-colors duration-300 outline-none sm:max-w-none"
                >
                  {sortOptions.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                      className="bg-charcoal text-ivory"
                    >
                      {option.value === "featured"
                        ? "Sort: Featured"
                        : option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden
                  className="text-gold pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2"
                  strokeWidth={1.5}
                />
              </div>
            </div>
          </div>

          {/* Active filters */}
          {chips.length > 0 && (
            <ul className="mt-6 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <li key={chip.id}>
                  <button
                    type="button"
                    onClick={() => removeChip(chip)}
                    aria-label={`Remove filter ${chip.label}`}
                    className="border-gold/40 bg-gold/5 text-ivory hover:border-gold flex items-center gap-2 border py-1.5 pr-2 pl-3 text-xs transition-colors duration-300"
                  >
                    {chip.label}
                    <X className="text-gold size-3.5" strokeWidth={1.5} />
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={clearAll}
                  className="tracking-luxe text-muted hover:text-gold px-2 py-1.5 text-[0.65rem] font-semibold uppercase transition-colors duration-300"
                >
                  Clear all filters
                </button>
              </li>
            </ul>
          )}

          {/* Results */}
          {results.length > 0 ? (
            <>
              <div className={`${gridClass} mt-8`}>
                {visible.map((vehicle, index) => (
                  <motion.div
                    key={vehicle.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.6,
                      delay: 0.05 * (index % PAGE_SIZE),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex"
                  >
                    <VehicleCard
                      vehicle={vehicle}
                      sizes={cardSizes}
                      className="w-full"
                    />
                  </motion.div>
                ))}
              </div>

              <div className="mt-14 flex flex-col items-center gap-5">
                <p className="text-muted text-xs tracking-[0.18em] uppercase">
                  Showing {visible.length} of {results.length}
                </p>
                <div
                  aria-hidden
                  className="bg-ivory/10 relative h-px w-48 overflow-hidden"
                >
                  <div
                    className="bg-gold ease-luxe absolute inset-y-0 left-0 transition-[width] duration-700"
                    style={{
                      width: `${(visible.length / results.length) * 100}%`,
                    }}
                  />
                </div>
                {remaining > 0 && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={() =>
                      setShown({
                        key: queryKey,
                        count: visibleCount + PAGE_SIZE,
                      })
                    }
                  >
                    Load More
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="border-ivory/10 mt-8 flex flex-col items-center border px-6 py-20 text-center md:py-28">
              <SearchX className="text-gold size-9" strokeWidth={1.1} />
              <h2 className="text-ivory mt-7 font-serif text-3xl font-light md:text-4xl">
                No vehicles match your selection
              </h2>
              <p className="text-muted mt-4 max-w-md text-sm leading-relaxed">
                Try removing a filter, widening the price range or searching for
                a different marque. The collection is updated regularly.
              </p>
              <Button className="mt-9" onClick={clearAll}>
                Clear All Filters
              </Button>
            </div>
          )}

          <p className="text-muted/80 border-ivory/10 mt-16 border-t pt-6 text-xs leading-relaxed">
            Demonstration marketplace. Every vehicle shown is a demonstration
            listing: prices and mileage are illustrative and are not offers of
            sale. Specifications are indicative and have not been verified
            against manufacturer data, and photographs may show a different
            trim, colour or model year.
          </p>
        </div>
      </div>

      {/* Mobile filter drawer */}
      <Overlay
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        label="Filters"
        variant="drawer"
      >
        <div className="border-ivory/10 flex h-20 shrink-0 items-center justify-between border-b px-6">
          <h2 className="text-ivory font-serif text-3xl font-light">Filters</h2>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close filters"
            className="text-ivory hover:text-gold -mr-2 flex size-10 items-center justify-center transition-colors duration-300"
          >
            <X className="size-6" strokeWidth={1.4} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-8">
          <FilterPanel
            idPrefix="drawer"
            filters={filters}
            options={filterOptions}
            onToggle={toggle}
            onPriceChange={setPrice}
          />
        </div>
        <div className="border-ivory/10 bg-charcoal flex shrink-0 gap-3 border-t p-4">
          <Button
            variant="outline"
            className="flex-1 px-3"
            disabled={activeCount === 0}
            onClick={clearAll}
          >
            Clear all
          </Button>
          <Button
            className="flex-[1.6] px-3"
            onClick={() => setDrawerOpen(false)}
          >
            Show {results.length} {vehicleWord}
          </Button>
        </div>
      </Overlay>
    </section>
  );
}

// Shown for a moment while the inventory loads.
export function InventorySkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading vehicles"
      className={`${wideContainer} pt-10 pb-24 md:pt-14 md:pb-32`}
    >
      <div className="border-ivory/15 flex items-center gap-4 border-b pb-4">
        <div className="bg-ivory/10 h-8 w-72 max-w-full animate-pulse" />
      </div>
      <div className="mt-10 flex gap-10 xl:gap-14">
        <div
          aria-hidden
          className="hidden w-64 shrink-0 animate-pulse flex-col gap-5 lg:flex"
        >
          <div className="bg-ivory/10 h-7 w-24" />
          {Array.from({ length: 9 }, (_, index) => (
            <div key={index} className="bg-ivory/5 h-4 w-full" />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="bg-ivory/10 h-8 w-48 animate-pulse" />
          <div className={`${gridClass} mt-8`}>
            {Array.from({ length: PAGE_SIZE }, (_, index) => (
              <VehicleCardSkeleton key={index} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
