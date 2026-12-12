import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { JsonLd } from "@/components/seo/JsonLd";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { AvailabilityBadge } from "@/components/vehicles/AvailabilityBadge";
import { RelatedVehicles } from "@/components/vehicles/detail/RelatedVehicles";
import { VehicleGallery } from "@/components/vehicles/detail/VehicleGallery";
import { VehicleOverview } from "@/components/vehicles/detail/VehicleOverview";
import { VehiclePageSkeleton } from "@/components/vehicles/detail/VehiclePageSkeleton";
import { VehicleSpecs } from "@/components/vehicles/detail/VehicleSpecs";
import { VehicleSummary } from "@/components/vehicles/detail/VehicleSummary";
import { getCategory } from "@/lib/data/demo";
import { findVehicle, getVehicles } from "@/lib/catalogue";
import { vehicleName } from "@/lib/data/vehicles";
import { siteConfig } from "@/lib/constants";
import { absoluteUrl } from "@/lib/site";

// Tells Next.js which vehicle pages exist so it can build them ahead of time.
// A listing added in the admin pages after the last build is drawn the first
// time it is asked for.
export async function generateStaticParams() {
  return (await getVehicles()).map((vehicle) => ({ slug: vehicle.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/inventory/[slug]">): Promise<Metadata> {
  const vehicle = await findVehicle((await params).slug);
  if (!vehicle) return { title: "Vehicle not found" };

  const title = `${vehicle.year} ${vehicleName(vehicle)}`;
  const cover = vehicle.images[0];
  return {
    title,
    description: vehicle.description,
    alternates: { canonical: `/inventory/${vehicle.slug}` },
    openGraph: {
      type: "website",
      siteName: siteConfig.name,
      title: `${title} — ${siteConfig.name}`,
      description: vehicle.description,
      url: `/inventory/${vehicle.slug}`,
      ...(cover ? { images: [{ url: cover.src, alt: cover.alt }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} — ${siteConfig.name}`,
      description: vehicle.description,
      ...(cover ? { images: [cover.src] } : {}),
    },
  };
}

/*
  The page itself does not read the address. It hands the "params" promise to
  <VehicleDetail> inside <Suspense>. Next.js can then show the skeleton the
  instant a card is clicked and fill in the vehicle a moment later.
  (Vehicle pages are still built ahead of time as complete HTML.)
*/
export default function VehiclePage({
  params,
}: PageProps<"/inventory/[slug]">) {
  return (
    <Suspense fallback={<VehiclePageSkeleton />}>
      <VehicleDetail params={params} />
    </Suspense>
  );
}

async function VehicleDetail({
  params,
}: {
  params: PageProps<"/inventory/[slug]">["params"];
}) {
  const vehicle = await findVehicle((await params).slug);
  if (!vehicle) notFound();

  const name = vehicleName(vehicle);
  const category = getCategory(vehicle.category);

  return (
    <article>
      {/* What the page says about the car, in a form search engines read.
          There is deliberately no price or "offer": the prices here are
          demonstration figures and the page says so. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Car",
              name: `${vehicle.year} ${name}`,
              description: vehicle.description,
              url: absoluteUrl(`/inventory/${vehicle.slug}`),
              image: vehicle.images.map((image) => image.src),
              brand: { "@type": "Brand", name: vehicle.brand },
              model: vehicle.model,
              vehicleModelDate: String(vehicle.year),
              bodyType: vehicle.bodyType,
              fuelType: vehicle.fuelType,
              ...(vehicle.exteriorColor
                ? { color: vehicle.exteriorColor }
                : {}),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                ["Home", "/"],
                ["Explore Cars", "/inventory"],
                [`${vehicle.year} ${name}`, `/inventory/${vehicle.slug}`],
              ].map(([label, path], index) => ({
                "@type": "ListItem",
                position: index + 1,
                name: label,
                item: absoluteUrl(path),
              })),
            },
          ],
        }}
      />
      <Container className="pt-28 md:pt-36">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Explore Cars", href: "/inventory" },
            {
              label: vehicle.brand,
              href: `/inventory?brand=${vehicle.brandSlug}`,
            },
            { label: vehicle.model },
          ]}
        />

        {/* A: header */}
        <header className="mt-10 md:mt-14">
          <p className="tracking-luxe text-gold text-xs font-semibold uppercase">
            {vehicle.brand}
          </p>
          <h1 className="text-ivory mt-3 font-serif text-5xl leading-[0.95] font-light sm:text-6xl md:text-7xl lg:text-8xl">
            {vehicle.model}
          </h1>
          <ul className="text-silver mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <li>{vehicle.year}</li>
            <li>
              <Link
                href={`/inventory?category=${category.slug}`}
                className="hover:text-gold underline decoration-white/20 underline-offset-4 transition-colors duration-300"
              >
                {category.label}
              </Link>
            </li>
            {vehicle.exteriorColor && <li>{vehicle.exteriorColor}</li>}
            <li>
              <AvailabilityBadge status={vehicle.availability} />
            </li>
            <li className="border-ivory/20 text-muted border px-2.5 py-1 text-[0.65rem] tracking-[0.18em] uppercase">
              Demonstration listing
            </li>
          </ul>
        </header>

        {/*
          Phone: gallery, then price and actions, then the details.
          Desktop: gallery and details on the left, price panel fixed on the right.
        */}
        <div className="mt-10 grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          {/* B: gallery */}
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <VehicleGallery images={vehicle.images} name={name} />
          </div>

          {/* A + E: price, key figures and actions */}
          <aside
            aria-label="Price and actions"
            className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
          >
            {/* Stays in view while scrolling, but only on screens tall enough
                to show the whole panel. */}
            <div className="lg:[@media(min-height:54rem)]:sticky lg:[@media(min-height:54rem)]:top-28">
              <VehicleSummary vehicle={vehicle} />
            </div>
          </aside>

          {/* C + D: description, highlights, features and specifications */}
          <div className="flex min-w-0 flex-col gap-20 lg:col-start-1 lg:row-start-2 lg:pt-8">
            <VehicleOverview vehicle={vehicle} />

            <section aria-labelledby="specs-title">
              <Eyebrow>Technical data</Eyebrow>
              <h2
                id="specs-title"
                className="text-ivory mt-5 mb-8 font-serif text-3xl leading-tight font-light md:text-4xl"
              >
                Specifications
              </h2>
              <VehicleSpecs vehicle={vehicle} />
            </section>
          </div>
        </div>
      </Container>

      <RelatedVehicles vehicle={vehicle} />
    </article>
  );
}
