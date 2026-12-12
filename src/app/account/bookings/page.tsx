import type { Metadata } from "next";
import { Suspense } from "react";
import {
  BookingsHeader,
  BookingsView,
} from "@/components/account/dashboard/BookingsView";
import {
  AccountProblemNotice,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { loadBookings, requireAccount } from "@/lib/account/dashboard";
import { pageNumber } from "@/lib/validation/dashboard";

export const metadata: Metadata = { title: "Test Drives" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/*
  Only the signed-in visitor's own rows are read: the query names the id
  from their checked session, and the database refuses anyone else's.
  "?page=" picks a page of the list and nothing else.
*/
async function Bookings({ searchParams }: { searchParams: SearchParams }) {
  const account = await requireAccount("/account/bookings");
  if (account.state !== "ready") {
    return <AccountProblemNotice problem={account.state} />;
  }
  const result = await loadBookings(
    account,
    pageNumber((await searchParams).page),
  );
  if (result.state !== "ready") {
    return <AccountProblemNotice problem={result.state} />;
  }
  return <BookingsView list={result.list} />;
}

export default function AccountBookingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <>
      <BookingsHeader />
      <Suspense fallback={<ListSkeleton />}>
        <Bookings searchParams={searchParams} />
      </Suspense>
    </>
  );
}
