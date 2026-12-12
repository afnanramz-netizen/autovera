import Link from "next/link";
import {
  ArrowUpRight,
  Bell,
  CalendarClock,
  Heart,
  MessageSquare,
  Palette,
  type LucideIcon,
} from "lucide-react";
import {
  ArrowLink,
  BookingStatusBadge,
  DashboardHeader,
  Panel,
  VehicleThumb,
} from "@/components/account/dashboard/ui";
import { Button } from "@/components/ui/Button";
import type { OverviewData } from "@/lib/account/dashboard-types";
import { formatCalendarDay, formatDay } from "@/lib/account/format";

/*
  The dashboard's first page.

  Every number here is counted from the signed-in visitor's own rows in the
  database at the moment the page is drawn. Nothing is estimated, and an
  empty account shows zeros and invitations, not sample activity.
*/

function StatTile({
  href,
  icon: Icon,
  value,
  label,
}: {
  href: string;
  icon: LucideIcon;
  value: number;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="group border-ivory/10 bg-card/50 hover:border-gold/60 flex min-h-40 flex-col justify-between border p-5 transition-colors duration-300 md:p-6"
    >
      <span className="flex items-start justify-between">
        <Icon className="text-gold size-5" strokeWidth={1.3} />
        <ArrowUpRight
          className="text-muted group-hover:text-gold size-4 transition-colors duration-300"
          strokeWidth={1.5}
        />
      </span>
      <span>
        <span className="text-ivory block font-serif text-5xl leading-none font-light">
          {value}
        </span>
        <span className="text-muted mt-3 block min-h-8 text-[0.65rem] leading-4 font-semibold tracking-[0.18em] uppercase">
          {label}
        </span>
      </span>
    </Link>
  );
}

