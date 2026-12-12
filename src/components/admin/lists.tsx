import Link from "next/link";
import {
  CalendarClock,
  CarFront,
  CircleCheck,
  History,
  ImagePlus,
  MessageSquare,
  ShieldCheck,
  Tag,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { BookingPill, Cell, EnquiryPill } from "@/components/admin/ui";
import { ACTION_LABEL } from "@/lib/admin/labels";
import { formatCalendar, formatDateTime } from "@/lib/admin/format";
import type { ActivityItem, BookingItem, EnquiryItem } from "@/lib/admin/types";
import type { AdminAction } from "@/lib/supabase/database.types";

/* The short lists the overview, the activity page and the detail pages share. */

const ACTION_ICON: Record<AdminAction, LucideIcon> = {
  vehicle_created: CarFront,
  vehicle_updated: CarFront,
  vehicle_deleted: Trash2,
  vehicle_sold: Tag,
  vehicle_images_changed: ImagePlus,
  brand_created: Tag,
  enquiry_status_changed: MessageSquare,
  enquiry_replied: MessageSquare,
  enquiry_note_added: MessageSquare,
  booking_status_changed: CalendarClock,
  deletion_request_updated: UserRound,
  role_changed: ShieldCheck,
  settings_updated: CircleCheck,
};

/** Who did it, in words. */
export function actorOf(item: ActivityItem) {
  if (item.adminName?.trim()) return item.adminName.trim();
  return item.adminId ? "An administrator" : "Database console";
}

export function ActivityList({
  items,
  empty,
  compact = false,
}: {
  items: ActivityItem[];
  empty: string;
  compact?: boolean;
}) {
  if (items.length === 0) {
    return (
      <p className="text-muted flex items-center gap-3 py-6 text-sm leading-relaxed">
        <History className="text-gold/70 size-4 shrink-0" strokeWidth={1.4} />
        {empty}
      </p>
    );
  }
  return (
    <ol className="relative">
      <span
        aria-hidden
        className="bg-ivory/10 absolute top-3 bottom-3 left-[1.05rem] w-px"
      />
      {items.map((item) => {
        const Icon = ACTION_ICON[item.action] ?? History;
        return (
          <li key={item.id} className="relative flex gap-4 py-3">
            <span className="border-gold/30 bg-charcoal text-gold relative z-10 flex size-[2.15rem] shrink-0 items-center justify-center rounded-full border">
              <Icon className="size-3.5" strokeWidth={1.5} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="tracking-luxe text-gold/90 text-[0.56rem] font-semibold uppercase">
                {ACTION_LABEL[item.action] ?? item.action}
              </p>
              <p className="text-ivory mt-1 text-sm leading-snug break-words">
                {item.description}
              </p>
              <p className="text-muted mt-1 text-xs">
                <time dateTime={item.createdAt}>
                  {formatDateTime(item.createdAt)}
                </time>
                {!compact && <> · {actorOf(item)}</>}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function EnquiryMiniList({
  items,
  empty,
  basePath = "/admin/enquiries",
}: {
  items: EnquiryItem[];
  empty: string;
  basePath?: string;
}) {
  if (items.length === 0)
    return <p className="text-muted py-6 text-sm leading-relaxed">{empty}</p>;
  return (
    <ul className="divide-ivory/[0.07] -my-2 divide-y">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`${basePath}/${item.id}`}
            className="hover:bg-ivory/[0.03] -mx-3 flex items-center gap-4 px-3 py-3.5 transition-colors"
          >
            <Cell
              className="flex-1"
              primary={item.name}
              secondary={
                item.vehicle?.name ??
                (item.general ? "General enquiry" : "A car no longer listed")
              }
            />
            <div className="hidden text-right sm:block">
              <p className="text-muted text-xs">
                {formatDateTime(item.createdAt)}
              </p>
            </div>
            <EnquiryPill status={item.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function BookingMiniList({
  items,
  empty,
  basePath = "/admin/bookings",
}: {
  items: BookingItem[];
  empty: string;
  basePath?: string;
}) {
  if (items.length === 0)
    return <p className="text-muted py-6 text-sm leading-relaxed">{empty}</p>;
  return (
    <ul className="divide-ivory/[0.07] -my-2 divide-y">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`${basePath}/${item.id}`}
            className="hover:bg-ivory/[0.03] -mx-3 flex items-center gap-4 px-3 py-3.5 transition-colors"
          >
            <Cell
              className="flex-1"
              primary={item.vehicle?.name ?? "A car no longer listed"}
              secondary={`${item.contactName} · ${formatCalendar(item.date)}, ${item.time}`}
            />
            <BookingPill status={item.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
