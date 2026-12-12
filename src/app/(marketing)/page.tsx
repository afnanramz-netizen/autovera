import type { Metadata } from "next";
import { Brands } from "@/components/home/Brands";
import { Categories } from "@/components/home/Categories";
import { ConfiguratorInvite } from "@/components/home/ConfiguratorInvite";
import { FeaturedCollection } from "@/components/home/FeaturedCollection";
import { FinderInvite } from "@/components/home/FinderInvite";
import { Hero } from "@/components/home/Hero";
import { Newsletter } from "@/components/home/Newsletter";
import { PrivateViewing } from "@/components/home/PrivateViewing";
import { ShowroomPreview } from "@/components/home/ShowroomPreview";
import { WhyAutovera } from "@/components/home/WhyAutovera";
import { JsonLd } from "@/components/seo/JsonLd";
import { siteConfig } from "@/lib/constants";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// The homepage is a simple stack of sections. Each lives in components/home.
export default function HomePage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": absoluteUrl("/#organization"),
              name: siteConfig.name,
              url: absoluteUrl("/"),
              description: siteConfig.description,
            },
            {
              "@type": "WebSite",
              "@id": absoluteUrl("/#website"),
              name: siteConfig.name,
              url: absoluteUrl("/"),
              description: siteConfig.description,
              publisher: { "@id": absoluteUrl("/#organization") },
            },
          ],
        }}
      />
      <Hero />
      <FeaturedCollection />
      <ConfiguratorInvite />
      <Categories />
      <FinderInvite />
      <ShowroomPreview />
      <Brands />
      <WhyAutovera />
      <PrivateViewing />
      <Newsletter />
    </>
  );
}
