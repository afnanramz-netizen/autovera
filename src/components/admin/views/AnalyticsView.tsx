import Link from "next/link";
import { Eye, CircleDollarSign } from "lucide-react";
import {
  AreaChart,
  BarChart,
  Bubbles,
  PALETTE,
  RankedBars,
  Ring,
} from "@/components/admin/charts";
import {
  AdminHeader,
  Card,
  StatCard,
  Unavailable,
} from "@/components/admin/ui";
import { CATEGORY_LABEL, RANGE_LABEL } from "@/lib/admin/labels";
import { formatNumber } from "@/lib/admin/format";
import type { AnalyticsData, SeriesPoint } from "@/lib/admin/types";
import { RANGES } from "@/lib/validation/admin";
import { cn } from "@/lib/utils";

const total = (points: SeriesPoint[]) =>
  points.reduce((sum, point) => sum + point.n, 0);
const NOUN = { day: "days", week: "weeks", month: "months" } as const;

/*
  Analytics. Every figure is counted by the database from real records. The
  charts follow the chosen range; the status and inventory figures are
  totals as of now. Measures the site does not collect are listed as
  "Not measured" rather than drawn as zero.
*/
export function AnalyticsView({
  data,
  preview = false,
}: {
  data: AnalyticsData;
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  const { counts, trends } = data;
  const range = RANGE_LABEL[data.range];
  const per =
    data.bucket === "day" ? "day" : data.bucket === "week" ? "week" : "month";

  const slices = (
    rows: { name: string; n: number }[],
    label = (name: string) => name,
  ) => rows.map((row) => ({ label: label(row.name), value: row.n }));

  return (
    <>
      <AdminHeader
        eyebrow="Insight"
        title="Analytics"
        description={`Real counts from the database. Charts show ${range.toLowerCase()}, grouped by ${per}.`}
      >
        <nav
          aria-label="Date range"
          className="relative flex max-w-full [scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
        >
          {RANGES.map((value) => (
            <Link
              key={value}
              href={`${base}/analytics?range=${value}`}
              aria-current={data.range === value ? "page" : undefined}
              className={cn(
                "-ml-px h-11 border px-4 text-[0.65rem] font-semibold tracking-[0.14em] whitespace-nowrap uppercase transition-colors first:ml-0",
                data.range === value
                  ? "border-gold bg-gold/[0.08] text-gold z-10"
                  : "border-ivory/15 text-silver hover:text-ivory",
              )}
            >
              {RANGE_LABEL[value]}
            </Link>
          ))}
        </nav>
      </AdminHeader>

      <section
        aria-label="Key figures"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="New customers"
          value={formatNumber(total(trends.signups))}
          hint={range}
        />
        <StatCard
          label="Enquiries received"
          value={formatNumber(total(trends.enquiries))}
          hint={range}
        />
        <StatCard
          label="Test-drive requests"
          value={formatNumber(total(trends.bookings))}
          hint={range}
        />
        <StatCard
          label="Listings"
          value={formatNumber(counts.vehicles.total)}
          hint={`${formatNumber(counts.vehicles.available)} available · ${formatNumber(counts.vehicles.sold)} sold, as of now`}
        />
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card
          title="Enquiries and test-drive requests"
          aside={<span className="text-muted">{range}</span>}
        >
          <AreaChart
            id="analytics-trend"
            bucket={data.bucket}
            lines={[
              {
                name: "Enquiries",
                color: PALETTE.gold,
                points: trends.enquiries,
              },
              {
                name: "Test-drive requests",
                color: PALETTE.silver,
                points: trends.bookings,
              },
            ]}
            description={`Enquiries and test-drive requests per ${per}, ${range.toLowerCase()}.`}
          />
        </Card>
        <Card
          title="Customer registrations"
          aside={<span className="text-muted">{range}</span>}
        >
          <BarChart
            points={trends.signups}
            bucket={data.bucket}
            noun="sign-ups"
            description={`New customer accounts per ${per}, ${range.toLowerCase()}.`}
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          title="Inventory by availability"
          aside={<span className="text-muted">As of now</span>}
        >
          <Ring
            slices={[
              {
                label: "Available",
                value: counts.vehicles.available,
                color: PALETTE.gold,
              },
              {
                label: "Reserved",
                value: counts.vehicles.reserved,
                color: PALETTE.silver,
              },
              {
                label: "Arriving soon",
                value: counts.vehicles.arriving,
                color: PALETTE.steel,
              },
              {
                label: "Sold",
                value: counts.vehicles.sold,
                color: PALETTE.wine,
              },
            ]}
            centre={formatNumber(counts.vehicles.total)}
            caption="Listings"
            description="Listings by availability."
          />
        </Card>
        <Card
          title="Listings by brand"
          aside={<span className="text-muted">As of now</span>}
        >
          {data.brands.some((brand) => brand.vehicles > 0) ? (
            <Bubbles
              items={data.brands.map((brand) => ({
                label: brand.name,
                value: brand.vehicles,
              }))}
              noun="listings"
              description="Listings per brand, drawn as circles whose area is the count."
            />
          ) : (
            <p className="text-muted text-sm">No listings yet.</p>
          )}
        </Card>
        <Card
          title="Listings by category"
          aside={<span className="text-muted">As of now</span>}
        >
          <RankedBars
            rows={data.categories.map((row) => ({
              label: CATEGORY_LABEL[row.name] ?? row.name,
              value: row.n,
            }))}
            noun="listings"
            empty="No listings yet."
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          title="Most saved"
          aside={<span className="text-muted">Wishlists</span>}
        >
          <RankedBars
            rows={data.saved.map((row) => ({
              label: `${row.brand} ${row.name}`,
              value: row.n,
            }))}
            noun="saves"
            empty="No car has been saved to a wishlist yet."
          />
        </Card>
        <Card
          title="Most enquired about"
          aside={<span className="text-muted">All time</span>}
        >
          <RankedBars
            rows={data.enquired.map((row) => ({
              label: `${row.brand} ${row.name}`,
              value: row.n,
            }))}
            noun="enquiries"
            empty="No enquiry names a car yet."
          />
        </Card>
        <Card
          title="Most test-drive requests"
          aside={<span className="text-muted">All time</span>}
        >
          <RankedBars
            rows={data.booked.map((row) => ({
              label: `${row.brand} ${row.name}`,
              value: row.n,
            }))}
            noun="requests"
            empty="No test drive has been requested yet."
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-4">
        <Card
          title="Enquiry status"
          aside={<span className="text-muted">All time</span>}
        >
          <RankedBars
            rows={[
              { label: "New", value: counts.enquiries.new },
              { label: "In progress", value: counts.enquiries.in_progress },
              { label: "Responded", value: counts.enquiries.answered },
              { label: "Closed", value: counts.enquiries.closed },
            ].filter((row) => row.value > 0)}
            noun="enquiries"
            empty="No enquiries yet."
          />
        </Card>
        <Card
          title="Request status"
          aside={<span className="text-muted">All time</span>}
        >
          <RankedBars
            rows={[
              { label: "Pending", value: counts.bookings.pending },
              { label: "Confirmed", value: counts.bookings.confirmed },
              { label: "Completed", value: counts.bookings.completed },
              { label: "Cancelled", value: counts.bookings.cancelled },
            ].filter((row) => row.value > 0)}
            noun="requests"
            empty="No test-drive requests yet."
          />
        </Card>
        <Card
          title="Body types"
          aside={<span className="text-muted">As of now</span>}
        >
          <RankedBars
            rows={slices(data.bodyTypes).map((row) => ({
              label: row.label,
              value: row.value,
            }))}
            noun="listings"
            empty="No listings yet."
          />
        </Card>
        <Card
          title="Fuel types"
          aside={<span className="text-muted">As of now</span>}
        >
          <RankedBars
            rows={slices(data.fuelTypes).map((row) => ({
              label: row.label,
              value: row.value,
            }))}
            noun="listings"
            empty="No listings yet."
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Unavailable title="Most viewed listings">
          <Eye
            className="text-gold/70 mr-2 mb-0.5 inline size-3.5"
            strokeWidth={1.5}
          />
          The site does not record page views, so there is nothing to rank.
          &ldquo;Most saved&rdquo; above is the closest real measure.
        </Unavailable>
        <Unavailable title="Revenue and sales value">
          <CircleDollarSign
            className="text-gold/70 mr-2 mb-0.5 inline size-3.5"
            strokeWidth={1.5}
          />
          AUTOVÉRA takes no payments and records no sales, so no revenue figure
          exists. The number of listings marked as sold is shown above.
        </Unavailable>
      </div>
      <p className="sr-only">Charts group by {NOUN[data.bucket]}.</p>
    </>
  );
}
