import { notFound } from "next/navigation";
import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { CardsSkeleton } from "@/components/admin/ui";
import { EnquiryDetailView } from "@/components/admin/views/EnquiriesView";
import { loadEnquiry } from "@/lib/admin/data";
import { idSchema } from "@/lib/validation/admin";

export const metadata = { title: "Enquiry" };

// Every detail page is built for one signed-in administrator at request time and
// has no shareable page frame to prepare in advance, so it is allowed to render
// when asked for instead of being prepared at build time.
export const instant = false;

async function Enquiry({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gate = await adminGate(`/admin/enquiries/${encodeURIComponent(id)}`);
  if (!gate.ok) return gate.view;
  if (!idSchema.safeParse({ id }).success) notFound();
  const enquiry = await loadEnquiry(gate.admin, id);
  const problem = loadedProblem(enquiry);
  if (problem || enquiry.state !== "ready") return problem;
  if (!enquiry.data) notFound();
  return <EnquiryDetailView enquiry={enquiry.data} />;
}

export default function AdminEnquiryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <Enquiry params={params} />
    </Suspense>
  );
}
