import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";

/*
  The home page's way into the Car Finder: a short invitation, nothing more.
  The finder itself, its rules and its notes on demonstration data are on
  its own page.
*/
export function FinderInvite() {
  return (
    <section
      id="finder"
      className="border-ivory/10 scroll-mt-20 border-y py-20 md:py-24"
    >
      <Container>
        <Reveal
          stagger={0.12}
          className="flex flex-col gap-10 md:flex-row md:items-end md:justify-between"
        >
          <div className="max-w-2xl">
            <Eyebrow>Car Finder · Five questions</Eyebrow>
            <h2 className="text-ivory mt-6 font-serif text-4xl leading-[1.02] font-light md:text-6xl">
              Not sure <em className="text-gold">which car?</em>
            </h2>
            <p className="text-silver mt-6 max-w-xl text-base leading-relaxed">
              Tell us the budget, how you would drive it and who rides along.
              You get a shortlist from the collection, with the reasons for each
              car in plain words. It follows simple written rules, not a black
              box.
            </p>
          </div>
          <div className="shrink-0">
            <Button href="/finder" size="lg">
              Find my car
            </Button>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
