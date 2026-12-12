import { Suspense } from "react";
import { CardsSkeleton } from "@/components/admin/ui";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { OverviewView } from "@/components/admin/views/OverviewView";
import { loadOverview } from "@/lib/admin/data";

export const metadata = { title: "Overview" };

async function Overview() {
  const gate = await adminGate("/admin");
  if (!gate.ok) return gate.view;
  const loaded = await loadOverview(gate.admin);
  const problem = loadedProblem(loaded);
  if (problem || loaded.state !== "ready") return problem;
  return <OverviewView data={loaded.data} />;
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <Overview />
    </Suspense>
  );
}
