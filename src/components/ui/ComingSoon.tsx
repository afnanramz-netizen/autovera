import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

type Action = { label: string; href: string };

// Honest placeholder for a page or feature that has not been built yet.
export function ComingSoon({
  title,
  description,
  eyebrow = "In the atelier",
  action = { label: "Return Home", href: "/" },
  secondaryAction,
}: {
  title: string;
  description: string;
  eyebrow?: string;
  action?: Action;
  secondaryAction?: Action;
}) {
  return (
    <section className="flex min-h-[80vh] items-center pt-20">
      <Container className="text-center">
        <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
          {eyebrow}
        </p>
        <h1 className="text-ivory mt-5 font-serif text-5xl font-light md:text-7xl">
          {title}
        </h1>
        <p className="text-silver/70 mx-auto mt-6 max-w-md text-sm leading-relaxed">
          {description}
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button href={action.href} variant="outline">
            {action.label}
          </Button>
          {secondaryAction && (
            <Button href={secondaryAction.href} variant="ghost">
              {secondaryAction.label}
            </Button>
          )}
        </div>
      </Container>
    </section>
  );
}
