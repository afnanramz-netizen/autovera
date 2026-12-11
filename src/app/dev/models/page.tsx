import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModelTestBench } from "@/components/three/dev/ModelTestBench";
import { vehicleName, vehicles } from "@/lib/data/vehicles";

const isDevelopment = process.env.NODE_ENV === "development";

export const metadata: Metadata = {
  title: isDevelopment ? "3D model test bench" : "Page not found",
  robots: { index: false, follow: false },
};

/*
  Internal page for testing 3D models. It only exists while developing
  (npm run dev). On the published site this address answers "Page not found",
  and nothing in the site links to it.
*/
export default function ModelTestPage() {
  if (!isDevelopment) notFound();

  const entries = vehicles.flatMap((vehicle) =>
    vehicle.model3d
      ? [
          {
            slug: vehicle.slug,
            listingName: vehicleName(vehicle),
            model: vehicle.model3d,
          },
        ]
      : [],
  );

  return <ModelTestBench entries={entries} />;
}
