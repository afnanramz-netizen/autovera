import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { ListSkeleton } from "@/components/admin/ui";
import { BookingsView } from "@/components/admin/views/BookingsView";
import { loadBookings, loadPreferences } from "@/lib/admin/data";
import { parseBookingQuery } from "@/lib/validation/admin";

export const metadata = { title: "Bookings" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Bookings({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const gate = await adminGate("/admin/bookings");
  if (!gate.ok) return gate.view;
  const query = parseBookingQuery(raw);
  const preferences = await loadPreferences(gate.admin);
  const bookings = await loadBookings(gate.admin, query, preferences.pageSize);
  const problem = loadedProblem(bookings);
  if (problem || bookings.state !== "ready") return problem;
  return <BookingsView data={bookings.data} query={query} />;
}

export default function AdminBookingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Bookings searchParams={searchParams} />
    </Suspense>
  );
}
