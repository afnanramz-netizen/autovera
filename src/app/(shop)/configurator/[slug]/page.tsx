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
}: PageProps<"/configurator/[slug]">): Promise<Metadata> {
  const vehicle = getVehicleBySlug((await params).slug);
  return {
    title: vehicle ? `Customize the ${vehicleName(vehicle)}` : "Configurator",
  };
}

// Planned route for the 3D Configurator. It is not built yet and says so.
export default function ConfiguratorVehiclePage({
  params,
}: PageProps<"/configurator/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-[80vh]" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({
  params,
}: {
  params: PageProps<"/configurator/[slug]">["params"];
}) {
  const vehicle = getVehicleBySlug((await params).slug);
  if (!vehicle) notFound();

  return (
    <ComingSoon
      eyebrow="Configurator · Coming soon"
      title="Customize Vehicle"
      description={`Choosing paint, wheels and interior for the ${vehicleName(vehicle)} is not available yet. The 3D configurator arrives in a later phase of this project.`}
      action={{
        label: `Back to the ${vehicle.model}`,
        href: `/inventory/${vehicle.slug}`,
      }}
      secondaryAction={{ label: "Explore All Cars", href: "/inventory" }}
    />
  );
}
