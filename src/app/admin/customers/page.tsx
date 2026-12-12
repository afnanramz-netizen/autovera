import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { ListSkeleton } from "@/components/admin/ui";
import { CustomersView } from "@/components/admin/views/CustomersView";
import { loadCustomers, loadPreferences } from "@/lib/admin/data";
import { parseCustomerQuery } from "@/lib/validation/admin";

export const metadata = { title: "Customers" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Customers({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const gate = await adminGate("/admin/customers");
  if (!gate.ok) return gate.view;
  const query = parseCustomerQuery(raw);
  const preferences = await loadPreferences(gate.admin);
  const customers = await loadCustomers(
    gate.admin,
    query,
    preferences.pageSize,
  );
  const problem = loadedProblem(customers);
  if (problem || customers.state !== "ready") return problem;
  return <CustomersView data={customers.data} query={query} />;
}

export default function AdminCustomersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Customers searchParams={searchParams} />
    </Suspense>
  );
}
