import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { ListSkeleton } from "@/components/admin/ui";
import { VehiclesView } from "@/components/admin/views/VehiclesView";
import { loadBrands, loadPreferences, loadVehicles } from "@/lib/admin/data";
import { parseVehicleQuery } from "@/lib/validation/admin";

export const metadata = { title: "Vehicles" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Vehicles({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const gate = await adminGate("/admin/vehicles");
  if (!gate.ok) return gate.view;
  const { admin } = gate;

  const query = parseVehicleQuery(raw);
  const preferences = await loadPreferences(admin);
  const [vehicles, brands] = await Promise.all([
    loadVehicles(admin, query, preferences.pageSize),
    loadBrands(admin.supabase),
  ]);
  const problem = loadedProblem(vehicles) ?? loadedProblem(brands);
  if (problem || vehicles.state !== "ready" || brands.state !== "ready")
    return problem;

  const asked = Array.isArray(raw.view) ? raw.view[0] : raw.view;
  const view =
    asked === "grid" || asked === "table" ? asked : preferences.vehicleView;
  return (
    <VehiclesView
      data={vehicles.data}
      brands={brands.data}
      query={query}
      view={view}
    />
  );
}

export default function AdminVehiclesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Vehicles searchParams={searchParams} />
    </Suspense>
  );
}
