import type { Metadata } from "next";
import { CarFinder } from "@/components/finder/CarFinder";
import { FinderRules } from "@/components/finder/FinderRules";
import { PageHeader } from "@/components/ui/PageHeader";
import { getVehicles } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Car Finder",
  description:
    "Answer five questions about budget, use, passengers, style and speed, and get a shortlist of cars from the AUTOVÉRA collection with the reasons for each.",
  // A result address (?budget=…) is the same page: one address is enough.
  alternates: { canonical: "/finder" },
};

export default async function FinderPage() {
  const vehicles = await getVehicles();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Car Finder" }]}
        eyebrow="Five questions"
        title={
          <>
            Find your <em className="text-gold">car</em>
          </>
        }
        description="Tell us about the budget, the roads and the passengers, and we shortlist the cars of the collection that fit, with the reasons in plain words."
      />
      <CarFinder vehicles={vehicles} />
      <FinderRules />
    </>
  );
}
