import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/layout/Logo";
import { footerNav, siteConfig } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="border-ivory/10 bg-charcoal border-t">
      <Container className="grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="text-silver/70 mt-5 max-w-xs text-sm leading-relaxed">
            A curated marketplace for the world&apos;s finest automobiles.
          </p>
          <p className="tracking-luxe text-gold mt-6 text-[0.65rem] font-medium uppercase">
            {siteConfig.tagline}.
          </p>
        </div>

        {footerNav.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="tracking-luxe text-ivory text-[0.65rem] font-semibold uppercase">
              {group.title}
            </h2>
            <ul className="mt-5 flex flex-col gap-3">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-silver/70 hover:text-gold text-sm transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>

      <div className="border-ivory/10 border-t">
        <Container className="text-silver/50 flex flex-col gap-2 py-6 text-xs sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 AUTOVÉRA. A portfolio project by Afnan Ramz.</p>
          <p>
            Demonstration only. All marques and trademarks belong to their
            respective owners.
          </p>
        </Container>
      </div>
    </footer>
  );
}
