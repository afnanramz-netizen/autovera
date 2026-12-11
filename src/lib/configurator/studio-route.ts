/*
  Which pages are the Configurator's studio.

  The studio fills the whole screen and brings its own header, so the site's
  navigation bar, footer and comparison bar step aside for it. They must
  only do that for a car that really opens the studio: a car without a 3D
  model gets an ordinary page at the same kind of address, and that page
  still needs the site's navigation.
*/

import { buildCatalogue } from "@/lib/configurator/options";
import { getConfiguratorModel, getVehicleBySlug } from "@/lib/data/vehicles";

/** The car, its 3D model and its options, if this slug opens the studio. */
export function studioFor(slug: string) {
  const vehicle = getVehicleBySlug(slug);
  const model = vehicle ? getConfiguratorModel(vehicle) : null;
  if (!vehicle || !model) return null;
  const catalogue = buildCatalogue(model);
  return catalogue.categories.length > 0 ? { vehicle, model, catalogue } : null;
}

/** True for the address of a car's studio, e.g. "/configurator/ferrari-488-gtb". */
export function isStudioPath(pathname: string) {
  const match = /^\/configurator\/([^/]+)\/?$/.exec(pathname);
  if (!match) return false;
  try {
    return studioFor(decodeURIComponent(match[1])) !== null;
  } catch {
    return false;
  }
}
