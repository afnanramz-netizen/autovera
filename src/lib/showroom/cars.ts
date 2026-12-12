/*
  The cars on display in the Virtual Showroom.

  The showroom shows every vehicle whose 3D model was tested and cleared for
  viewing, in the order of the vehicle data. Nothing about a car is written
  here: it is all read from the listing (the catalogue the public pages show,
  which is the database) and from the model's own record
  (src/lib/data/vehicle-models.ts). Clearing a new
  model for the 3D Explorer there is all it takes to give it a platform.

  The honesty rule of the 3D pages applies here too. A car is named by what
  its 3D model really shows. The listing's figures are passed along as the
  listing's figures, with the listing's name, never as facts about the model.
*/

import { formatPrice } from "@/lib/format";
import {
  getConfiguratorModel,
  getExplorerModel,
  getExplorerVehicles,
  vehicleName,
} from "@/lib/data/vehicles";
import type { ModelDimensions, Vehicle } from "@/types";
import {
  accelerationFigure,
  figureText,
  powerFigure,
  topSpeedFigure,
} from "@/lib/vehicles/figures";

/** Everything the showroom needs to know about one car. Plain data only. */
export type ShowroomCar = {
  slug: string;
  /** What the 3D model really shows, e.g. "Porsche 911 Carrera 4S". */
  name: string;
  brand: string;
  /** The model's own short label, without the make: "911 Carrera 4S". */
  label: string;
  /** The vehicle listing this platform belongs to. */
  listing: { name: string; year: number; href: string };
  /** How the 3D model differs from the listed car. Null when it is the same. */
  difference: string | null;
  path: string;
  fileBytes: number;
  /** Measured from the 3D file itself, in metres. */
  dimensions: ModelDimensions;
  /** The listing's figures. They describe the listed car. */
  specs: { label: string; value: string }[];
  specsVerified: boolean;
  /** Illustrative demo price, already formatted. */
  price: string;
  availability: string;
  /** The model's honest limits, written for visitors. */
  notes: string[];
  credit: { title: string; author: string; license: string };
  /** The 3D Explorer for this car. */
  inspectHref: string;
  /** The 3D Configurator for this car, or null when it has nothing to change. */
  customizeHref: string | null;
};

/**
 * The cars on display. `list` is the catalogue to draw from (the public
 * pages pass the database's); without it, the built-in list is used.
 */
export function getShowroomCars(list?: readonly Vehicle[]): ShowroomCar[] {
  return getExplorerVehicles(list).flatMap((vehicle) => {
    const model = getExplorerModel(vehicle);
    if (!model) return [];
    return [
      {
        slug: vehicle.slug,
        name: model.name,
        brand: vehicle.brand,
        label: model.label,
        listing: {
          name: vehicleName(vehicle),
          year: vehicle.year,
          href: `/inventory/${vehicle.slug}`,
        },
        difference: model.matchesListing ? null : model.differenceFromListing,
        path: model.path,
        fileBytes: model.fileBytes,
        dimensions: model.dimensions,
        specs: [
          { label: "Power", value: figureText(powerFigure(vehicle)) },
          {
            label: "0–100 km/h",
            value: figureText(accelerationFigure(vehicle)),
          },
          { label: "Top speed", value: figureText(topSpeedFigure(vehicle)) },
          { label: "Engine", value: vehicle.engineShort },
          { label: "Drivetrain", value: vehicle.drivetrain },
          { label: "Model year", value: String(vehicle.year) },
        ],
        specsVerified: vehicle.specsVerified,
        price: formatPrice(vehicle.price),
        availability: vehicle.availability,
        notes: model.visitorNotes,
        credit: {
          title: model.credit.title,
          author: model.credit.author,
          license: model.credit.license,
        },
        inspectHref: `/inventory/${vehicle.slug}/explore`,
        customizeHref: getConfiguratorModel(vehicle)
          ? `/configurator/${vehicle.slug}`
          : null,
      },
    ];
  });
}
