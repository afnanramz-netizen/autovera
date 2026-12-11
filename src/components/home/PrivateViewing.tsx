import { Button } from "@/components/ui/Button";
import { CinematicImage } from "@/components/ui/CinematicImage";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { images } from "@/lib/data/demo";

export function PrivateViewing() {
  return (
    <section className="bg-obsidian relative flex min-h-[40rem] items-center overflow-hidden py-28 md:min-h-[48rem]">
      <CinematicImage
        src={images.viewing}
        alt="Front detail of a dark luxury car with a chrome grille at night"
        sizes="100vw"
        reveal={false}
        imageClassName="object-[70%_50%]"
      />
      <div
        aria-hidden
        className="from-obsidian via-obsidian/75 absolute inset-0 bg-gradient-to-r to-transparent"
      />
      <div
        aria-hidden
        className="from-obsidian to-obsidian/40 absolute inset-0 bg-gradient-to-t via-transparent"
      />

      <Container className="relative">
        <Reveal stagger={0.12} className="max-w-2xl">
          <Eyebrow>By appointment</Eyebrow>
          <h2 className="text-ivory mt-6 font-serif text-4xl leading-[1.02] font-light uppercase md:text-6xl">
            Your next drive deserves a{" "}
            <em className="text-gold">private viewing</em>
          </h2>
          <p className="text-silver mt-7 max-w-md text-base leading-relaxed">
            Reserve unhurried time with the automobile of your choice, guided by
            a specialist who knows it in detail.
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row">
            <Button href="/test-drive" size="lg">
              Book a Viewing
            </Button>
            <Button href="/contact" variant="outline" size="lg">
              Contact Us
            </Button>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
