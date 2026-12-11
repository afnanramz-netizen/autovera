import { Button } from "@/components/ui/Button";
import { CinematicImage } from "@/components/ui/CinematicImage";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { images } from "@/lib/data/demo";

// Introduces the future 3D showroom. The showroom itself is built in a later phase.
export function ShowroomPreview() {
  return (
    <section className="bg-obsidian px-4 py-4 md:px-6 md:py-6">
      <div className="relative flex min-h-[44rem] items-end overflow-hidden md:min-h-[52rem]">
        <CinematicImage
          src={images.showroom}
          alt="Sports cars seen from above in a dark showroom"
          sizes="100vw"
        />

        {/* Gold "architectural lighting" and dark fades for legible text */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(ellipse_60%_45%_at_70%_0%,rgba(198,166,107,0.32),transparent_70%)] mix-blend-screen"
        />
        <div
          aria-hidden
          className="from-obsidian via-obsidian/60 absolute inset-0 bg-gradient-to-t to-transparent"
        />
        <div
          aria-hidden
          className="from-obsidian/80 absolute inset-0 bg-gradient-to-r to-transparent"
        />
        {/* Thin inner frame */}
        <div
          aria-hidden
          className="border-gold/25 pointer-events-none absolute inset-4 border md:inset-6"
        />

        <Reveal
          stagger={0.12}
          className="relative w-full max-w-3xl p-10 md:p-16 lg:p-20"
        >
          <Eyebrow>Virtual showroom · In development</Eyebrow>
          <h2 className="text-ivory mt-6 font-serif text-5xl leading-[0.95] font-light uppercase md:text-7xl lg:text-8xl">
            Enter the <em className="text-gold">Extraordinary</em>
          </h2>
          <p className="text-silver mt-7 max-w-lg text-base leading-relaxed">
            We are building an interactive 3D showroom where you will walk among
            the collection and study each automobile from every angle. Here is a
            first glimpse of the atmosphere.
          </p>
          <div className="mt-10">
            <Button href="/showroom" size="lg">
              Explore Showroom
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
