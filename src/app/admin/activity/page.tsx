import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { ListSkeleton } from "@/components/admin/ui";
import { ActivityView } from "@/components/admin/views/ActivityView";
import { loadActivity, loadAdmins, loadPreferences } from "@/lib/admin/data";
import { parseActivityQuery } from "@/lib/validation/admin";

export const metadata = { title: "Activity logs" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Activity({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const gate = await adminGate("/admin/activity");
  if (!gate.ok) return gate.view;
  const query = parseActivityQuery(raw);
  const preferences = await loadPreferences(gate.admin);
  const [activity, admins] = await Promise.all([
    loadActivity(gate.admin, query, preferences.pageSize),
    loadAdmins(gate.admin.supabase),
  ]);
  const problem = loadedProblem(activity);
  if (problem || activity.state !== "ready") return problem;
  return <ActivityView data={activity.data} query={query} admins={admins} />;
}

export default function AdminActivityPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Activity searchParams={searchParams} />
    </Suspense>
  );
}
