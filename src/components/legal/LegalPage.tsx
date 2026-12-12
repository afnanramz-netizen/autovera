import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { legalReviewed } from "@/lib/legal";

/*
  The layout shared by the About, Privacy and Terms pages: a page header, a
  short list of the sections down the left on a wide screen, and the sections
  themselves as plain readable text. The words belong to each page; this file
  only decides how they look.
*/

export type LegalSection = {
  /** The address fragment, so a section can be linked to: "/privacy#cookies". */
  id: string;
  title: string;
  body: ReactNode;
};

export function LegalPage({
  label,
  eyebrow,
  title,
  description,
  updated,
  sections,
}: {
  /** The last breadcrumb. */
  label: string;
  eyebrow: string;
  title: ReactNode;
  description: string;
  /** Shown above the sections when given: "Last updated 12 December 2026". */
  updated?: string;
  sections: LegalSection[];
}) {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label }]}
        eyebrow={eyebrow}
        title={title}
        description={description}
      />
      <Container className="grid gap-12 py-16 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] lg:gap-20">
        <nav
          aria-label="On this page"
          className="lg:sticky lg:top-28 lg:self-start"
        >
          <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
            On this page
          </p>
          <ul className="mt-4 space-y-1">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-silver hover:text-gold inline-flex min-h-7 items-center text-sm transition-colors"
                >
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="max-w-3xl min-w-0">
          {updated && (
            <p className="text-muted text-xs">Last updated {updated}.</p>
          )}
          {updated && !legalReviewed && (
            <p className="border-gold/40 text-silver mt-6 border px-5 py-4 text-sm leading-relaxed">
              <span className="tracking-luxe text-gold block text-[0.65rem] font-semibold uppercase">
                Plain-language draft
              </span>
              <span className="mt-2 block">
                This page was written by the site&apos;s author to describe what
                this demonstration site really does. It has not been checked by
                a lawyer.
              </span>
            </p>
          )}

          <div className="[&>section+section]:border-ivory/10 mt-10 first:mt-0 [&>section+section]:mt-12 [&>section+section]:border-t [&>section+section]:pt-12">
            {sections.map((section) => (
              <section
                key={section.id}
                id={section.id}
                aria-labelledby={`${section.id}-title`}
                className="scroll-mt-28"
              >
                <h2
                  id={`${section.id}-title`}
                  className="text-ivory font-serif text-3xl leading-tight font-light"
                >
                  {section.title}
                </h2>
                <div className="text-muted mt-6 space-y-5 text-sm leading-relaxed break-words md:text-base">
                  {section.body}
                </div>
              </section>
            ))}
          </div>
        </div>
      </Container>
    </>
  );
}

/** A bulleted list inside a section. */
export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="marker:text-gold/60 list-disc space-y-2 pl-5">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

/** Term and explanation pairs, stacked on a phone and side by side from md. */
export function Facts({
  items,
}: {
  items: { term: string; detail: ReactNode }[];
}) {
  return (
    <dl className="divide-ivory/10 border-ivory/10 divide-y border-y">
      {items.map((item) => (
        <div
          key={item.term}
          className="grid gap-2 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8"
        >
          <dt className="text-ivory text-sm font-medium">{item.term}</dt>
          <dd>{item.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A link inside running text. */
export function TextLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const className =
    "text-silver hover:text-gold underline underline-offset-4 transition-colors";
  // A jump to another part of the same page, or to the visitor's mail program.
  if (href.startsWith("#") || href.startsWith("mailto:")) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }
  // A file in /public (a credits text, say) is not a page, so it gets a plain link.
  const isFile = /\.[a-z0-9]+$/i.test(href);
  if (href.startsWith("/") && !isFile) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}
