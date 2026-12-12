import Link from "next/link";
import {
  CalendarClock,
  CarFront,
  ChartColumn,
  CircleDollarSign,
  Eye,
  Heart,
  Inbox,
  MessageSquare,
  Plus,
  Star,
  Tag,
  Users,
} from "lucide-react";
import {
  AreaChart,
  BarChart,
  Bubbles,
  PALETTE,
  RankedBars,
  Ring,
  Sparkline,
} from "@/components/admin/charts";
import {
  ActivityList,
  BookingMiniList,
  EnquiryMiniList,
} from "@/components/admin/lists";
import {
  AdminHeader,
  Card,
  StatCard,
  Unavailable,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/Button";
import { formatNumber } from "@/lib/admin/format";
import type { OverviewData } from "@/lib/admin/types";

/*
  The Command Center's front page.

  Every number comes from the database (the admin_overview and admin_*
  report functions, migration 5). A figure the site cannot measure is not
  drawn as a zero: it is listed, plainly, under "Not measured".
*/
export function OverviewView({
  data,
  preview = false,
}: {
  data: OverviewData;
  preview?: boolean;
}) {
  const { counts, trends } = data;
  const base = preview ? "/dev/admin" : "/admin";
  const weeks = (points: { n: number }[]) => points.map((point) => point.n);
  const lastTwelve = (points: { n: number }[]) =>
    points.reduce((sum, point) => sum + point.n, 0);

  const inventory = [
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
    { label: "Sold", value: counts.vehicles.sold, color: PALETTE.wine },
  ];

  return (
    <>
      <AdminHeader
        eyebrow="Command Center"
        title="Overview"
        description="Live figures from the AUTOVÉRA database. Nothing on this page is estimated or invented."
      >
        <Button href={`${base}/vehicles/new`} size="md">
          <Plus className="size-4" strokeWidth={1.6} />
          Add Vehicle
        </Button>
        <Button
          href={`${base}/enquiries?status=new`}
          variant="outline"
          size="md"
        >
          <Inbox className="size-4" strokeWidth={1.6} />
          New Enquiries
        </Button>
      </AdminHeader>

      {/* ---- The numbers ---- */}
      <section
        aria-label="Key figures"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Vehicles"
          value={formatNumber(counts.vehicles.total)}
          hint={`${counts.vehicles.brands} brands in the database`}
          icon={<CarFront className="size-4" strokeWidth={1.5} />}
          href={`${base}/vehicles`}
        />
        <StatCard
          label="Available"
          value={formatNumber(counts.vehicles.available)}
          hint={`${formatNumber(counts.vehicles.reserved)} reserved · ${formatNumber(counts.vehicles.arriving)} arriving soon`}
          icon={<Tag className="size-4" strokeWidth={1.5} />}
          href={`${base}/vehicles?availability=Available`}
        />
        <StatCard
          label="Sold"
          value={formatNumber(counts.vehicles.sold)}
          hint="Listings marked as sold"
          icon={<CircleDollarSign className="size-4" strokeWidth={1.5} />}
          href={`${base}/vehicles?availability=Sold`}
        />
        <StatCard
          label="Featured"
          value={formatNumber(counts.vehicles.featured)}
          hint="Listings flagged as featured"
          icon={<Star className="size-4" strokeWidth={1.5} />}
          href={`${base}/vehicles?featured=1`}
        />
        <StatCard
          label="Registered customers"
          value={formatNumber(counts.customers)}
          hint={`${formatNumber(lastTwelve(trends.signups))} joined in the last 12 weeks`}
          icon={<Users className="size-4" strokeWidth={1.5} />}
          href={`${base}/customers`}
          trend={
            <Sparkline
              id="spark-signups"
              points={weeks(trends.signups)}
              label="Sign-ups per week, last 12 weeks"
            />
          }
        />
        <StatCard
          label="Enquiries"
          value={formatNumber(counts.enquiries.total)}
          hint={`${formatNumber(lastTwelve(trends.enquiries))} in the last 12 weeks`}
          icon={<MessageSquare className="size-4" strokeWidth={1.5} />}
          href={`${base}/enquiries`}
          trend={
            <Sparkline
              id="spark-enquiries"
              points={weeks(trends.enquiries)}
              label="Enquiries per week, last 12 weeks"
            />
          }
        />
        <StatCard
          label="Waiting for a reply"
          value={formatNumber(counts.enquiries.new)}
          hint={`${formatNumber(counts.enquiries.in_progress)} more in progress`}
          icon={<Inbox className="size-4" strokeWidth={1.5} />}
          href={`${base}/enquiries?status=new`}
          tone={counts.enquiries.new > 0 ? "attention" : "default"}
        />
        <StatCard
          label="Test-drive requests"
          value={formatNumber(counts.bookings.total)}
          hint={`${formatNumber(counts.bookings.pending)} pending · ${formatNumber(counts.bookings.upcoming)} upcoming`}
          icon={<CalendarClock className="size-4" strokeWidth={1.5} />}
          href={`${base}/bookings`}
          trend={
            <Sparkline
              id="spark-bookings"
              points={weeks(trends.bookings)}
              label="Test-drive requests per week, last 12 weeks"
            />
          }
          tone={counts.bookings.pending > 0 ? "attention" : "default"}
        />
      </section>

      {/* ---- Trends and inventory ---- */}
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Card
          title="Enquiries and test-drive requests"
          aside={<span className="text-muted">Last 12 weeks</span>}
        >
          <AreaChart
            id="overview-trend"
            bucket="week"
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
            description="Enquiries and test-drive requests received each week over the last twelve weeks."
          />
        </Card>
        <Card
          title="Inventory"
          aside={
            <Link
              href={`${base}/vehicles`}
              className="text-gold hover:text-gold-soft inline-flex min-h-6 items-center"
            >
              All vehicles
            </Link>
          }
        >
          <Ring
            slices={inventory}
            centre={formatNumber(counts.vehicles.total)}
            caption="Listings"
            description={`Inventory by availability: ${inventory.map((slice) => `${slice.label} ${slice.value}`).join(", ")}.`}
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card
          title="Most saved vehicles"
          aside={<Heart className="text-gold/70 size-4" strokeWidth={1.4} />}
        >
          <RankedBars
            rows={data.saved.map((row) => ({
              label: `${row.brand} ${row.name}`,
              value: row.n,
            }))}
            noun="saves"
            empty="No customer has saved a car to their wishlist yet."
          />
          <p className="text-muted mt-5 text-xs leading-relaxed">
            Counted from customers&rsquo; wishlists. Page views are not tracked.
          </p>
        </Card>
        <Card
          title="Brands in the database"
          aside={
            <Link
              href={`${base}/analytics`}
              className="text-gold hover:text-gold-soft inline-flex min-h-6 items-center"
            >
              Analytics
            </Link>
          }
        >
          {data.brands.some((brand) => brand.vehicles > 0) ? (
            <Bubbles
              items={data.brands.map((brand) => ({
                label: brand.name,
                value: brand.vehicles,
              }))}
              noun="listings"
              description="How many listings each brand has, drawn as circles whose area is the count."
            />
          ) : (
            <p className="text-muted py-6 text-sm">No listings yet.</p>
          )}
        </Card>
        <Card
          title="Test-drive requests per week"
          aside={<span className="text-muted">Last 12 weeks</span>}
        >
          <BarChart
            points={trends.bookings}
            bucket="week"
            noun="requests"
            description="Test-drive requests received each week over the last twelve weeks."
          />
        </Card>
      </div>

      {/* ---- Work waiting ---- */}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card
          title="Enquiries waiting"
          aside={
            <Link
              href={`${base}/enquiries`}
              className="text-gold hover:text-gold-soft inline-flex min-h-6 items-center"
            >
              All enquiries
            </Link>
          }
        >
          <EnquiryMiniList
            items={data.openEnquiries}
            empty="Nothing is waiting. Every enquiry has been answered or closed."
            basePath={`${base}/enquiries`}
          />
        </Card>
        <Card
          title="Upcoming test drives"
          aside={
            <Link
              href={`${base}/bookings`}
              className="text-gold hover:text-gold-soft inline-flex min-h-6 items-center"
            >
              All requests
            </Link>
          }
        >
          <BookingMiniList
            items={data.upcomingBookings}
            empty="No test drive is booked from today onwards."
            basePath={`${base}/bookings`}
          />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card
          title="Recent administrator activity"
          aside={
            <Link
              href={`${base}/activity`}
              className="text-gold hover:text-gold-soft inline-flex min-h-6 items-center"
            >
              Full log
            </Link>
          }
        >
          <ActivityList
            items={data.recentActivity}
            empty="Nothing has been changed from the Command Center yet. Every change an administrator makes is listed here."
          />
        </Card>
        <Card title="Not measured">
          <div className="grid gap-4">
            <Unavailable title="Revenue and sales value">
              AUTOVÉRA does not take payments or record sales, so there is no
              revenue to report. Prices shown are demo prices.
            </Unavailable>
            <Unavailable title="Page views and conversion">
              The site does not track page views, so there is no &ldquo;most
              viewed&rdquo; or conversion figure. The ranking above counts
              wishlist saves instead.
            </Unavailable>
            <Link
              href={`${base}/analytics`}
              className="tracking-luxe text-gold hover:text-gold-soft flex min-h-6 items-center gap-2 text-[0.65rem] font-semibold uppercase"
            >
              <ChartColumn className="size-3.5" strokeWidth={1.5} />
              Open full analytics
            </Link>
          </div>
        </Card>
      </div>

      <p className="text-muted mt-8 flex items-start gap-3 text-xs leading-relaxed">
        <Eye
          className="text-gold/70 mt-0.5 size-3.5 shrink-0"
          strokeWidth={1.5}
        />
        <span>
          The public marketplace draws its cars from the database, so a listing
          you add or change here is on the public pages as soon as it is saved.
          There is no draft state, and a listing is only shown there once it has
          a photograph.
        </span>
      </p>
    </>
  );
}
