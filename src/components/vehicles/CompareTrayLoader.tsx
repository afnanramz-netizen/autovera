import { CompareTray } from "@/components/vehicles/CompareTray";
import { getVehicles } from "@/lib/catalogue";

/*
  Gives the comparison bar the little it needs from the catalogue.

  The bar is a Client Component that lives in the root layout, so it is on
  every page. Handing it the whole catalogue would send every listing's
  details to every page; a list of ids and first photographs is a fraction
  of that. The bar only appears once a car has been added to the comparison,
  so showing nothing while this loads costs nothing.
*/
export async function CompareTrayLoader() {
  const vehicles = (await getVehicles()).map((vehicle) => ({
    id: vehicle.id,
    image: vehicle.images[0].src,
  }));
  return <CompareTray vehicles={vehicles} />;
}
