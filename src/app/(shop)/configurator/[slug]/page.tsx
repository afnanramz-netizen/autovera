import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { VehicleConfigurator } from "@/components/configurator/VehicleConfigurator";
import { ExplorerDetails } from "@/components/explorer/ExplorerDetails";
import { ExplorerUnavailable } from "@/components/explorer/ExplorerUnavailable";
import { buildCatalogue, categorySummary } from "@/lib/configurator/options";
import {
  getConfiguratorModel,
  getConfiguratorVehicles,
  getExplorerModel,
  getVehicleBySlug,
  vehicleName,
  vehicles,
} from "@/lib/data/vehicles";

/*
  The 3D Configurator: /configurator/<car>

  Every car has this address. A car with a tested 3D model that has
  something to change gets the Configurator; any other car gets a plain
  "cannot be configured yet" page that points to the cars that can.

  What can be changed is decided by the vehicle data alone
  (src/lib/data/vehicle-models.ts): this page turns a model's record into a
  list of options (buildCatalogue) and hands it to the Configurator.
*/

export function generateStaticParams() {
  return vehicles.map((vehicle) => ({ slug: vehicle.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/configurator/[slug]">): Promise<Metadata> {
  const vehicle = getVehicleBySlug((await params).slug);
  if (!vehicle) return { title: "Configurator" };

  const model = getConfiguratorModel(vehicle);
  if (!model) {
    return {
      title: `${vehicleName(vehicle)} · no configurator yet`,
      description: `The ${vehicleName(vehicle)} has no 3D model yet, so it cannot be configured.`,
    };
  }
  // The title names what the model really shows, not the listing.
  const options = categorySummary(buildCatalogue(model)).toLowerCase();
  return {
    title: `Configure the ${model.name} in 3D`,
    description: `Change the ${options} of a 3D model of the ${model.name} and see it at once. 3D model by ${model.credit.author}, ${model.credit.license}.`,
  };
}

export default function ConfiguratorVehiclePage({
  params,
}: PageProps<"/configurator/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" />}>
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

  const configurable = getConfiguratorVehicles();
  const model = getConfiguratorModel(vehicle);
  const catalogue = model ? buildCatalogue(model) : null;
  if (!model || !catalogue || catalogue.categories.length === 0) {
    return (
      <ExplorerUnavailable
        vehicle={vehicle}
        available={configurable}
        page="configurator"
      />
    );
  }

  const hasBrakes = model.customization.caliperColor.support !== "unsupported";

  return (
    <>
      <VehicleConfigurator
        // A fresh Configurator for each car, so nothing carries over.
        key={vehicle.slug}
        slug={vehicle.slug}
        catalogue={catalogue}
        viewer={{
          name: model.name,
          path: model.path,
          fileBytes: model.fileBytes,
          interiorViews: model.interiorViews,
          difference: model.differenceFromListing,
          identity: model.matchesListing
            ? null
            : { shown: model.label, listed: vehicle.model },
          wheelLabel: hasBrakes ? "Wheel & brake" : "Wheel",
          credit: {
            title: model.credit.title,
            author: model.credit.author,
            license: model.credit.license,
          },
          listing: {
            name: vehicleName(vehicle),
            href: `/inventory/${vehicle.slug}`,
          },
        }}
      />
      <ExplorerDetails
        vehicle={vehicle}
        model={model}
        others={configurable.filter((other) => other.slug !== vehicle.slug)}
        page="configurator"
        crossLink={
          getExplorerModel(vehicle)
            ? {
                label: "Open the 3D Explorer",
                href: `/inventory/${vehicle.slug}/explore`,
              }
            : undefined
        }
      />
    </>
  );
}
