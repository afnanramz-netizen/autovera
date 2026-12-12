import type { Metadata } from "next";
import { Suspense } from "react";
import {
  NotificationsHeader,
  NotificationsView,
} from "@/components/account/dashboard/NotificationsView";
import {
  AccountProblemNotice,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { loadNotifications, requireAccount } from "@/lib/account/dashboard";
import { pageNumber } from "@/lib/validation/dashboard";

export const metadata: Metadata = { title: "Notifications" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/*
  The heading carries the "Mark all as read" button, which is only offered
  when something is unread, so here the heading waits for the list too.
*/
async function Notifications({ searchParams }: { searchParams: SearchParams }) {
  const account = await requireAccount("/account/notifications");
  if (account.state !== "ready") {
    return (
      <>
        <NotificationsHeader />
        <AccountProblemNotice problem={account.state} />
      </>
    );
  }
  const result = await loadNotifications(
    account,
    pageNumber((await searchParams).page),
  );
  if (result.state !== "ready") {
    return (
      <>
        <NotificationsHeader />
        <AccountProblemNotice problem={result.state} />
      </>
    );
  }
  const unread = result.unread ?? 0;
  return (
    <>
      <NotificationsHeader unread={unread} />
      <NotificationsView list={result.list} unread={unread} />
    </>
  );
}

export default function AccountNotificationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={
        <>
          <NotificationsHeader />
          <ListSkeleton />
        </>
      }
    >
      <Notifications searchParams={searchParams} />
    </Suspense>
  );
}
