import type { Metadata } from "next";
import { VirtualShowroom } from "@/components/showroom/VirtualShowroom";
import { getVehicles } from "@/lib/catalogue";
import { getShowroomCars } from "@/lib/showroom/cars";

export const metadata: Metadata = {
  title: "Virtual Showroom",
  description:
    "Walk through AUTOVÉRA's 3D showroom, go up to each car on its platform, then inspect it or change its colours.",
  alternates: { canonical: "/showroom" },
};

/*
  The Virtual Showroom: /showroom

  Which cars are on display is decided by the vehicle data alone: every car
  whose 3D model is tested and cleared for the 3D Explorer gets a platform
  (see src/lib/showroom/cars.ts). The page itself is light; the 3D engine
  and the models are fetched when a visitor presses "Enter the showroom".
*/
export default async function ShowroomPage() {
  return <VirtualShowroom cars={getShowroomCars(await getVehicles())} />;
}
