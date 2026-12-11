import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/SectionHeading";

/** The frame shared by the sign-in, sign-up and password pages. */
export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  /** Links under the form, e.g. "No account yet? Create one". */
  footer?: ReactNode;
}) {
  return (
    <section className="relative flex min-h-[88vh] items-center overflow-hidden pt-32 pb-24 md:pt-40">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_50%_0%,rgba(198,166,107,0.13),transparent_70%)]"
      />
      <Container className="relative">
        <div className="mx-auto w-full max-w-md">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="text-ivory mt-6 font-serif text-5xl leading-[1.04] font-light md:text-6xl">
            {title}
          </h1>
          {description && (
            <p className="text-muted mt-5 text-sm leading-relaxed">
              {description}
            </p>
          )}
          <div className="mt-10">{children}</div>
          {footer && (
            <div className="border-ivory/10 text-muted mt-10 border-t pt-6 text-sm leading-relaxed">
              {footer}
            </div>
          )}
        </div>
      </Container>
    </section>
  );
}

/** Shown in place of a form when the site has no account service. */
export function AccountsUnavailable() {
  return (
    <p className="border-ivory/15 text-silver border px-5 py-4 text-sm leading-relaxed">
      Accounts are not available on this copy of the site: it has not been
      connected to its account service. Everything else on AUTOVÉRA works as
      usual.
    </p>
  );
}

export const authLink =
  "text-gold hover:text-gold-soft underline underline-offset-4 transition-colors duration-300";
