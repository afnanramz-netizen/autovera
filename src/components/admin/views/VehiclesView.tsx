import Image from "next/image";
import Link from "next/link";
import { CarFront, Info, LayoutGrid, List, Plus, Star } from "lucide-react";
import { FilterBar } from "@/components/admin/FilterBar";
import { VehicleRowActions } from "@/components/admin/VehicleRowActions";
import {
  AdminHeader,
  AvailabilityPill,
  Card,
  EmptyPanel,
  Pager,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/Button";
import { AVAILABILITY_LABEL, CATEGORY_LABEL } from "@/lib/admin/labels";
import { formatDate, formatNumber, formatPrice } from "@/lib/admin/format";
import type { AdminVehicleItem, BrandOption, Paged } from "@/lib/admin/types";
import {
  AVAILABILITIES,
  CATEGORY_VALUES,
  type VehicleQuery,
} from "@/lib/validation/admin";
import { cn } from "@/lib/utils";

/*
  The vehicle list: search, filters, sorting and pages, as a table or a grid
  of cards. The filters are in the address bar (src/components/admin/FilterBar.tsx)
  and every page is drawn by the server from them.
*/

export type VehiclesViewProps = {
  data: Paged<AdminVehicleItem>;
  brands: BrandOption[];
  query: VehicleQuery;
  view: "table" | "grid";
  preview?: boolean;
};

const SORT_OPTIONS = [
  { value: "oldest", label: "Oldest first" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "name_asc", label: "Name: A to Z" },
  { value: "name_desc", label: "Name: Z to A" },
];

function Cover({
  vehicle,
  className,
}: {
  vehicle: AdminVehicleItem;
  className?: string;
}) {
  return (
    <div
      className={cn("bg-charcoal relative shrink-0 overflow-hidden", className)}
    >
      {vehicle.cover ? (
        <Image
          src={vehicle.cover.src}
          alt=""
          fill
          sizes="(min-width: 1280px) 22rem, 12rem"
          className="object-cover"
        />
      ) : (
        <span className="text-muted/50 absolute inset-0 flex items-center justify-center">
          <CarFront className="size-5" strokeWidth={1.2} />
        </span>
      )}
    </div>
  );
}

function Badges({ vehicle }: { vehicle: AdminVehicleItem }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <AvailabilityPill status={vehicle.availability} />
      {vehicle.featured && (
        <span className="text-gold flex items-center gap-1.5 text-[0.65rem] font-semibold tracking-[0.16em] uppercase">
          <Star className="size-3" fill="currentColor" strokeWidth={0} />{" "}
          Featured
        </span>
      )}
      {vehicle.builtIn && (
        <span className="text-muted border-ivory/10 border px-2 py-1 text-[0.65rem] font-semibold tracking-[0.16em] uppercase">
          Built-in
        </span>
      )}
    </div>
  );
}

