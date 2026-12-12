import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { WishlistView } from "@/components/wishlist/WishlistView";
import { getVehicles } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "The vehicles you have saved at AUTOVÉRA.",
  robots: { index: false },
};

export default async function WishlistPage() {
  const vehicles = await getVehicles();
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Wishlist" }]}
        eyebrow="Saved for later"
        title={
          <>
            Your <em className="text-gold">wishlist</em>
          </>
        }
        description="The automobiles that caught your eye, kept in one place."
      />
      <WishlistView vehicles={vehicles} />
    </>
  );
}
