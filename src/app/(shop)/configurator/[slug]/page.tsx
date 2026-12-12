import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { VehicleConfigurator } from "@/components/configurator/VehicleConfigurator";
import { ExplorerDetails } from "@/components/explorer/ExplorerDetails";
import { ExplorerUnavailable } from "@/components/explorer/ExplorerUnavailable";
import { buildCatalogue, categorySummary } from "@/lib/configurator/options";
import { formatNumber } from "@/lib/format";
import {
  cardPath,
  shareCardFor,
  shareDescription,
  shareTitle,
} from "@/lib/share/configuration";
import { siteConfig } from "@/lib/constants";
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
  searchParams,
}: PageProps<"/configurator/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const vehicle = await findVehicle(slug);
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
  const base: Metadata = {
    title: `Configure the ${model.name} in 3D`,
    description: `Change the ${options} of a 3D model of the ${model.name} and see it at once. 3D model by ${model.credit.author}, ${model.credit.license}.`,
    alternates: { canonical: `/configurator/${vehicle.slug}` },
  };

  /*
    A shared link carries the visitor's choices ("?paint=midnight-blue"), and
    it should show a picture of them when it is posted in a chat. That needs
    the choices, which only the request knows, so this part of the metadata
    is made when the page is asked for (see DynamicMarker below). Without
    choices in the address nothing here changes: the page keeps the site's
    ordinary sharing picture, and its canonical address stays the car's page.
  */
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
  }
  const card = shareCardFor(vehicle.slug, query.toString());
  if (!card || !card.found) return base;

  const title = shareTitle(card);
  const description = shareDescription(card);
  const image = {
    url: cardPath(vehicle.slug, card.query),
    width: 1200,
    height: 630,
    alt: `${card.modelName}: ${card.summary}`,
  };
  return {
    ...base,
    title,
    description,
    // A page that sets "openGraph" replaces the site's whole block.
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      locale: "en_US",
      title: `${title} — ${siteConfig.name}`,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${siteConfig.name}`,
      description,
      images: [image.url],
    },
  };
}

export default function ConfiguratorVehiclePage({
  params,
}: PageProps<"/configurator/[slug]">) {
  return (
    <>
      <Suspense fallback={<div className="min-h-svh" />}>
        <Content params={params} />
      </Suspense>
      <DynamicMarker />
    </>
  );
}

/*
  Tells Next.js that this page's metadata is made per request on purpose (it
  reads the link's choices), so the page itself can still be built ahead of
  time. It draws nothing.
*/
async function Connection() {
  await connection();
  return null;
}
function DynamicMarker() {
  return (
    <Suspense fallback={null}>
      <Connection />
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
          sourceUrl: model.credit.sourceUrl,
          changes: model.credit.changes,
          shareAlike: model.credit.shareAlike,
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
