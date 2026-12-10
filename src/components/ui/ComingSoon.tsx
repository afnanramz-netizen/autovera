import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

// Temporary page body used until each section is built in its own phase.
export function ComingSoon({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <section className="flex min-h-[80vh] items-center pt-20">
      <Container className="text-center">
        <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
          In the atelier
        </p>
        <h1 className="text-ivory mt-5 font-serif text-5xl font-light md:text-7xl">
          {title}
        </h1>
        <p className="text-silver/70 mx-auto mt-6 max-w-md text-sm leading-relaxed">
          {description}
        </p>
        <Button href="/" variant="outline" className="mt-10">
          Return Home
        </Button>
      </Container>
    </section>
  );
}
