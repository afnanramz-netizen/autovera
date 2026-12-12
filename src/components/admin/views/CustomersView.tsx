import Image from "next/image";
import Link from "next/link";
import {
  CalendarClock,
  CarFront,
  Heart,
  Mail,
  MessageSquare,
  Phone,
  ShieldCheck,
  Users,
} from "lucide-react";
import { FilterBar } from "@/components/admin/FilterBar";
import { BookingMiniList, EnquiryMiniList } from "@/components/admin/lists";
import {
  AdminHeader,
  BackLink,
  Card,
  EmptyPanel,
  Fact,
  Initials,
  Pager,
  StatusPill,
} from "@/components/admin/ui";
import { formatDate, formatDateTime, formatNumber } from "@/lib/admin/format";
import type { CustomerDetail, CustomerItem, Paged } from "@/lib/admin/types";
import type { CustomerQuery } from "@/lib/validation/admin";

/*
  Customers. Their account status is shown, never changed here: pausing or
  removing an account needs a secret key the site deliberately does not use,
  so it is done from the Supabase dashboard (docs/backend/README.md).
  Passwords and sign-in tokens are never read by this page, because they are
  not in the tables it can see.
*/

const initialsOf = (customer: CustomerItem) =>
  (customer.name?.trim() || customer.email || "?")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

function Status({ customer }: { customer: CustomerItem }) {
  if (customer.deletionPending)
    return <StatusPill tone="red">Deletion requested</StatusPill>;
  if (customer.role === "admin")
    return <StatusPill tone="solid">Administrator</StatusPill>;
  return customer.emailConfirmed ? (
    <StatusPill tone="gold">Email confirmed</StatusPill>
  ) : (
    <StatusPill tone="quiet">Awaiting confirmation</StatusPill>
  );
}

