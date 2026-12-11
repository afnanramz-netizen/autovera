import { vehicleName, vehicles } from "@/lib/data/vehicles";

/** A listing, reduced to what a "choose a vehicle" menu needs. */
export type VehicleChoice = { slug: string; name: string; make: string };

/**
 * The collection as menu choices, sorted by make.
 *
 * Built on the server and handed to the forms, so the browser receives a
 * short list instead of every listing's full details.
 */
export function vehicleChoices(): VehicleChoice[] {
  return vehicles
    .map((vehicle) => ({
      slug: vehicle.slug,
      name: vehicleName(vehicle),
      make: vehicle.brand,
    }))
    .sort(
      (a, b) => a.make.localeCompare(b.make) || a.name.localeCompare(b.name),
    );
}
