import type { Metadata } from "next";
import { CompareView } from "@/components/compare/CompareView";
import { PageHeader } from "@/components/ui/PageHeader";
import { getVehicles } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Compare",
  description:
    "Compare up to three vehicles side by side: price, performance and specification.",
  robots: { index: false },
};

export default async function ComparePage() {
  const vehicles = await getVehicles();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Compare" }]}
        eyebrow="Side by side"
        title={
          <>
            Compare <em className="text-gold">vehicles</em>
          </>
        }
        description="Choose up to three automobiles and see where they differ, from price and power to the way they put it on the road."
      />
      <CompareView vehicles={vehicles} />
    </>
  );
}
