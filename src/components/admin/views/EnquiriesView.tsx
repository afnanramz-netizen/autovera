import Link from "next/link";
import { Inbox, Mail, Phone, StickyNote } from "lucide-react";
import {
  EnquiryNoteForm,
  EnquiryReplyForm,
  EnquiryStatusButtons,
} from "@/components/admin/EnquiryControls";
import { FilterBar } from "@/components/admin/FilterBar";
import { ActivityList } from "@/components/admin/lists";
import {
  AdminHeader,
  BackLink,
  Card,
  EmptyPanel,
  EnquiryPill,
  Fact,
  Pager,
} from "@/components/admin/ui";
import { ENQUIRY_STATUS_LABEL } from "@/lib/admin/labels";
import { formatDateTime, formatNumber } from "@/lib/admin/format";
import type {
  EnquiryDetail,
  EnquiryItem,
  Paged,
  VehicleLabel,
} from "@/lib/admin/types";
import { ENQUIRY_STATUSES, type EnquiryQuery } from "@/lib/validation/admin";
import { cn } from "@/lib/utils";

const excerpt = (text: string, max = 110) =>
  text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;

export function EnquiriesView({
  data,
  query,
  vehicles,
  preview = false,
}: {
  data: Paged<EnquiryItem>;
  query: EnquiryQuery;
  vehicles: VehicleLabel[];
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";
  const here = `${base}/enquiries`;
  const filtersOn = Boolean(query.q || query.vehicle || query.status);
  const params = {
    q: query.q,
    status: query.status,
    vehicle: query.vehicle,
    sort: query.sort === "newest" ? "" : query.sort,
  };
  const tab = (status: string) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...params, status }))
      if (value) search.set(key, value);
    const text = search.toString();
    return text ? `${here}?${text}` : here;
  };

  return (
    <>
      <AdminHeader
        eyebrow="Customer relations"
        title="Enquiries"
        description={`${formatNumber(data.total)} ${data.total === 1 ? "enquiry" : "enquiries"}${filtersOn ? " match your filters" : " in total"}.`}
      />

      <nav
        aria-label="Status"
        className="border-ivory/10 mb-6 flex [scrollbar-width:none] overflow-x-auto border-b [&::-webkit-scrollbar]:hidden"
      >
        {(
          [
            ["", "All"],
            ...ENQUIRY_STATUSES.map(
              (status) => [status, ENQUIRY_STATUS_LABEL[status]] as const,
            ),
          ] as const
        ).map(([value, name]) => {
          const active = query.status === value;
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
              placeholder: "Customer, email or message",
            },
            {
              kind: "select",
              name: "vehicle",
              label: "Vehicle",
              any: "All vehicles",
              options: vehicles.map((vehicle) => ({
                value: vehicle.id,
                label: vehicle.name,
              })),
            },
            {
              kind: "select",
              name: "sort",
              label: "Sort by",
              any: "Newest first",
              options: [{ value: "oldest", label: "Oldest first" }],
            },
          ]}
        />
      </Card>

      <div className="mt-6">
        {data.items.length === 0 ? (
          <EmptyPanel
            icon={<Inbox className="size-7" strokeWidth={1.2} />}
            title={filtersOn ? "No enquiries match" : "No enquiries yet"}
            action={
              filtersOn ? { label: "Clear filters", href: here } : undefined
            }
          >
            {filtersOn
              ? "Nothing fits those filters."
              : "When a customer sends an enquiry from a car's page, it appears here, ready to answer."}
          </EmptyPanel>
        ) : (
          <>
            <div className="border-ivory/10 relative hidden overflow-x-auto border md:block">
              <table className="w-full min-w-[52rem] text-left">
                <caption className="sr-only">Enquiries</caption>
                <thead>
                  <tr className="border-ivory/10 text-muted border-b text-[0.65rem] tracking-[0.16em] uppercase">
                    <th scope="col" className="px-5 py-4 font-semibold">
                      Customer
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      About
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Message
                    </th>
                    <th scope="col" className="px-4 py-4 font-semibold">
                      Received
                    </th>
                    <th scope="col" className="px-5 py-4 font-semibold">
                      Status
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
                          className="group block"
                        >
                          <span className="text-ivory group-hover:text-gold block text-sm transition-colors">
                            {item.name}
                          </span>
                          <span className="text-muted block text-xs">
                            {item.email}
                          </span>
                        </Link>
                      </td>
                      <td className="text-silver max-w-52 truncate px-4 py-3.5 text-sm">
                        {item.vehicle?.name ??
                          (item.general
                            ? "General enquiry"
                            : "A car no longer listed")}
                      </td>
                      <td className="text-muted max-w-sm px-4 py-3.5 text-xs leading-relaxed break-words">
                        {excerpt(item.message)}
                      </td>
                      <td className="text-muted px-4 py-3.5 text-xs whitespace-nowrap">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <EnquiryPill status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-4 md:hidden">
              {data.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`${here}/${item.id}`}
                    className="border-ivory/10 block border bg-white/[0.025] p-4"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="text-ivory block">{item.name}</span>
                        <span className="text-muted block truncate text-xs">
                          {item.vehicle?.name ?? "General enquiry"}
                        </span>
                      </span>
                      <EnquiryPill status={item.status} />
                    </span>
                    <span className="text-muted mt-3 block text-xs leading-relaxed break-words">
                      {excerpt(item.message, 90)}
                    </span>
                    <span className="text-muted/70 mt-3 block text-[0.68rem]">
                      {formatDateTime(item.createdAt)}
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
            noun="enquiries"
          />
        )}
      </div>
    </>
  );
}