export function OverviewView({ data }: { data: OverviewData }) {
  const firstName = data.name?.trim().split(/\s+/)[0];
  const { counts } = data;

  return (
    <>
      <DashboardHeader
        eyebrow="Your account"
        title={
          firstName ? (
            <>
              Welcome back, <em className="text-gold">{firstName}</em>
            </>
          ) : (
            <>
              Welcome <em className="text-gold">back</em>
            </>
          )
        }
        description="Your saved vehicles, configurations, test-drive requests and enquiries, in one place."
      >
        <Button href="/inventory" variant="outline">
          Explore Cars
        </Button>
      </DashboardHeader>

      {counts.unread !== null && counts.unread > 0 && (
        <Link
          href="/account/notifications"
          className="border-gold/40 hover:border-gold text-ivory mt-8 flex items-center gap-4 border px-5 py-4 text-sm transition-colors duration-300"
        >
          <Bell className="text-gold size-4 shrink-0" strokeWidth={1.4} />
          <span className="flex-1">
            You have {counts.unread} unread{" "}
            {counts.unread === 1 ? "notification" : "notifications"}.
          </span>
          <span className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
            View
          </span>
        </Link>
      )}

      <section aria-label="At a glance" className="mt-8">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatTile
            href="/account/wishlist"
            icon={Heart}
            value={counts.wishlist}
            label={counts.wishlist === 1 ? "Saved vehicle" : "Saved vehicles"}
          />
          <StatTile
            href="/account/configurations"
            icon={Palette}
            value={counts.configurations}
            label={
              counts.configurations === 1
                ? "Saved configuration"
                : "Saved configurations"
            }
          />
          <StatTile
            href="/account/bookings"
            icon={CalendarClock}
            value={counts.upcomingTestDrives}
            label={
              counts.upcomingTestDrives === 1
                ? "Upcoming test drive"
                : "Upcoming test drives"
            }
          />
          <StatTile
            href="/account/enquiries"
            icon={MessageSquare}
            value={counts.activeEnquiries}
            label={
              counts.activeEnquiries === 1
                ? "Active enquiry"
                : "Active enquiries"
            }
          />
        </div>
      </section>

      <div className="mt-14 grid gap-14 xl:grid-cols-2 xl:gap-12">
        <Panel
          title="Upcoming test drives"
          aside={<ArrowLink href="/account/bookings">All requests</ArrowLink>}
        >
          {data.upcoming.length === 0 ? (
            <p className="text-muted text-sm leading-relaxed">
              You have no open test-drive requests.{" "}
              <Link
                href="/test-drive"
                className="text-silver hover:text-gold underline underline-offset-4 transition-colors"
              >
                Ask for one
              </Link>
              .
            </p>
          ) : (
            <ul className="divide-ivory/10 border-ivory/10 -mt-3 divide-y border-b">
              {data.upcoming.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4"
                >
                  <div className="min-w-0">
                    <p className="text-ivory truncate text-sm">
                      {item.vehicle?.name ?? "A vehicle no longer listed"}
                    </p>
                    <p className="text-muted mt-1 text-xs">
                      {formatCalendarDay(item.date)}, {item.time}
                    </p>
                  </div>
                  <BookingStatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
          {data.upcoming.some((item) => item.status === "pending") && (
            <p className="text-muted/80 mt-4 text-xs leading-relaxed">
              A pending request is not an appointment. It becomes one only if
              AUTOVÉRA confirms it.
            </p>
          )}
        </Panel>

        <Panel
          title="Recently saved"
          aside={<ArrowLink href="/account/wishlist">Wishlist</ArrowLink>}
        >
          {data.recentlySaved.length === 0 ? (
            <p className="text-muted text-sm leading-relaxed">
              Nothing saved yet. Tap the heart on any vehicle to keep it with
              your account.
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-4">
              {data.recentlySaved.map((vehicle) => (
                <li key={vehicle.slug}>
                  <Link href={`/inventory/${vehicle.slug}`} className="group">
                    <VehicleThumb vehicle={vehicle} />
                    <p className="text-ivory group-hover:text-gold mt-3 text-sm leading-snug transition-colors duration-300">
                      {vehicle.name}
                    </p>
                    <p className="text-muted mt-1 text-xs">{vehicle.year}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Your profile"
          aside={<ArrowLink href="/account/profile">Edit</ArrowLink>}
        >
          <dl className="grid gap-5 sm:grid-cols-2">
            <div>
              <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                Name
              </dt>
              <dd className="text-ivory mt-1.5 text-sm break-words">
                {data.name?.trim() || "Not given yet"}
              </dd>
            </div>
            <div>
              <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                Email
              </dt>
              <dd className="text-ivory mt-1.5 text-sm break-all">
                {data.email ?? "Not known"}
              </dd>
            </div>
            <div>
              <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                Member since
              </dt>
              <dd className="text-ivory mt-1.5 text-sm">
                {formatDay(data.memberSince)}
              </dd>
            </div>
          </dl>
        </Panel>

        <Panel title="Quick actions">
          <div className="grid gap-3 sm:grid-cols-2">
            <Button href="/inventory" variant="outline">
              Explore Cars
            </Button>
            <Button href="/configurator" variant="outline">
              Open Configurator
            </Button>
            <Button href="/test-drive" variant="outline">
              Book a Test Drive
            </Button>
            <Button href="/contact" variant="outline">
              Send an Enquiry
            </Button>
          </div>
        </Panel>
      </div>
    </>
  );
}

export function OverviewSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your account">
      <div className="border-ivory/10 animate-pulse border-b pb-8">
        <div className="bg-ivory/10 h-3 w-32" />
        <div className="bg-ivory/10 mt-6 h-11 w-4/5 max-w-md" />
        <div className="bg-ivory/[0.06] mt-5 h-3 w-full max-w-lg" />
      </div>
      <div className="mt-8 grid animate-pulse grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => (
          <div key={tile} className="bg-ivory/[0.05] h-40" />
        ))}
      </div>
    </div>
  );
}
