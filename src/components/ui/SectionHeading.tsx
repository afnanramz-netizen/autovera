import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Small gold label with a thin rule, used above headings.
export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "tracking-luxe text-gold flex items-center gap-4 text-[0.65rem] font-semibold uppercase",
        className,
      )}
    >
      <span aria-hidden className="bg-gold/70 h-px w-10" />
      {children}
    </p>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("max-w-3xl", className)}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="text-ivory mt-6 font-serif text-4xl leading-[1.05] font-light md:text-6xl">
        {title}
      </h2>
      {description && (
        <p className="text-muted mt-6 max-w-xl text-base leading-relaxed">
          {description}
        </p>
      )}
    </div>
  );
}
