import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { CancelBookingButton } from "@/components/account/dashboard/actions";
import {
  BookingStatusBadge,
  DashboardHeader,
  EmptyState,
  Pagination,
  VehicleThumb,
} from "@/components/account/dashboard/ui";
import { Button } from "@/components/ui/Button";
import type { BookingItem, Paged } from "@/lib/account/dashboard-types";
import { formatCalendarDay, formatDay } from "@/lib/account/format";
import type { BookingStatus } from "@/lib/supabase/database.types";

/*
  The visitor's test-drive requests.

  These are requests, not appointments. A request says "Pending" until an
  administrator changes it, and this page never calls one confirmed before
  that has happened. A customer can do one thing to a request: cancel it
  while it is still pending.
*/

export function BookingsHeader() {
  return (
    <DashboardHeader
      eyebrow="Test drives"
      title={
        <>
          Your <em className="text-gold">test drives</em>
        </>
      }
      description="Every test-drive request you have made, and where each one stands."
    >
      <Button href="/test-drive">New Request</Button>
    </DashboardHeader>
  );
}

const WHAT_IT_MEANS: Record<BookingStatus, string> = {
  pending:
    "Waiting for a reply. This is a request, not a confirmed appointment.",
  confirmed: "Confirmed by AUTOVÉRA for the day and time shown.",
  completed: "This test drive has been marked as completed.",
  cancelled: "This request was cancelled. Nothing further will happen.",
};

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
        {label}
      </dt>
      <dd className="text-ivory mt-1.5 text-sm break-words">{children}</dd>
    </div>
  );
}

export function BookingsView({ list }: { list: Paged<BookingItem> }) {
  if (list.total === 0) {
    return (
      <div className="mt-10">
        <EmptyState
          icon={<CalendarClock className="size-10" strokeWidth={1} />}
          title="No test drives yet"
          action={{ label: "Book a Test Drive", href: "/test-drive" }}
          secondaryAction={{ label: "Explore Cars", href: "/inventory" }}
        >
          When you ask for a test drive, the request is kept here so you can
          follow it and cancel it while it is still pending.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <p className="border-ivory/10 text-muted mt-8 border px-5 py-4 text-xs leading-relaxed">
        <span className="text-silver">A request is not an appointment.</span> It
        stays pending until AUTOVÉRA confirms it. AUTOVÉRA is a demonstration
        site: no car is held for you, and a request only changes when the
        site&apos;s administrator changes it.
      </p>

      <p aria-live="polite" className="text-muted mt-8 text-sm">
        <span className="text-ivory font-serif text-2xl">{list.total}</span>{" "}
        {list.total === 1 ? "request" : "requests"}
      </p>

      <ul className="mt-6 space-y-5">
        {list.items.map((item) => {
          const name = item.vehicle?.name ?? "A vehicle no longer listed";
          const day = formatCalendarDay(item.date);
          return (
            <li
              key={item.id}
              className="border-ivory/10 bg-card/40 border p-5 md:p-6"
            >
              <div className="flex flex-col gap-5 sm:flex-row sm:gap-6">
                <VehicleThumb vehicle={item.vehicle} className="sm:w-44" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="text-ivory font-serif text-2xl leading-tight font-light">
                      {item.vehicle ? (
                        <Link
                          href={`/inventory/${item.vehicle.slug}`}
                          className="hover:text-gold transition-colors duration-300"
                        >
                          {name}
                        </Link>
                      ) : (
                        name
                      )}
                    </h2>
                    <BookingStatusBadge status={item.status} />
                  </div>

                  <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 xl:grid-cols-4">
                    <Fact label="Preferred date">{day}</Fact>
                    <Fact label="Preferred time">{item.time}</Fact>
                    <Fact label="Contact name">{item.contactName}</Fact>
                    <Fact label="Contact telephone">{item.contactPhone}</Fact>
                  </dl>

                  <p className="text-silver mt-5 text-xs leading-relaxed">
                    {WHAT_IT_MEANS[item.status]}
                  </p>
                  <p className="text-muted/80 mt-1.5 text-xs">
                    Requested {formatDay(item.createdAt)}
                    {formatDay(item.updatedAt) !== formatDay(item.createdAt) &&
                      ` · Last changed ${formatDay(item.updatedAt)}`}
                  </p>

                  {item.status === "pending" && (
                    <div className="border-ivory/10 mt-4 border-t pt-2">
                      <CancelBookingButton
                        id={item.id}
                        what={`${name}, ${day}`}
                      />
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Pagination
        page={list.page}
        pages={list.pages}
        basePath="/account/bookings"
      />
    </>
  );
}
