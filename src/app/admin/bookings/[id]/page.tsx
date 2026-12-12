import { notFound } from "next/navigation";
import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { CardsSkeleton } from "@/components/admin/ui";
import { BookingDetailView } from "@/components/admin/views/BookingsView";
import { loadBooking } from "@/lib/admin/data";
import { idSchema } from "@/lib/validation/admin";

export const metadata = { title: "Test-drive request" };

// Every detail page is built for one signed-in administrator at request time and
// has no shareable page frame to prepare in advance, so it is allowed to render
// when asked for instead of being prepared at build time.
export const instant = false;

async function Booking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gate = await adminGate(`/admin/bookings/${encodeURIComponent(id)}`);
  if (!gate.ok) return gate.view;
  if (!idSchema.safeParse({ id }).success) notFound();
  const booking = await loadBooking(gate.admin, id);
  const problem = loadedProblem(booking);
  if (problem || booking.state !== "ready") return problem;
  if (!booking.data) notFound();
  return <BookingDetailView booking={booking.data} />;
}

export default function AdminBookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <Booking params={params} />
    </Suspense>
  );
}
