import { notFound } from "next/navigation";
import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { CardsSkeleton } from "@/components/admin/ui";
import { CustomerDetailView } from "@/components/admin/views/CustomersView";
import { loadCustomer } from "@/lib/admin/data";
import { idSchema } from "@/lib/validation/admin";

export const metadata = { title: "Customer" };

// Every detail page is built for one signed-in administrator at request time and
// has no shareable page frame to prepare in advance, so it is allowed to render
// when asked for instead of being prepared at build time.
export const instant = false;

async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gate = await adminGate(`/admin/customers/${encodeURIComponent(id)}`);
  if (!gate.ok) return gate.view;
  if (!idSchema.safeParse({ id }).success) notFound();
  const customer = await loadCustomer(gate.admin, id);
  const problem = loadedProblem(customer);
  if (problem || customer.state !== "ready") return problem;
  if (!customer.data) notFound();
  return <CustomerDetailView detail={customer.data} />;
}

export default function AdminCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <Customer params={params} />
    </Suspense>
  );
}
