import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { categories } from "@/lib/data/demo";

// The homepage shows four of the categories; the inventory offers them all.
const homepageCategories = categories.filter((category) => category.onHomepage);

export function Categories() {
  return (
    <section className="bg-charcoal py-24 md:py-36">
      <Container>
        <Reveal>
          <SectionHeading
            eyebrow="Explore by category"
            title="Every kind of extraordinary"
          />
        </Reveal>

        <Reveal
          stagger={0.1}
          className="mt-16 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          {homepageCategories.map((category, index) => (
            <Link
              key={category.slug}
              href={`/inventory?category=${category.slug}`}
              className="group relative block aspect-[4/5] overflow-hidden sm:aspect-[3/4]"
            >
              <Image
                src={category.image}
                alt={category.imageAlt}
                fill
                sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
                className="ease-luxe object-cover transition-transform duration-[1600ms] group-hover:scale-110"
              />
              <div
                aria-hidden
                className="from-obsidian via-obsidian/35 to-obsidian/20 absolute inset-0 bg-gradient-to-t transition-opacity duration-700 group-hover:opacity-80"
              />

              <div className="absolute inset-0 flex flex-col justify-between p-6 md:p-7">
                <div className="flex items-start justify-between">
                  <span className="text-gold font-serif text-xl">
                    0{index + 1}
                  </span>
                  <span className="border-ivory/25 text-ivory group-hover:border-gold group-hover:bg-gold group-hover:text-obsidian flex size-10 items-center justify-center border transition-colors duration-500">
                    <ArrowUpRight className="size-4" strokeWidth={1.5} />
                  </span>
                </div>
                <div>
                  <h3 className="text-ivory font-serif text-3xl font-light md:text-4xl">
                    {category.name}
                  </h3>
                  <p className="text-silver mt-3 text-sm leading-relaxed">
                    {category.description}
                  </p>
                  <span
                    aria-hidden
                    className="bg-gold ease-luxe mt-5 block h-px w-full origin-left scale-x-0 transition-transform duration-700 group-hover:scale-x-100"
                  />
                </div>
              </div>
            </Link>
          ))}
        </Reveal>
      </Container>
    </section>
  );
}
