import { Button } from "@/components/ui/Button";
import { CinematicImage } from "@/components/ui/CinematicImage";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { images } from "@/lib/data/demo";

// Invites visitors into the 3D Virtual Showroom at /showroom. The picture here
// is a photograph, and says so: the showroom itself is a 3D room.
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
          <Eyebrow>Virtual showroom · Now open</Eyebrow>
          <h2 className="text-ivory mt-6 font-serif text-5xl leading-[0.95] font-light uppercase md:text-7xl lg:text-8xl">
            Enter the <em className="text-gold">Extraordinary</em>
          </h2>
          <p className="text-silver mt-7 max-w-lg text-base leading-relaxed">
            Step inside an interactive 3D showroom. Walk among the collection,
            go up to each car on its platform, then inspect it from every angle
            or change its colours.
          </p>
          <div className="mt-10">
            <Button href="/showroom" size="lg">
              Enter the Showroom
            </Button>
          </div>
          <p className="text-muted mt-6 max-w-lg text-xs leading-relaxed">
            The picture here is a photograph, shown for atmosphere. The showroom
            itself is a 3D room.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