export function EnquiryDetailView({
  enquiry,
  preview = false,
}: {
  enquiry: EnquiryDetail;
  preview?: boolean;
}) {
  const base = preview ? "/dev/admin" : "/admin";

  return (
    <>
      <BackLink href={`${base}/enquiries`}>All enquiries</BackLink>
      <AdminHeader
        eyebrow="Enquiry"
        title={enquiry.name}
        description={`Received ${formatDateTime(enquiry.createdAt)}`}
      >
        <EnquiryPill status={enquiry.status} />
      </AdminHeader>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="space-y-6">
          <Card title="What the customer wrote">
            <p className="text-ivory text-[0.95rem] leading-relaxed break-words whitespace-pre-line">
              {enquiry.message}
            </p>
            <p className="text-muted mt-5 text-xs">
              Kept exactly as it was submitted.
            </p>
          </Card>

          <Card title={enquiry.response ? "Reply" : "Write a reply"}>
            {enquiry.response && (
              <p className="border-gold/30 text-silver mb-6 border-l-2 pl-4 text-sm leading-relaxed break-words whitespace-pre-line">
                {enquiry.response}
              </p>
            )}
            <EnquiryReplyForm id={enquiry.id} existing={enquiry.response} />
          </Card>

          <Card
            title={`Internal notes · ${formatNumber(enquiry.notes.length)}`}
            aside={
              <StickyNote className="text-gold/70 size-4" strokeWidth={1.4} />
            }
          >
            {enquiry.notes.length > 0 && (
              <ul className="divide-ivory/[0.07] mb-6 divide-y">
                {enquiry.notes.map((note) => (
                  <li key={note.id} className="py-4 first:pt-0">
                    <p className="text-ivory text-sm leading-relaxed break-words whitespace-pre-line">
                      {note.note}
                    </p>
                    <p className="text-muted mt-2 text-xs">
                      {note.author ?? "An administrator"} ·{" "}
                      <time dateTime={note.createdAt}>
                        {formatDateTime(note.createdAt)}
                      </time>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <EnquiryNoteForm id={enquiry.id} />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Status">
            <EnquiryStatusButtons id={enquiry.id} status={enquiry.status} />
            <p className="text-muted mt-4 text-xs leading-relaxed">
              Each change is written to the history below, and the customer is
              notified of the new status.
            </p>
          </Card>
          <Card title="Customer">
            <dl className="space-y-5">
              <Fact label="Name">{enquiry.name}</Fact>
              <Fact label="Email">
                <span className="flex items-center gap-2">
                  <Mail
                    className="text-gold/70 size-3.5 shrink-0"
                    strokeWidth={1.5}
                  />
                  {enquiry.email}
                </span>
              </Fact>
              {enquiry.phone && (
                <Fact label="Telephone">
                  <span className="flex items-center gap-2">
                    <Phone
                      className="text-gold/70 size-3.5 shrink-0"
                      strokeWidth={1.5}
                    />
                    {enquiry.phone}
                  </span>
                </Fact>
              )}
              <Fact label="Account">
                <Link
                  href={`${base}/customers/${enquiry.userId}`}
                  className="text-gold hover:text-gold-soft"
                >
                  View customer
                </Link>
              </Fact>
            </dl>
          </Card>
          <Card title="About">
            {enquiry.vehicle ? (
              <Link
                href={`${base}/vehicles/${enquiry.vehicle.id}`}
                className="text-ivory hover:text-gold block text-sm transition-colors"
              >
                {enquiry.vehicle.name}
              </Link>
            ) : (
              <p className="text-silver text-sm">
                {enquiry.general
                  ? "A general enquiry, not about one car."
                  : "A car that is no longer listed."}
              </p>
            )}
          </Card>
          <Card title="History">
            <ActivityList
              items={enquiry.history}
              compact
              empty="No change has been made to this enquiry yet."
            />
          </Card>
        </aside>
      </div>
    </>
  );
}
