import Link from "next/link";
import { CalendarClock, Mail, Phone } from "lucide-react";
import { BookingActions } from "@/components/admin/BookingActions";
import { FilterBar } from "@/components/admin/FilterBar";
import { ActivityList } from "@/components/admin/lists";
import {
  AdminHeader,
  BackLink,
  BookingPill,
  Card,
  EmptyPanel,
  Fact,
  Pager,
} from "@/components/admin/ui";
import { BOOKING_STATUS_LABEL } from "@/lib/admin/labels";
import {
  formatCalendar,
  formatDateTime,
  formatNumber,
} from "@/lib/admin/format";
import type { BookingDetail, BookingItem, Paged } from "@/lib/admin/types";
import { BOOKING_STATUSES, type BookingQuery } from "@/lib/validation/admin";
import { cn } from "@/lib/utils";

export function BookingsView({
  data,
  query,
  preview = false,
}: {
  data: Paged<BookingItem>;
  query: BookingQuery;
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  const here = `${base}/bookings`;
  const filtersOn = Boolean(
    query.q || query.status || query.when || query.vehicle,
  );
  const params = {
    q: query.q,
    status: query.status,
    when: query.when,
    vehicle: query.vehicle,
  };
  const tab = (when: string) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...params, when }))
      if (value) search.set(key, value);
    const text = search.toString();
    return text ? `${here}?${text}` : here;
  };

  return (
    <>
      <AdminHeader
        eyebrow="Test drives"
        title="Bookings"
        description={`${formatNumber(data.total)} ${data.total === 1 ? "request" : "requests"}${filtersOn ? " match your filters" : " in total"}. A request is a customer's wish for a visit: no payment is taken.`}
      />

      <nav aria-label="When" className="border-ivory/10 mb-6 flex border-b">
        {(
          [
            ["", "All"],
            ["upcoming", "Upcoming"],
            ["past", "Past and closed"],
          ] as const
        ).map(([value, name]) => {
          const active = query.when === value;
          return (
            <Link
              key={value || "all"}
              href={tab(value)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px h-12 shrink-0 border-b-2 px-5 text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors",
                active
                  ? "border-gold text-gold"
                  : "text-silver hover:text-ivory border-transparent",
              )}
            >
              <span className="flex h-full items-center">{name}</span>
            </Link>
          );
        })}
      </nav>

      <Card bodyClassName="space-y-4">
        <FilterBar
          fields={[
            {
              kind: "search",
              name: "q",
              label: "Search",
              placeholder: "Customer, telephone or car",
            },
            {
              kind: "select",
              name: "status",
              label: "Status",
              any: "Any status",
              options: BOOKING_STATUSES.map((status) => ({
                value: status,
                label: BOOKING_STATUS_LABEL[status],
              })),
            },
          ]}
        />
      </Card>

      <div className="mt-6">
        {data.items.length === 0 ? (
          <EmptyPanel
            icon={<CalendarClock className="size-7" strokeWidth={1.2} />}
            title={
              filtersOn ? "No requests match" : "No test-drive requests yet"
            }
            action={
              filtersOn ? { label: "Clear filters", href: here } : undefined
            }
          >
            {filtersOn
              ? "Nothing fits those filters."
              : "When a customer asks for a test drive from a car's page, the request appears here to approve or decline."}
          </EmptyPanel>
        ) : (
          <>
            <div className="border-ivory/10 relative hidden overflow-x-auto border md:block">
              <table className="w-full min-w-[58rem] text-left">
                <caption className="sr-only">Test-drive requests</caption>
                <thead>
                  <tr className="border-ivory/10 text-muted border-b text-[0.65rem] tracking-[0.16em] uppercase">
                    <th scope="col" className="px-5 py-4 font-semibold">
                      Car
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Customer
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Visit
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Status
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
                  {data.items.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-ivory/[0.025] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`${here}/${item.id}`}
                          className="text-ivory hover:text-gold text-sm transition-colors"
                        >
                          {item.vehicle?.name ?? "A car no longer listed"}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-ivory block text-sm">
                          {item.contactName}
                        </span>
                        <span className="text-muted block text-xs">
                          {item.contactPhone}
                        </span>
                      </td>
                      <td className="text-silver px-4 py-3.5 text-sm whitespace-nowrap">
                        {formatCalendar(item.date)}
                        <span className="text-muted block text-xs">
                          {item.time}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <BookingPill status={item.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex justify-end">
                          <BookingActions id={item.id} status={item.status} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-4 md:hidden">
              {data.items.map((item) => (
                <li
                  key={item.id}
                  className="border-ivory/10 border bg-white/[0.025] p-4"
                >
                  <Link href={`${here}/${item.id}`} className="block">
                    <span className="flex items-start justify-between gap-3">
                      <span className="text-ivory font-serif text-xl leading-tight">
                        {item.vehicle?.name ?? "A car no longer listed"}
                      </span>
                      <BookingPill status={item.status} />
                    </span>
                    <span className="text-muted mt-2 block text-xs">
                      {item.contactName} · {item.contactPhone}
                    </span>
                    <span className="text-silver mt-1 block text-xs">
                      {formatCalendar(item.date)}, {item.time}
                    </span>
                  </Link>
                  <div className="mt-4">
                    <BookingActions id={item.id} status={item.status} />
                  </div>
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
            noun="requests"
          />
        )}
      </div>
    </>
  );
}

export function BookingDetailView({
  booking,
  preview = false,
}: {
  booking: BookingDetail;
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  return (
    <>
      <BackLink href={`${base}/bookings`}>All bookings</BackLink>
      <AdminHeader
        eyebrow="Test-drive request"
        title={booking.vehicle?.name ?? "A car no longer listed"}
        description={`${formatCalendar(booking.date)} at ${booking.time}`}
      >
        <BookingPill status={booking.status} />
      </AdminHeader>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-6">
          <Card title="Request">
            <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              <Fact label="Car">
                {booking.vehicle ? (
                  <Link
                    href={`${base}/vehicles/${booking.vehicle.id}`}
                    className="text-gold hover:text-gold-soft"
                  >
                    {booking.vehicle.name}
                  </Link>
                ) : (
                  "No longer listed"
                )}
              </Fact>
              <Fact label="Preferred visit">
                {formatCalendar(booking.date)} at {booking.time}
              </Fact>
              <Fact label="Asked on">{formatDateTime(booking.createdAt)}</Fact>
              <Fact label="Last changed">
                {formatDateTime(booking.updatedAt)}
              </Fact>
            </dl>
          </Card>
          <Card title="History">
            <ActivityList
              items={booking.history}
              compact
              empty="Its status has not been changed from the Command Center yet."
            />
          </Card>
        </div>
        <aside className="space-y-6">
          <Card title="Decision">
            <BookingActions
              id={booking.id}
              status={booking.status}
              layout="stack"
            />
            <p className="text-muted mt-4 text-xs leading-relaxed">
              The customer is told of every change through their notifications.
              No payment is involved.
            </p>
          </Card>
          <Card title="Customer">
            <dl className="space-y-5">
              <Fact label="Name">{booking.contactName}</Fact>
              <Fact label="Telephone">
                <span className="flex items-center gap-2">
                  <Phone
                    className="text-gold/70 size-3.5 shrink-0"
                    strokeWidth={1.5}
                  />
                  {booking.contactPhone}
                </span>
              </Fact>
              {booking.email && (
                <Fact label="Email">
                  <span className="flex items-center gap-2">
                    <Mail
                      className="text-gold/70 size-3.5 shrink-0"
                      strokeWidth={1.5}
                    />
                    {booking.email}
                  </span>
                </Fact>
              )}
              <Fact label="Account">
                <Link
                  href={`${base}/customers/${booking.userId}`}
                  className="text-gold hover:text-gold-soft"
                >
                  View customer
                </Link>
              </Fact>
            </dl>
          </Card>
        </aside>
      </div>
    </>
  );
}
