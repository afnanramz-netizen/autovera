import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";

const pillars = [
  {
    number: "01",
    title: "The Marketplace",
    text: "A curated collection of the world's most desirable automobiles, searchable by marque, body style and performance.",
    href: "/inventory",
  },
  {
    number: "02",
    title: "The Configurator",
    text: "Compose your own specification in three dimensions. Paint, wheels and interior, rendered in real time.",
    href: "/configurator",
  },
  {
    number: "03",
    title: "The Showroom",
    text: "Walk a cinematic virtual gallery and study each vehicle from every angle before you book a drive.",
    href: "/showroom",
  },
];

// Phase 1 placeholder home page. The cinematic version arrives in Phase 2.
export default function HomePage() {
  return (
    <>
      <section className="relative flex min-h-screen items-center overflow-hidden">
        {/* Soft "studio lighting" made from gradients until photography is added */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_0%,rgba(198,166,107,0.16),transparent_70%)]"
        />
        <div
          aria-hidden
          className="from-charcoal absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t to-transparent"
        />

        <Container className="relative pt-20 text-center">
          <Reveal>
            <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
              Curated luxury automobiles
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <h1 className="text-ivory mt-7 font-serif text-6xl leading-[0.95] font-light sm:text-7xl md:text-8xl lg:text-9xl">
              Beyond <em className="text-gold">the</em> Drive
            </h1>
          </Reveal>
          <Reveal delay={0.3}>
            <p className="text-silver/80 mx-auto mt-8 max-w-xl text-base leading-relaxed">
              Discover, configure and reserve the world&apos;s finest
              automobiles in one refined digital showroom.
            </p>
          </Reveal>
          <Reveal delay={0.45}>
            <div className="mt-11 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button href="/inventory" size="lg">
                Explore Inventory
              </Button>
              <Button href="/showroom" variant="outline" size="lg">
                Enter the Showroom
              </Button>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="bg-charcoal py-24 md:py-32">
        <Container>
          <Reveal>
            <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
              The experience
            </p>
            <h2 className="text-ivory mt-5 max-w-2xl font-serif text-4xl font-light md:text-6xl">
              Three ways to meet your next automobile
            </h2>
          </Reveal>

          <div className="bg-ivory/10 mt-16 grid gap-px md:grid-cols-3">
            {pillars.map((pillar, index) => (
              <Reveal key={pillar.href} delay={index * 0.12} className="h-full">
                <Link
                  href={pillar.href}
                  className="group bg-charcoal hover:bg-graphite flex h-full flex-col p-8 transition-colors duration-500 md:p-10"
                >
                  <div className="flex items-start justify-between">
                    <span className="text-gold font-serif text-2xl">
                      {pillar.number}
                    </span>
                    <ArrowUpRight
                      className="text-silver/40 group-hover:text-gold size-5 transition-all duration-500 group-hover:translate-x-1 group-hover:-translate-y-1"
                      strokeWidth={1.4}
                    />
                  </div>
                  <h3 className="text-ivory mt-14 font-serif text-3xl font-light">
                    {pillar.title}
                  </h3>
                  <p className="text-silver/70 mt-4 text-sm leading-relaxed">
                    {pillar.text}
                  </p>
                </Link>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
