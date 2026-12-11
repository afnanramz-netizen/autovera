import { Gem, Rotate3d, Sparkles } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

const features = [
  {
    icon: Gem,
    title: "Curated Luxury Collection",
    text: "Every automobile is selected for its design, provenance and condition. Fewer cars, chosen with more care.",
  },
  {
    icon: Rotate3d,
    title: "Immersive Vehicle Exploration",
    text: "Detailed galleries for every car and a 3D explorer for selected models, with a 3D configurator on the way.",
  },
  {
    icon: Sparkles,
    title: "Personalized Automotive Experience",
    text: "Save favourites, compare specifications and arrange a private viewing around your schedule.",
  },
];

export function WhyAutovera() {
  return (
    <section
      id="experience"
      className="bg-charcoal scroll-mt-20 py-24 md:py-36"
    >
      <Container>
        <Reveal>
          <SectionHeading
            eyebrow="Why AUTOVÉRA"
            title={
              <>
                An experience as considered as the{" "}
                <em className="text-gold">machines</em> themselves
              </>
            }
          />
        </Reveal>

        <Reveal stagger={0.12} className="mt-16 grid gap-6 md:grid-cols-3">
          {features.map((feature, index) => (
            <article
              key={feature.title}
              className="group border-ivory/10 bg-card hover:border-gold/50 relative flex flex-col border p-8 transition-colors duration-700 md:p-10"
            >
              <div className="flex items-start justify-between">
                <span className="text-ivory/25 group-hover:text-gold font-serif text-5xl font-light transition-colors duration-700">
                  0{index + 1}
                </span>
                <feature.icon className="text-gold size-7" strokeWidth={1.1} />
              </div>
              <h3 className="text-ivory mt-16 font-serif text-3xl leading-tight font-light">
                {feature.title}
              </h3>
              <p className="text-muted mt-4 text-sm leading-relaxed">
                {feature.text}
              </p>
              <span
                aria-hidden
                className="bg-gold ease-luxe absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 transition-transform duration-700 group-hover:scale-x-100"
              />
            </article>
          ))}
        </Reveal>
      </Container>
    </section>
  );
}