export function CustomersView({
  data,
  query,
  preview = false,
}: {
  data: Paged<CustomerItem>;
  query: CustomerQuery;
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  const here = `${base}/customers`;
  const filtersOn = Boolean(query.q) || query.role !== "customer";
  const params = {
    q: query.q,
    role: query.role === "customer" ? "" : query.role,
    sort: query.sort === "newest" ? "" : query.sort,
  };

  return (
    <>
      <AdminHeader
        eyebrow="People"
        title="Customers"
        description={`${formatNumber(data.total)} ${query.role === "admin" ? (data.total === 1 ? "administrator" : "administrators") : data.total === 1 ? "customer" : "customers"}${query.q ? " match your search" : ""}.`}
      />

      <Card bodyClassName="space-y-4">
        <FilterBar
          fields={[
            {
              kind: "search",
              name: "q",
              label: "Search",
              placeholder: "Name, email or telephone",
            },
            {
              kind: "select",
              name: "role",
              label: "Show",
              any: "Customers",
              options: [{ value: "admin", label: "Administrators" }],
            },
            {
              kind: "select",
              name: "sort",
              label: "Sort by",
              any: "Newest first",
              options: [
                { value: "oldest", label: "Oldest first" },
                { value: "name", label: "Name: A to Z" },
              ],
            },
          ]}
        />
      </Card>

      <p className="text-muted mt-5 flex items-start gap-3 text-xs leading-relaxed">
        <ShieldCheck
          className="text-gold/70 mt-0.5 size-3.5 shrink-0"
          strokeWidth={1.5}
        />
        <span>
          Only what is needed to look after customers is shown. Passwords and
          sign-in tokens are never visible here, and an account&rsquo;s status
          is read from the sign-in service rather than changed from this page.
        </span>
      </p>

      <div className="mt-6">
        {data.items.length === 0 ? (
          <EmptyPanel
            icon={<Users className="size-7" strokeWidth={1.2} />}
            title={filtersOn ? "No one matches" : "No customers yet"}
            action={
              filtersOn ? { label: "Clear filters", href: here } : undefined
            }
          >
            {filtersOn
              ? "No account fits that search."
              : "Nobody has registered yet. Customers appear here as soon as they create an account."}
          </EmptyPanel>
        ) : (
          <>
            <div className="border-ivory/10 relative hidden overflow-x-auto border md:block">
              <table className="w-full min-w-[52rem] text-left">
                <caption className="sr-only">Customers</caption>
                <thead>
                  <tr className="border-ivory/10 text-muted border-b text-[0.65rem] tracking-[0.16em] uppercase">
                    <th scope="col" className="px-5 py-4 font-semibold">
                      Customer
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Registered
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-4 text-right font-semibold"
                    >
                      Saved cars
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-4 text-right font-semibold"
                    >
                      Enquiries
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-4 text-right font-semibold"
                    >
                      Test drives
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-ivory/[0.06] divide-y">
                  {data.items.map((customer) => (
                    <tr
                      key={customer.id}
                      className="hover:bg-ivory/[0.025] transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`${here}/${customer.id}`}
                          className="group flex items-center gap-4"
                        >
                          <Initials text={initialsOf(customer)} />
                          <span className="min-w-0">
                            <span className="text-ivory group-hover:text-gold block truncate text-sm transition-colors">
                              {customer.name?.trim() || "No name given"}
                            </span>
                            <span className="text-muted block truncate text-xs">
                              {customer.email ?? "No email"}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="text-muted px-4 py-3.5 text-xs whitespace-nowrap">
                        {formatDate(customer.createdAt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <Status customer={customer} />
                      </td>
                      <td className="text-silver px-4 py-3.5 text-right text-sm tabular-nums">
                        {formatNumber(customer.wishlistCount)}
                      </td>
                      <td className="text-silver px-4 py-3.5 text-right text-sm tabular-nums">
                        {formatNumber(customer.enquiryCount)}
                      </td>
                      <td className="text-silver px-5 py-3.5 text-right text-sm tabular-nums">
                        {formatNumber(customer.bookingCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="space-y-4 md:hidden">
              {data.items.map((customer) => (
                <li key={customer.id}>
                  <Link
                    href={`${here}/${customer.id}`}
                    className="border-ivory/10 block border bg-white/[0.025] p-4"
                  >
                    <span className="flex items-center gap-4">
                      <Initials text={initialsOf(customer)} />
                      <span className="min-w-0">
                        <span className="text-ivory block truncate">
                          {customer.name?.trim() || "No name given"}
                        </span>
                        <span className="text-muted block truncate text-xs">
                          {customer.email ?? "No email"}
                        </span>
                      </span>
                    </span>
                    <span className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                      <Status customer={customer} />
                      <span className="text-muted text-xs">
                        {customer.wishlistCount} saved · {customer.enquiryCount}{" "}
                        enquiries · {customer.bookingCount} drives
                      </span>
                    </span>
                  </Link>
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
            noun="accounts"
          />
        )}
      </div>
    </>
  );
}

export function CustomerDetailView({
  detail,
  preview = false,
}: {
  detail: CustomerDetail;
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  const { customer, wishlist, enquiries, bookings, deletion } = detail;

  return (
    <>
      <BackLink href={`${base}/customers`}>All customers</BackLink>
      <AdminHeader
        eyebrow="Customer"
        title={customer.name?.trim() || "No name given"}
        description={customer.email ?? undefined}
      >
        <Status customer={customer} />
      </AdminHeader>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card
            title={`Saved cars · ${formatNumber(wishlist.length)}`}
            aside={<Heart className="text-gold/70 size-4" strokeWidth={1.4} />}
          >
            {wishlist.length === 0 ? (
              <p className="text-muted text-sm">
                This customer has not saved any car.
              </p>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {wishlist.map((car) => (
                  <li
                    key={car.id}
                    className="border-ivory/10 flex items-center gap-4 border p-3"
                  >
                    <span className="bg-charcoal relative block h-14 w-20 shrink-0 overflow-hidden">
                      {car.cover ? (
                        <Image
                          src={car.cover}
                          alt=""
                          fill
                          sizes="5rem"
                          className="object-cover"
                        />
                      ) : (
                        <CarFront
                          className="text-muted/50 absolute inset-0 m-auto size-5"
                          strokeWidth={1.2}
                        />
                      )}
                    </span>
                    <Link
                      href={`${base}/vehicles/${car.id}`}
                      className="text-ivory hover:text-gold min-w-0 truncate text-sm transition-colors"
                    >
                      {car.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={`Enquiries · ${formatNumber(enquiries.length)}`}
            aside={
              <MessageSquare
                className="text-gold/70 size-4"
                strokeWidth={1.4}
              />
            }
          >
            <EnquiryMiniList
              items={enquiries}
              empty="This customer has not sent an enquiry."
              basePath={`${base}/enquiries`}
            />
          </Card>

          <Card
            title={`Test-drive requests · ${formatNumber(bookings.length)}`}
            aside={
              <CalendarClock
                className="text-gold/70 size-4"
                strokeWidth={1.4}
              />
            }
          >
            <BookingMiniList
              items={bookings}
              empty="This customer has not requested a test drive."
              basePath={`${base}/bookings`}
            />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Account">
            <dl className="space-y-5">
              <Fact label="Email">
                <span className="flex items-center gap-2">
                  <Mail
                    className="text-gold/70 size-3.5 shrink-0"
                    strokeWidth={1.5}
                  />
                  {customer.email ?? "—"}
                </span>
              </Fact>
              <Fact label="Telephone">
                <span className="flex items-center gap-2">
                  <Phone
                    className="text-gold/70 size-3.5 shrink-0"
                    strokeWidth={1.5}
                  />
                  {customer.phone ?? "Not given"}
                </span>
              </Fact>
              <Fact label="Registered">
                {formatDateTime(customer.createdAt)}
              </Fact>
              <Fact label="Email address">
                {customer.emailConfirmed ? "Confirmed" : "Not confirmed yet"}
              </Fact>
              <Fact label="Role">
                {customer.role === "admin" ? "Administrator" : "Customer"}
              </Fact>
            </dl>
          </Card>
          {deletion && (
            <Card title="Deletion request">
              <dl className="space-y-4">
                <Fact label="State">
                  {deletion.status === "pending"
                    ? "Waiting for a decision"
                    : deletion.status === "withdrawn"
                      ? "Withdrawn by the customer"
                      : "Declined"}
                </Fact>
                <Fact label="Asked on">{formatDate(deletion.createdAt)}</Fact>
                {deletion.reason && (
                  <Fact label="Reason given">{deletion.reason}</Fact>
                )}
              </dl>
              <p className="text-muted mt-5 text-xs leading-relaxed">
                Accounts are removed by an administrator from the Supabase
                dashboard, after checking the request (docs/backend/README.md).
              </p>
            </Card>
          )}
          <p className="text-muted text-xs leading-relaxed">
            An account&rsquo;s status cannot be changed from here: pausing or
            deleting one needs a secret key that this site deliberately keeps
            out of its code.
          </p>
        </aside>
      </div>
    </>
  );
}
