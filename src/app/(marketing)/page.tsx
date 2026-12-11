import { Brands } from "@/components/home/Brands";
import { Categories } from "@/components/home/Categories";
import { FeaturedCollection } from "@/components/home/FeaturedCollection";
import { Hero } from "@/components/home/Hero";
import { Newsletter } from "@/components/home/Newsletter";
import { PrivateViewing } from "@/components/home/PrivateViewing";
import { ShowroomPreview } from "@/components/home/ShowroomPreview";
import { WhyAutovera } from "@/components/home/WhyAutovera";

// The homepage is a simple stack of sections. Each lives in components/home.
export default function HomePage() {
  return (
    <>
      <Hero />
      <FeaturedCollection />
      <Categories />
      <ShowroomPreview />
      <Brands />
      <WhyAutovera />
      <PrivateViewing />
      <Newsletter />
    </>
  );
}
