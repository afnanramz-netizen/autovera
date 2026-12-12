import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { ListSkeleton } from "@/components/admin/ui";
import { EnquiriesView } from "@/components/admin/views/EnquiriesView";
import {
  loadEnquiredVehicles,
  loadEnquiries,
  loadPreferences,
} from "@/lib/admin/data";
import { parseEnquiryQuery } from "@/lib/validation/admin";

export const metadata = { title: "Enquiries" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Enquiries({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const gate = await adminGate("/admin/enquiries");
  if (!gate.ok) return gate.view;
  const query = parseEnquiryQuery(raw);
  const preferences = await loadPreferences(gate.admin);
  const [enquiries, vehicles] = await Promise.all([
    loadEnquiries(gate.admin, query, preferences.pageSize),
    loadEnquiredVehicles(gate.admin.supabase),
  ]);
  const problem = loadedProblem(enquiries);
  if (problem || enquiries.state !== "ready") return problem;
  return (
    <EnquiriesView data={enquiries.data} query={query} vehicles={vehicles} />
  );
}

export default function AdminEnquiriesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Enquiries searchParams={searchParams} />
    </Suspense>
  );
}
