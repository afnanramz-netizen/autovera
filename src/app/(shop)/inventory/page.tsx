import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import {
  InventoryExplorer,
  InventorySkeleton,
} from "@/components/inventory/InventoryExplorer";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { JsonLd } from "@/components/seo/JsonLd";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { categories, images } from "@/lib/data/demo";
import { getVehicles } from "@/lib/catalogue";
import { vehicleName } from "@/lib/data/vehicles";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Explore Cars",
  description:
    "Browse the AUTOVÉRA collection: supercars, sports cars, luxury SUVs, sedans and electric performance from the world's leading marques.",
  // A filtered view (?brand=…) is the same page: one address is enough.
  alternates: { canonical: "/inventory" },
};

/*
  The banner is a Server Component: plain HTML built ahead of time.
  The interactive part below (search, filters, grid) is a Client Component.
  It reads the filters from the page address, which is only known in the
  browser, so it sits inside <Suspense> and shows a skeleton until ready.
*/
export default async function InventoryPage() {
  const vehicles = await getVehicles();
  const marqueCount = new Set(vehicles.map((vehicle) => vehicle.brandSlug))
    .size;

  const facts = [
    { value: vehicles.length, label: "Vehicles" },
    { value: marqueCount, label: "Marques" },
    { value: categories.length, label: "Categories" },
  ];

  return (
    <>
      {/* The grid below is drawn in the browser, so this list is how a search
          engine reads which cars the collection holds. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "The AUTOVÉRA collection",
          numberOfItems: vehicles.length,
          itemListElement: vehicles.map((vehicle, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: `${vehicle.year} ${vehicleName(vehicle)}`,
            url: absoluteUrl(`/inventory/${vehicle.slug}`),
          })),
        }}
      />
      <section className="relative isolate overflow-hidden">
        <Image
          src={images.inventory}
          alt="Black Porsche sports cars parked in a dark garage"
          fill
          preload
          sizes="100vw"
          className="-z-10 object-cover object-[center_60%]"
        />
        <div
          aria-hidden
          className="from-obsidian via-obsidian/80 absolute inset-0 -z-10 bg-gradient-to-r to-transparent"
        />
        <div
          aria-hidden
          className="from-obsidian via-obsidian/30 to-obsidian/70 absolute inset-0 -z-10 bg-gradient-to-t"
        />

        <Container className="pt-36 pb-14 md:pt-48 md:pb-20">
          <Breadcrumbs
            items={[{ label: "Home", href: "/" }, { label: "Explore Cars" }]}
          />
          <Eyebrow className="mt-10">The Collection</Eyebrow>
          <h1 className="text-ivory mt-6 max-w-3xl font-serif text-5xl leading-[1.02] font-light md:text-7xl lg:text-8xl">
            Find the one <span className="text-gold italic">worth</span> the
            drive.
          </h1>
          <p className="text-silver mt-7 max-w-xl text-base leading-relaxed">
            A curated selection of performance and luxury automobiles. Search by
            marque, refine by what matters to you and compare your favourites
            side by side.
          </p>

          <dl className="border-ivory/15 mt-12 flex max-w-xl gap-10 border-t pt-7 md:gap-16">
            {facts.map((fact) => (
              <div key={fact.label} className="flex flex-col-reverse">
                <dt className="tracking-luxe text-muted mt-2 text-[0.65rem] font-medium uppercase">
                  {fact.label}
                </dt>
                <dd className="text-ivory font-serif text-4xl font-light md:text-5xl">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-muted mt-8 text-xs">
            Demonstration listings. All prices are illustrative and are not
            offers of sale. Specifications are indicative and unverified.
          </p>
        </Container>
      </section>

      <Suspense fallback={<InventorySkeleton />}>
        <InventoryExplorer vehicles={vehicles} />
      </Suspense>
    </>
  );
}
