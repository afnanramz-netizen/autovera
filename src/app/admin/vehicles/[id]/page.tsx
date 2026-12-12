import { notFound } from "next/navigation";
import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { CardsSkeleton } from "@/components/admin/ui";
import { VehicleEditView } from "@/components/admin/views/VehicleEditView";
import { loadBrands, loadVehicle } from "@/lib/admin/data";
import { idSchema } from "@/lib/validation/admin";

export const metadata = { title: "Edit a vehicle" };

// Every detail page is built for one signed-in administrator at request time and
// has no shareable page frame to prepare in advance, so it is allowed to render
// when asked for instead of being prepared at build time.
export const instant = false;

async function EditVehicle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gate = await adminGate(`/admin/vehicles/${encodeURIComponent(id)}`);
  if (!gate.ok) return gate.view;
  // Anything that is not a listing's id is just a page that does not exist.
  if (!idSchema.safeParse({ id }).success) notFound();

  const [vehicle, brands] = await Promise.all([
    loadVehicle(gate.admin, id),
    loadBrands(gate.admin.supabase),
  ]);
  const problem = loadedProblem(vehicle) ?? loadedProblem(brands);
  if (problem || vehicle.state !== "ready" || brands.state !== "ready")
    return problem;
  if (!vehicle.data) notFound();
  return <VehicleEditView vehicle={vehicle.data} brands={brands.data} />;
}

export default function AdminEditVehiclePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <EditVehicle params={params} />
    </Suspense>
  );
}
