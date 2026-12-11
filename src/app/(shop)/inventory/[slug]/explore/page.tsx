import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ComingSoon } from "@/components/ui/ComingSoon";
import { getVehicleBySlug, vehicleName, vehicles } from "@/lib/data/vehicles";

export function generateStaticParams() {
  return vehicles.map((vehicle) => ({ slug: vehicle.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/inventory/[slug]/explore">): Promise<Metadata> {
  const vehicle = getVehicleBySlug((await params).slug);
  return {
    title: vehicle ? `${vehicleName(vehicle)} in 3D` : "3D Explorer",
  };
}

// Planned route for the 3D Vehicle Explorer. It is not built yet and says so.
export default function ExplorePage({
  params,
}: PageProps<"/inventory/[slug]/explore">) {
  return (
    <Suspense fallback={<div className="min-h-[80vh]" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({
  params,
}: {
  params: PageProps<"/inventory/[slug]/explore">["params"];
}) {
  const vehicle = getVehicleBySlug((await params).slug);
  if (!vehicle) notFound();

  return (
    <ComingSoon
      eyebrow="3D Explorer · Coming soon"
      title="Explore in 3D"
      description={`The interactive 360° view of the ${vehicleName(vehicle)} has not been built yet. It arrives in a later phase of this project, once the 3D models are ready.`}
      action={{
        label: `Back to the ${vehicle.model}`,
        href: `/inventory/${vehicle.slug}`,
      }}
      secondaryAction={{ label: "Explore All Cars", href: "/inventory" }}
    />
  );
}
