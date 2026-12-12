import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { STUDIO_STEPS, type StudioStepId } from "@/lib/configurator/steps";
import { getVehicles } from "@/lib/catalogue";
import { getConfiguratorVehicles } from "@/lib/data/vehicles";

// What a visitor does in each step of the Configurator, in a few words.
const STEP_NOTES: Record<StudioStepId, string> = {
  exterior: "Paint colour and paint finish",
  wheels: "Wheel finish and brake caliper colour",
  interior: "Seat and dashboard colours, where the model has a cabin",
  summary: "Review, save and share the result",
};

/*
  The home page's way into the 3D Configurator.

  It lists the cars that can really be configured, taken from the same data
  as the Configurator's own page, and shows nothing if there are none.
*/
export async function ConfiguratorInvite() {
  const vehicles = getConfiguratorVehicles(await getVehicles()).filter(
    (vehicle) => vehicle.model3d,
  );
  if (vehicles.length === 0) return null;

  return (
    <section
      id="configurator"
      className="bg-studio border-ivory/10 scroll-mt-20 border-y py-24 md:py-32"
    >
      <Container>
        <div className="grid gap-14 lg:grid-cols-[1.05fr_1fr] lg:items-end lg:gap-20">
          <Reveal stagger={0.12}>
            <Eyebrow>3D Configurator · Available now</Eyebrow>
            <h2 className="text-ivory mt-6 font-serif text-5xl leading-[0.95] font-light uppercase md:text-7xl">
              Make it <em className="text-gold">yours</em>
            </h2>
            <p className="text-silver mt-7 max-w-lg text-base leading-relaxed">
              Choose the paint and the wheels of a 3D car, and its cabin colours
              where the model has a cabin. Every change shows on the car at
              once, from any angle.
            </p>
            <div className="mt-10">
              <Button href="/configurator" size="lg">
                Open the Configurator
              </Button>
            </div>
          </Reveal>

          <Reveal>
            <ol className="border-ivory/10 grid grid-cols-2 border-t border-l">
              {STUDIO_STEPS.map((step) => (
                <li
                  key={step.id}
                  className="border-ivory/10 border-r border-b p-6 md:p-8"
                >
                  <span className="text-gold font-serif text-4xl font-light">
                    {step.number}
                  </span>
                  <p className="tracking-luxe text-ivory mt-8 text-[0.7rem] font-medium uppercase">
                    {step.name}
                  </p>
                  <p className="text-muted mt-2 text-sm leading-relaxed">
                    {STEP_NOTES[step.id]}
                  </p>
                </li>
              ))}
            </ol>
          </Reveal>
        </div>

        <Reveal className="border-ivory/10 mt-14 border-t pt-8">
          <p className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
            Ready to configure
          </p>
          <ul className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
            {vehicles.map((vehicle) => (
              <li key={vehicle.slug}>
                <Link
                  href={`/configurator/${vehicle.slug}`}
                  className="group text-ivory hover:text-gold inline-flex items-center gap-2 font-serif text-xl font-light transition-colors duration-300 md:text-2xl"
                >
                  {vehicle.model3d?.name}
                  <ArrowUpRight
                    aria-hidden
                    className="text-gold size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    strokeWidth={1.4}
                  />
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-muted/80 mt-6 max-w-2xl text-xs leading-relaxed">
            The colours are AUTOVÉRA demonstration colours, not manufacturer
            paint codes, and a 3D model can differ from the exact car in its
            listing.
          </p>
        </Reveal>
      </Container>
    </section>
  );
}
