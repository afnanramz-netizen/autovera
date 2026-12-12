import Link from "next/link";
import { MessageSquare } from "lucide-react";
import {
  DashboardHeader,
  EmptyState,
  EnquiryStatusBadge,
  Pagination,
} from "@/components/account/dashboard/ui";
import { Button } from "@/components/ui/Button";
import type { EnquiryItem, Paged } from "@/lib/account/dashboard-types";
import { formatDay } from "@/lib/account/format";
import type { EnquiryStatus } from "@/lib/supabase/database.types";

/*
  The visitor's enquiries: what they wrote, what it was about, where it
  stands, and AUTOVÉRA's reply when there is one.

  Only the visitor's own enquiries can reach this page: the query names
  their id, and the database refuses anyone else's rows whatever is asked.
*/

export function EnquiriesHeader() {
  return (
    <DashboardHeader
      eyebrow="Enquiries"
      title={
        <>
          Your <em className="text-gold">enquiries</em>
        </>
      }
      description="The messages you have sent to AUTOVÉRA, and any replies."
    >
      <Button href="/contact">New Enquiry</Button>
    </DashboardHeader>
  );
}

const WHAT_IT_MEANS: Record<EnquiryStatus, string> = {
  new: "Stored with your account. Nobody has picked it up yet.",
  in_progress: "AUTOVÉRA is looking into it.",
  answered: "AUTOVÉRA has responded.",
  closed: "This enquiry is closed.",
};

export function EnquiriesView({ list }: { list: Paged<EnquiryItem> }) {
  if (list.total === 0) {
    return (
      <div className="mt-10">
        <EmptyState
          icon={<MessageSquare className="size-10" strokeWidth={1} />}
          title="No enquiries yet"
          action={{ label: "Send an Enquiry", href: "/contact" }}
          secondaryAction={{ label: "Explore Cars", href: "/inventory" }}
        >
          Ask about a particular car from its page, or send a general question.
          Each one is kept here with its status and any reply.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <p className="border-ivory/10 text-muted mt-8 border px-5 py-4 text-xs leading-relaxed">
        AUTOVÉRA is a demonstration site. An enquiry is stored with your
        account, and its status or a reply appears here only if the site&apos;s
        administrator adds one.
      </p>

      <p aria-live="polite" className="text-muted mt-8 text-sm">
        <span className="text-ivory font-serif text-2xl">{list.total}</span>{" "}
        {list.total === 1 ? "enquiry" : "enquiries"}
      </p>

      <ul className="mt-6 space-y-5">
        {list.items.map((item) => (
          <li
            key={item.id}
            className="border-ivory/10 bg-card/40 border p-5 md:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                  {item.general ? "General enquiry" : "About"}
                </p>
                <h2 className="text-ivory mt-1.5 font-serif text-2xl leading-tight font-light">
                  {item.general ? (
                    "A general question"
                  ) : item.vehicle ? (
                    <Link
                      href={`/inventory/${item.vehicle.slug}`}
                      className="hover:text-gold transition-colors duration-300"
                    >
                      {item.vehicle.name}
                    </Link>
                  ) : (
                    "A vehicle no longer listed"
                  )}
                </h2>
              </div>
              <EnquiryStatusBadge status={item.status} />
            </div>

            <p className="text-muted mt-5 text-[0.65rem] tracking-[0.18em] uppercase">
              Your message · {formatDay(item.createdAt)}
            </p>
            <p className="text-silver mt-2 text-sm leading-relaxed break-words whitespace-pre-line">
              {item.message}
            </p>

            {item.response && (
              <div className="border-gold/40 mt-6 border-l-2 pl-5">
                <p className="text-gold text-[0.65rem] font-semibold tracking-[0.18em] uppercase">
                  Reply from AUTOVÉRA · {formatDay(item.updatedAt)}
                </p>
                <p className="text-ivory mt-2 text-sm leading-relaxed break-words whitespace-pre-line">
                  {item.response}
                </p>
              </div>
            )}

            <div className="border-ivory/10 mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t pt-4">
              <p className="text-muted text-xs leading-relaxed">
                {WHAT_IT_MEANS[item.status]}
                {formatDay(item.updatedAt) !== formatDay(item.createdAt) &&
                  ` Last changed ${formatDay(item.updatedAt)}.`}
              </p>
              {item.vehicle && (
                <Link
                  href={`/inventory/${item.vehicle.slug}`}
                  className="text-silver hover:text-gold text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300"
                >
                  View the listing
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Pagination
        page={list.page}
        pages={list.pages}
        basePath="/account/enquiries"
      />
    </>
  );
}
