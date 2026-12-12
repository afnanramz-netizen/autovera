import type { Metadata } from "next";
import { Suspense } from "react";
import {
  EnquiriesHeader,
  EnquiriesView,
} from "@/components/account/dashboard/EnquiriesView";
import {
  AccountProblemNotice,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { loadEnquiries, requireAccount } from "@/lib/account/dashboard";
import { pageNumber } from "@/lib/validation/dashboard";

export const metadata: Metadata = { title: "Enquiries" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/*
  Only the signed-in visitor's own rows are read: the query names the id
  from their checked session, and the database refuses anyone else's.
  "?page=" picks a page of the list and nothing else.
*/
async function Enquiries({ searchParams }: { searchParams: SearchParams }) {
  const account = await requireAccount("/account/enquiries");
  if (account.state !== "ready") {
    return <AccountProblemNotice problem={account.state} />;
  }
  const result = await loadEnquiries(
    account,
    pageNumber((await searchParams).page),
  );
  if (result.state !== "ready") {
    return <AccountProblemNotice problem={result.state} />;
  }
  return <EnquiriesView list={result.list} />;
}

export default function AccountEnquiriesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <>
      <EnquiriesHeader />
      <Suspense fallback={<ListSkeleton />}>
        <Enquiries searchParams={searchParams} />
      </Suspense>
    </>
  );
}
