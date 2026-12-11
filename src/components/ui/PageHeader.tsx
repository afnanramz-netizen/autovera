import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/ui/Breadcrumbs";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/SectionHeading";

// Top of an inner page: breadcrumb, small label, large serif title.
export function PageHeader({
  crumbs,
  eyebrow,
  title,
  description,
  children,
}: {
  crumbs: Crumb[];
  eyebrow: string;
  title: ReactNode;
  description?: string;
  /** Optional controls shown to the right of the title on desktop. */
  children?: ReactNode;
}) {
  return (
    <header className="border-ivory/10 relative overflow-hidden border-b pt-32 pb-12 md:pt-40 md:pb-16">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_50%_70%_at_0%_0%,rgba(198,166,107,0.14),transparent_70%)]"
      />
      <Container className="relative">
        <Breadcrumbs items={crumbs} />
        <div className="mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h1 className="text-ivory mt-6 font-serif text-5xl leading-[1.02] font-light md:text-7xl">
              {title}
            </h1>
            {description && (
              <p className="text-muted mt-6 max-w-xl text-base leading-relaxed">
                {description}
              </p>
            )}
          </div>
          {children && <div className="shrink-0">{children}</div>}
        </div>
      </Container>
    </header>
  );
}
