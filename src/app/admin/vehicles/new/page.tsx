import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { CardsSkeleton } from "@/components/admin/ui";
import { VehicleNewView } from "@/components/admin/views/VehicleEditView";
import { loadBrands } from "@/lib/admin/data";

export const metadata = { title: "Add a vehicle" };

async function NewVehicle() {
  const gate = await adminGate("/admin/vehicles/new");
  if (!gate.ok) return gate.view;
  const brands = await loadBrands(gate.admin.supabase);
  const problem = loadedProblem(brands);
  if (problem || brands.state !== "ready") return problem;
  return <VehicleNewView brands={brands.data} />;
}

export default function AdminNewVehiclePage() {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <NewVehicle />
    </Suspense>
  );
}
