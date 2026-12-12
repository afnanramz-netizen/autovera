import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { VehicleConfigurator } from "@/components/configurator/VehicleConfigurator";
import { ExplorerDetails } from "@/components/explorer/ExplorerDetails";
import { ExplorerUnavailable } from "@/components/explorer/ExplorerUnavailable";
import { buildCatalogue, categorySummary } from "@/lib/configurator/options";
import { formatNumber } from "@/lib/format";
import { findVehicle, getVehicles } from "@/lib/catalogue";
import {
  getConfiguratorModel,
  getConfiguratorVehicles,
  getExplorerModel,
  vehicleName,
} from "@/lib/data/vehicles";
import {
  NOT_LISTED,
  accelerationFigure,
  figureText,
} from "@/lib/vehicles/figures";

/*
  The 3D Configurator: /configurator/<car>

  Every car has this address. A car with a tested 3D model that has
  something to change gets the Configurator; any other car gets a plain
  "cannot be configured yet" page that points to the cars that can.

  What can be changed is decided by the vehicle data alone
  (src/lib/data/vehicle-models.ts): this page turns a model's record into a
  list of options (buildCatalogue) and hands it to the Configurator.

  The Configurator is a studio that fills the screen and has its own
  header. The site's navigation bar and footer step aside for it (see
  OutsideStudio in the layout). The "cannot be configured" page keeps them.
*/

export async function generateStaticParams() {
  return (await getVehicles()).map((vehicle) => ({ slug: vehicle.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/configurator/[slug]">): Promise<Metadata> {
  const vehicle = await findVehicle((await params).slug);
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
    alternates: { canonical: `/configurator/${vehicle.slug}` },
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
  const vehicle = await findVehicle((await params).slug);
  if (!vehicle) notFound();

  const configurable = getConfiguratorVehicles(await getVehicles());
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
        differs: !model.matchesListing,
        wheelLabel: hasBrakes ? "Wheel & brake" : "Wheel",
        credit: {
          title: model.credit.title,
          author: model.credit.author,
          license: model.credit.license,
        },
      }}
      // The listing's own figures. They are demonstration data, and the
      // Summary step labels them as such.
      listing={{
        name: vehicleName(vehicle),
        href: `/inventory/${vehicle.slug}`,
        price: vehicle.price,
        figures: [
          {
            label: "Power",
            value:
              vehicle.powerHp == null
                ? NOT_LISTED
                : `${formatNumber(vehicle.powerHp)} hp`,
          },
          ...(vehicle.torqueNm
            ? [
                {
                  label: "Torque",
                  value: `${formatNumber(vehicle.torqueNm)} Nm`,
                },
              ]
            : []),
          {
            label: "0–100 km/h",
            value: figureText(accelerationFigure(vehicle)),
          },
          {
            label: "Top speed",
            value:
              vehicle.topSpeedKmh == null
                ? NOT_LISTED
                : `${formatNumber(vehicle.topSpeedKmh)} km/h`,
          },
          { label: "Engine", value: vehicle.engine },
        ],
        note:
          (vehicle.specsVerified
            ? "Figures checked against the manufacturer's published data."
            : "Demonstration specifications, not verified against the manufacturer's data.") +
          (model.matchesListing
            ? ""
            : ` They describe the listed ${vehicle.model}, not the ${model.label} shown in 3D.`),
      }}
      // The studio fills the screen, so the details that used to sit under
      // it open in a layer of their own (see DetailsDrawer).
      details={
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
      }
    />
  );
}
