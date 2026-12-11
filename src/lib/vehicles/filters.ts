import { categories } from "@/lib/data/demo";
import { normalizeText, slugify } from "@/lib/format";
import type { Vehicle } from "@/types";

/*
  Pure search, filter and sort logic for the inventory.
  "Pure" means: data in, data out, no React and no browser APIs.
  That makes it easy to test and easy to move to the server later.
*/

export type SortKey = "featured" | "price-asc" | "price-desc" | "newest";

export const sortOptions: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "newest", label: "Newest model year" },
];

/** The filters that hold a list of ticked values. */
export const listFilterKeys = [
  "brand",
  "category",
  "body",
  "fuel",
  "transmission",
  "year",
] as const;

export type ListFilterKey = (typeof listFilterKeys)[number];

export type Filters = Record<ListFilterKey, string[]> & {
  q: string;
  minPrice: number | null;
  maxPrice: number | null;
  sort: SortKey;
};

export const emptyFilters: Filters = {
  q: "",
  brand: [],
  category: [],
  body: [],
  fuel: [],
  transmission: [],
  year: [],
  minPrice: null,
  maxPrice: null,
  sort: "featured",
};

/** How each list filter reads its value from a vehicle (as a URL-safe slug). */
const accessors: Record<ListFilterKey, (vehicle: Vehicle) => string> = {
  brand: (vehicle) => vehicle.brandSlug,
  category: (vehicle) => vehicle.category,
  body: (vehicle) => slugify(vehicle.bodyType),
  fuel: (vehicle) => slugify(vehicle.fuelType),
  transmission: (vehicle) => slugify(vehicle.transmission),
  year: (vehicle) => String(vehicle.year),
};

/** Human-readable name for a filter value, e.g. "mild-hybrid" -> "Mild Hybrid". */
const labels: Record<ListFilterKey, (vehicle: Vehicle) => string> = {
  brand: (vehicle) => vehicle.brand,
  category: (vehicle) =>
    categories.find((category) => category.slug === vehicle.category)?.name ??
    vehicle.category,
  body: (vehicle) => vehicle.bodyType,
  fuel: (vehicle) => vehicle.fuelType,
  transmission: (vehicle) => vehicle.transmission,
  year: (vehicle) => String(vehicle.year),
};

export const filterGroupTitles: Record<ListFilterKey, string> = {
  brand: "Brand",
  category: "Category",
  body: "Body type",
  fuel: "Fuel type",
  transmission: "Transmission",
  year: "Model year",
};

export type FilterOption = { value: string; label: string; count: number };

/** Builds the tick-box options for every filter from the vehicles themselves. */
export function buildFilterOptions(
  list: Vehicle[],
): Record<ListFilterKey, FilterOption[]> {
  const result = {} as Record<ListFilterKey, FilterOption[]>;

  for (const key of listFilterKeys) {
    const options = new Map<string, FilterOption>();
    for (const vehicle of list) {
      const value = accessors[key](vehicle);
      const existing = options.get(value);
      if (existing) existing.count += 1;
      else options.set(value, { value, label: labels[key](vehicle), count: 1 });
    }
    result[key] = [...options.values()].sort((a, b) =>
      key === "year"
        ? Number(b.value) - Number(a.value)
        : a.label.localeCompare(b.label),
    );
  }

  return result;
}

/* ---------- URL <-> filters ---------- */

function parsePrice(value: string | null) {
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function parseFilters(params: {
  get(name: string): string | null;
}): Filters {
  const filters: Filters = { ...emptyFilters };

  for (const key of listFilterKeys) {
    filters[key] = (params.get(key) ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  }

  filters.q = params.get("q") ?? "";
  filters.minPrice = parsePrice(params.get("minPrice"));
  filters.maxPrice = parsePrice(params.get("maxPrice"));

  const sort = params.get("sort");
  filters.sort = sortOptions.some((option) => option.value === sort)
    ? (sort as SortKey)
    : "featured";

  return filters;
}

export function toQueryString(filters: Filters) {
  const params = new URLSearchParams();

  if (filters.q.trim()) params.set("q", filters.q.trim());
  for (const key of listFilterKeys) {
    if (filters[key].length) params.set(key, filters[key].join(","));
  }
  if (filters.minPrice !== null)
    params.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== null)
    params.set("maxPrice", String(filters.maxPrice));
  if (filters.sort !== "featured") params.set("sort", filters.sort);

  // Keep commas readable: brand=porsche,ferrari instead of porsche%2Cferrari.
  return params.toString().replace(/%2C/g, ",");
}

/* ---------- Filtering and sorting ---------- */

export function applyFilters(list: Vehicle[], filters: Filters) {
  const words = normalizeText(filters.q).split(/\s+/).filter(Boolean);

  const matches = list.filter((vehicle) => {
    // Search: every typed word must appear in the brand, model or category.
    if (words.length) {
      const haystack = normalizeText(
        `${vehicle.brand} ${vehicle.model} ${vehicle.year} ${labels.category(vehicle)}`,
      );
      if (!words.every((word) => haystack.includes(word))) return false;
    }

    // Tick-box filters: inside one group any ticked value may match (OR),
    // and every group that has ticks must match (AND).
    for (const key of listFilterKeys) {
      const selected = filters[key];
      if (selected.length && !selected.includes(accessors[key](vehicle))) {
        return false;
      }
    }

    if (filters.minPrice !== null && vehicle.price < filters.minPrice)
      return false;
    if (filters.maxPrice !== null && vehicle.price > filters.maxPrice)
      return false;

    return true;
  });

  return sortVehicles(matches, filters.sort);
}

export function sortVehicles(list: Vehicle[], sort: SortKey) {
  const sorted = [...list];

  switch (sort) {
    case "price-asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
    case "newest":
      return sorted.sort((a, b) => b.year - a.year || b.price - a.price);
    case "featured":
    default:
      // Featured vehicles first; otherwise keep the catalogue order.
      return sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
  }
}

/** Number of active filters, not counting the sort order. */
export function countActiveFilters(filters: Filters) {
  return (
    listFilterKeys.reduce((total, key) => total + filters[key].length, 0) +
    (filters.q.trim() ? 1 : 0) +
    (filters.minPrice !== null ? 1 : 0) +
    (filters.maxPrice !== null ? 1 : 0)
  );
}
