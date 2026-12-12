import { Suspense } from "react";
import { adminGate, loadedProblem } from "@/components/admin/guard";
import { CardsSkeleton } from "@/components/admin/ui";
import { AnalyticsView } from "@/components/admin/views/AnalyticsView";
import { loadAnalytics, loadPreferences } from "@/lib/admin/data";
import { parseRange } from "@/lib/validation/admin";

export const metadata = { title: "Analytics" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Analytics({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const gate = await adminGate("/admin/analytics");
  if (!gate.ok) return gate.view;
  const preferences = await loadPreferences(gate.admin);
  const analytics = await loadAnalytics(
    gate.admin,
    parseRange(raw, preferences.analyticsRange),
  );
  const problem = loadedProblem(analytics);
  if (problem || analytics.state !== "ready") return problem;
  return <AnalyticsView data={analytics.data} />;
}

export default function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<CardsSkeleton />}>
      <Analytics searchParams={searchParams} />
    </Suspense>
  );
}