export function VehiclesView({
  data,
  brands,
  query,
  view,
  preview = false,
}: VehiclesViewProps) {
  const base = preview ? "/dev/admin" : "/admin";
  const here = `${base}/vehicles`;
  const filtersOn = Boolean(
    query.q ||
    query.brand ||
    query.category ||
    query.availability ||
    query.minPrice ||
    query.maxPrice ||
    query.featured,
  );
  const params: Record<string, string> = {
    q: query.q,
    brand: query.brand,
    category: query.category,
    availability: query.availability,
    min: query.minPrice,
    max: query.maxPrice,
    featured: query.featured ? "1" : "",
    sort: query.sort === "newest" ? "" : query.sort,
    view: view === "grid" ? "grid" : "",
  };
  const withView = (next: "table" | "grid") => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({
      ...params,
      view: next === "grid" ? "grid" : "table",
    })) {
      if (value) search.set(key, value);
    }
    return `${here}?${search.toString()}`;
  };
  const edit = (vehicle: AdminVehicleItem) => `${here}/${vehicle.id}`;
  const label = (vehicle: AdminVehicleItem) =>
    `${vehicle.brand} ${vehicle.name}`;
  const actionProps = (vehicle: AdminVehicleItem) => ({
    id: vehicle.id,
    name: label(vehicle),
    featured: vehicle.featured,
    availability: vehicle.availability,
    builtIn: vehicle.builtIn,
  });

  return (
    <>
      <AdminHeader
        eyebrow="Inventory"
        title="Vehicles"
        description={`${formatNumber(data.total)} ${data.total === 1 ? "listing" : "listings"}${filtersOn ? " match your filters" : " in the database"}.`}
      >
        <Button href={`${here}/new`}>
          <Plus className="size-4" strokeWidth={1.6} />
          Add Vehicle
        </Button>
      </AdminHeader>

      <p className="text-muted border-ivory/10 mb-6 flex items-start gap-3 border px-4 py-3 text-xs leading-relaxed">
        <Info
          className="text-gold/80 mt-0.5 size-3.5 shrink-0"
          strokeWidth={1.5}
        />
        <span>
          Changes are saved to the database and appear on the public marketplace
          straight away. A listing with no photograph is not shown there. Prices
          are demo prices.
        </span>
      </p>

      <Card bodyClassName="space-y-4">
        <FilterBar
          fields={[
            {
              kind: "search",
              name: "q",
              label: "Search",
              placeholder: "Name, brand or model",
            },
            {
              kind: "select",
              name: "brand",
              label: "Brand",
              any: "All brands",
              options: brands.map((brand) => ({
                value: brand.id,
                label: brand.name,
              })),
            },
            {
              kind: "select",
              name: "category",
              label: "Category",
              any: "All categories",
              options: CATEGORY_VALUES.map((value) => ({
                value,
                label: CATEGORY_LABEL[value] ?? value,
              })),
            },
            {
              kind: "select",
              name: "availability",
              label: "Availability",
              any: "Any availability",
              options: AVAILABILITIES.map((value) => ({
                value,
                label: AVAILABILITY_LABEL[value],
              })),
            },
            {
              kind: "number",
              name: "min",
              label: "Price from ($)",
              placeholder: "Min",
            },
            {
              kind: "number",
              name: "max",
              label: "Price to ($)",
              placeholder: "Max",
            },
            {
              kind: "select",
              name: "featured",
              label: "Featured",
              any: "Any",
              options: [{ value: "1", label: "Featured only" }],
            },
            {
              kind: "select",
              name: "sort",
              label: "Sort by",
              any: "Newest first",
              options: SORT_OPTIONS,
            },
          ]}
        />
        <div className="border-ivory/[0.07] flex items-center justify-between border-t pt-4">
          <p className="text-muted text-xs">
            Showing {formatNumber(data.items.length)} of{" "}
            {formatNumber(data.total)}
          </p>
          <div className="flex" role="group" aria-label="Layout">
            {(
              [
                ["table", List, "Table"],
                ["grid", LayoutGrid, "Grid"],
              ] as const
            ).map(([key, Icon, name]) => (
              <Link
                key={key}
                href={withView(key)}
                aria-current={view === key ? "true" : undefined}
                aria-label={`${name} view`}
                className={cn(
                  "flex h-9 items-center gap-2 border px-3 text-[0.65rem] font-semibold tracking-[0.16em] uppercase transition-colors",
                  view === key
                    ? "border-gold/60 text-gold bg-gold/[0.07]"
                    : "border-ivory/15 text-silver hover:text-ivory",
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">{name}</span>
              </Link>
            ))}
          </div>
        </div>
      </Card>

      <div className="mt-6">
        {data.items.length === 0 ? (
          filtersOn ? (
            <EmptyPanel
              icon={<CarFront className="size-7" strokeWidth={1.2} />}
              title="No vehicles match"
              action={{ label: "Clear filters", href: here }}
            >
              Nothing in the database fits those filters. Try fewer filters, or
              a different search.
            </EmptyPanel>
          ) : (
            <EmptyPanel
              icon={<CarFront className="size-7" strokeWidth={1.2} />}
              title="No vehicles yet"
              action={{ label: "Add the first vehicle", href: `${here}/new` }}
            >
              The database has no listings. Add one here, or run the seed file
              described in docs/backend/README.md.
            </EmptyPanel>
          )
        ) : view === "grid" ? (
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {data.items.map((vehicle) => (
              <li
                key={vehicle.id}
                className="border-ivory/10 flex flex-col border bg-white/[0.025]"
              >
                <Link href={edit(vehicle)} className="group block">
                  <Cover vehicle={vehicle} className="aspect-[16/10] w-full" />
                </Link>
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div>
                    <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
                      {vehicle.brand}
                    </p>
                    <Link
                      href={edit(vehicle)}
                      className="text-ivory hover:text-gold mt-1 block font-serif text-2xl leading-tight font-light transition-colors"
                    >
                      {vehicle.name}
                    </Link>
                    <p className="text-muted mt-1 text-xs">
                      {vehicle.year} ·{" "}
                      {CATEGORY_LABEL[vehicle.category ?? "uncategorised"] ??
                        vehicle.category}
                    </p>
                  </div>
                  <Badges vehicle={vehicle} />
                  <div className="border-ivory/[0.07] mt-auto flex items-center justify-between gap-3 border-t pt-4">
                    <p className="text-ivory text-sm tabular-nums">
                      {formatPrice(vehicle.price)}
                    </p>
                    <VehicleRowActions
                      vehicle={actionProps(vehicle)}
                      editHref={edit(vehicle)}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <>
            {/* Wide screens: a table. */}
            <div className="border-ivory/10 relative hidden overflow-x-auto border md:block">
              <table className="w-full min-w-[56rem] text-left">
                <caption className="sr-only">Vehicles</caption>
                <thead>
                  <tr className="border-ivory/10 text-muted border-b text-[0.65rem] tracking-[0.16em] uppercase">
                    <th scope="col" className="px-5 py-4 font-semibold">
                      Vehicle
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Category
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-4 text-right font-semibold"
                    >
                      Demo price
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Updated
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-4 text-right font-semibold"
                    >
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-ivory/[0.06] divide-y">
                  {data.items.map((vehicle) => (
                    <tr
                      key={vehicle.id}
                      className="hover:bg-ivory/[0.025] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={edit(vehicle)}
                          className="group flex items-center gap-4"
                        >
                          <Cover
                            vehicle={vehicle}
                            className="h-12 w-[4.5rem]"
                          />
                          <span className="min-w-0">
                            <span className="tracking-luxe text-gold block text-[0.65rem] font-semibold uppercase">
                              {vehicle.brand}
                            </span>
                            <span className="text-ivory group-hover:text-gold block truncate text-sm transition-colors">
                              {vehicle.name}
                            </span>
                            <span className="text-muted block text-xs">
                              {vehicle.year} · {vehicle.bodyType}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="text-silver px-4 py-3.5 text-sm">
                        {CATEGORY_LABEL[vehicle.category ?? "uncategorised"] ??
                          vehicle.category}
                      </td>
                      <td className="text-ivory px-4 py-3.5 text-right text-sm tabular-nums">
                        {formatPrice(vehicle.price)}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badges vehicle={vehicle} />
                      </td>
                      <td className="text-muted px-4 py-3.5 text-xs whitespace-nowrap">
                        {formatDate(vehicle.updatedAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <VehicleRowActions
                          vehicle={actionProps(vehicle)}
                          editHref={edit(vehicle)}
                          className="justify-end"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Narrow screens: a card for each. */}
            <ul className="space-y-4 md:hidden">
              {data.items.map((vehicle) => (
                <li
                  key={vehicle.id}
                  className="border-ivory/10 border bg-white/[0.025] p-4"
                >
                  <Link href={edit(vehicle)} className="flex gap-4">
                    <Cover vehicle={vehicle} className="h-20 w-28" />
                    <span className="min-w-0">
                      <span className="tracking-luxe text-gold block text-[0.65rem] font-semibold uppercase">
                        {vehicle.brand}
                      </span>
                      <span className="text-ivory block font-serif text-xl leading-tight">
                        {vehicle.name}
                      </span>
                      <span className="text-muted mt-1 block text-xs">
                        {vehicle.year} · {formatPrice(vehicle.price)}
                      </span>
                    </span>
                  </Link>
                  <div className="mt-4">
                    <Badges vehicle={vehicle} />
                  </div>
                  <VehicleRowActions
                    vehicle={actionProps(vehicle)}
                    editHref={edit(vehicle)}
                    className="mt-4"
                  />
                </li>
              ))}
            </ul>
          </>
        )}

        {data.items.length > 0 && data.pages > 1 && (
          <Pager
            page={data.page}
            pages={data.pages}
            total={data.total}
            basePath={here}
            params={params}
            noun="vehicles"
          />
        )}
      </div>
    </>
  );
}
