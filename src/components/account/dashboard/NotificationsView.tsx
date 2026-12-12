import Link from "next/link";
import { Bell } from "lucide-react";
import {
  MarkAllReadButton,
  MarkReadButton,
} from "@/components/account/dashboard/actions";
import {
  DashboardHeader,
  EmptyState,
  Pagination,
} from "@/components/account/dashboard/ui";
import type { NotificationItem, Paged } from "@/lib/account/dashboard-types";
import { formatDay } from "@/lib/account/format";
import type { NotificationKind } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

/*
  The visitor's notifications.

  Every one of these was written by the database itself when something real
  happened to this account: a request arrived or changed, an enquiry was
  answered, the password or email changed. The website cannot write one.

  The list is as fresh as the page: it is read again each time the page is
  opened or something on it is changed. It does not update by itself while
  the page sits open.
*/

export function NotificationsHeader({ unread }: { unread?: number }) {
  return (
    <DashboardHeader
      eyebrow="Notifications"
      title={
        <>
          Your <em className="text-gold">notifications</em>
        </>
      }
      description="What has happened to your requests, your enquiries and your account."
    >
      {unread !== undefined && unread > 0 && <MarkAllReadButton />}
    </DashboardHeader>
  );
}

const ABOUT: Record<NotificationKind, { label: string; link: string }> = {
  booking_received: { label: "Test drive", link: "View your test drives" },
  booking_status: { label: "Test drive", link: "View your test drives" },
  enquiry_status: { label: "Enquiry", link: "View your enquiries" },
  account: { label: "Account", link: "Open settings" },
};

export function NotificationsView({
  list,
  unread,
}: {
  list: Paged<NotificationItem>;
  unread: number;
}) {
  if (list.total === 0) {
    return (
      <div className="mt-10">
        <EmptyState
          icon={<Bell className="size-10" strokeWidth={1} />}
          title="No notifications yet"
        >
          A notification appears here when a test-drive request of yours is
          received or changes, when an enquiry is answered, and when your
          password or email address changes.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <p aria-live="polite" className="text-muted mt-8 text-sm">
        <span className="text-ivory font-serif text-2xl">{unread}</span> unread
        of {list.total}
      </p>

      <ul className="border-ivory/10 mt-6 border-t">
        {list.items.map((item) => {
          const isUnread = item.readAt === null;
          return (
            <li
              key={item.id}
              className={cn(
                "border-ivory/10 flex gap-4 border-b py-5 md:gap-5",
                isUnread && "bg-gold/[0.04] -mx-4 px-4 md:-mx-5 md:px-5",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  isUnread ? "bg-gold" : "bg-ivory/15",
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                  {ABOUT[item.kind].label} · {formatDay(item.createdAt)}
                  {isUnread && <span className="text-gold"> · Unread</span>}
                </p>
                <h2
                  className={cn(
                    "mt-1.5 text-sm",
                    isUnread ? "text-ivory font-semibold" : "text-silver",
                  )}
                >
                  {item.title}
                </h2>
                <p className="text-muted mt-1.5 text-sm leading-relaxed break-words">
                  {item.body}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-6">
                  <Link
                    href={item.href}
                    className="text-silver hover:text-gold flex h-10 items-center text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300"
                  >
                    {ABOUT[item.kind].link}
                  </Link>
                  {isUnread && (
                    <MarkReadButton id={item.id} title={item.title} />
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
        basePath="/account/notifications"
      />

      <p className="text-muted/80 mt-10 text-xs leading-relaxed">
        This list is read again each time you open this page. Your 200 most
        recent notifications are kept.
      </p>
    </>
  );
}
