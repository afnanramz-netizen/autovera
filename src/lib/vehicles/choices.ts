import { getVehicles } from "@/lib/catalogue";
import { vehicleName } from "@/lib/data/vehicles";
import type { Availability } from "@/types";

/** A listing, reduced to what a "choose a vehicle" menu needs. */
export type VehicleChoice = { slug: string; name: string; make: string };

/**
 * The collection as menu choices, sorted by make.
 *
 * Built on the server and handed to the forms, so the browser receives a
 * short list instead of every listing's full details.
 *
 * `leaveOut` drops listings in the given states: the test-drive form leaves
 * out cars that have been sold.
 */
export async function vehicleChoices(
  leaveOut: readonly Availability[] = [],
): Promise<VehicleChoice[]> {
  return (await getVehicles())
    .filter((vehicle) => !leaveOut.includes(vehicle.availability))
    .map((vehicle) => ({
      slug: vehicle.slug,
      name: vehicleName(vehicle),
      make: vehicle.brand,
    }))
    .sort(
      (a, b) => a.make.localeCompare(b.make) || a.name.localeCompare(b.name),
    );
}
