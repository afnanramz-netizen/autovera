import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { featuredBrands } from "@/lib/data/demo";

export function Brands() {
  return (
    <section className="bg-obsidian py-24 md:py-36">
      <Container className="grid grid-cols-1 gap-14 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
        <Reveal className="lg:sticky lg:top-32 lg:self-start">
          <SectionHeading
            eyebrow="Featured marques"
            title="The names that define the craft"
            description="Marque names are shown for demonstration and belong to their respective owners."
          />
        </Reveal>

        <Reveal stagger={0.08}>
          {featuredBrands.map((brand, index) => (
            <Link
              key={brand.slug}
              href={`/inventory?brand=${brand.slug}`}
              className="group border-ivory/10 hover:border-gold/60 relative flex items-center gap-6 border-t py-7 transition-colors duration-500 last:border-b md:py-9"
            >
              <span className="text-muted group-hover:text-gold w-8 font-serif text-lg transition-colors duration-500">
                0{index + 1}
              </span>
              <span className="ease-luxe min-w-0 flex-1 transition-transform duration-700 group-hover:translate-x-3">
                <span className="text-ivory group-hover:text-gold block font-serif text-[1.75rem] font-light tracking-wide break-words uppercase transition-colors duration-500 min-[420px]:text-4xl md:text-6xl">
                  {brand.name}
                </span>
                <span className="text-muted mt-2 block text-xs tracking-[0.18em] uppercase">
                  {brand.origin} · Est. {brand.founded}
                </span>
              </span>
              <ArrowUpRight
                className="text-muted group-hover:text-gold size-6 shrink-0 transition-all duration-500 group-hover:translate-x-1 group-hover:-translate-y-1"
                strokeWidth={1.2}
              />
            </Link>
          ))}
        </Reveal>
      </Container>
    </section>
  );
}
