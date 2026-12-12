import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExplorerDetails } from "@/components/explorer/ExplorerDetails";
import { ExplorerUnavailable } from "@/components/explorer/ExplorerUnavailable";
import { VehicleExplorer } from "@/components/explorer/VehicleExplorer";
import { findVehicle, getVehicles } from "@/lib/catalogue";
import {
  getConfiguratorModel,
  getExplorerModel,
  getExplorerVehicles,
  vehicleName,
} from "@/lib/data/vehicles";

/*
  The 3D Vehicle Explorer: /inventory/<car>/explore

  Every car has this address. A car with a tested 3D model gets the Explorer;
  any other car gets a plain "no 3D model yet" page that points to the cars
  that have one. Which is which is decided by the vehicle data alone
  (src/lib/data/vehicle-models.ts), so adding a model there is all it takes
  to open the Explorer for another car.
*/

export async function generateStaticParams() {
  return (await getVehicles()).map((vehicle) => ({ slug: vehicle.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/inventory/[slug]/explore">): Promise<Metadata> {
  const vehicle = await findVehicle((await params).slug);
  if (!vehicle) return { title: "3D Explorer" };

  const model = getExplorerModel(vehicle);
  if (!model) {
    return {
      title: `${vehicleName(vehicle)} · no 3D model yet`,
      description: `There is no 3D model of the ${vehicleName(vehicle)} yet.`,
    };
  }
  // The title names what the model really shows, not the listing.
  return {
    title: `${model.name} in 3D`,
    description: `Turn, zoom and inspect a 3D model of the ${model.name}. 3D model by ${model.credit.author}, ${model.credit.license}.`,
    alternates: { canonical: `/inventory/${vehicle.slug}/explore` },
  };
}

export default function ExplorePage({
  params,
}: PageProps<"/inventory/[slug]/explore">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({
  params,
}: {
  params: PageProps<"/inventory/[slug]/explore">["params"];
}) {
  const vehicle = await findVehicle((await params).slug);
  if (!vehicle) notFound();

  const explorable = getExplorerVehicles(await getVehicles());
  const model = getExplorerModel(vehicle);
  if (!model) {
    return <ExplorerUnavailable vehicle={vehicle} available={explorable} />;
  }

  const hasBrakes = model.customization.caliperColor.support !== "unsupported";

  return (
    <>
      <VehicleExplorer
        // A fresh Explorer for each car, so nothing carries over between them.
        key={vehicle.slug}
        name={model.name}
        path={model.path}
        fileBytes={model.fileBytes}
        interiorViews={model.interiorViews}
        difference={model.differenceFromListing}
        identity={
          model.matchesListing
            ? null
            : { shown: model.label, listed: vehicle.model }
        }
        wheelLabel={hasBrakes ? "Wheel & brake" : "Wheel"}
        credit={{
          title: model.credit.title,
          author: model.credit.author,
          license: model.credit.license,
          sourceUrl: model.credit.sourceUrl,
          changes: model.credit.changes,
          shareAlike: model.credit.shareAlike,
        }}
        listing={{
          name: vehicleName(vehicle),
          href: `/inventory/${vehicle.slug}`,
        }}
      />
      <ExplorerDetails
        vehicle={vehicle}
        model={model}
        others={explorable.filter((other) => other.slug !== vehicle.slug)}
        crossLink={
          getConfiguratorModel(vehicle)
            ? {
                label: "Customize in 3D",
                href: `/configurator/${vehicle.slug}`,
              }
            : undefined
        }
      />
    </>
  );
}
