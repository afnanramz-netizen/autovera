import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VirtualShowroom } from "@/components/showroom/VirtualShowroom";
import { getShowroomCars } from "@/lib/showroom/cars";

const isDevelopment = process.env.NODE_ENV === "development";

export const metadata: Metadata = {
  title: isDevelopment ? "Showroom failure test: one car" : "Page not found",
  robots: { index: false, follow: false },
};

/*
  Internal page for testing what the Virtual Showroom does when one car's
  3D model cannot be loaded. The second car is pointed at a file that does
  not exist. It only exists while developing (npm run dev). On the published
  site this address answers "Page not found", and nothing links to it.
*/
export default function ShowroomOneMissingPage() {
  if (!isDevelopment) notFound();

  const cars = getShowroomCars().map((car, index) =>
    index === 1 ? { ...car, path: "/models/cars/test-missing-model.glb" } : car,
  );
  return <VirtualShowroom cars={cars} />;
}
