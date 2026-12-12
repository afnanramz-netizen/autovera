import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/layout/Logo";
import {
  contactInfo,
  footerNav,
  legalLinks,
  siteConfig,
  socialLinks,
} from "@/lib/constants";

const headingClass =
  "tracking-luxe text-ivory text-[0.65rem] font-semibold uppercase";
const linkClass =
  "text-muted hover:text-gold inline-flex min-h-7 items-center text-sm transition-colors duration-300";

export function Footer() {
  return (
    <footer className="border-ivory/10 bg-obsidian border-t">
      <Container className="grid gap-12 py-20 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.3fr]">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="text-muted mt-6 max-w-xs text-sm leading-relaxed">
            A curated marketplace for the world&apos;s finest automobiles.
          </p>
          <p className="tracking-luxe text-gold mt-6 text-[0.65rem] font-medium uppercase">
            {siteConfig.tagline}.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-0.5">
            {socialLinks.map((social) => (
              <li key={social.label}>
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tracking-luxe text-silver hover:text-gold inline-flex min-h-7 min-w-7 items-center justify-center text-[0.65rem] font-medium uppercase transition-colors duration-300"
                >
                  {social.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {footerNav.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className={headingClass}>{group.title}</h2>
            <ul className="mt-5 flex flex-col gap-1.5">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div>
          <h2 className={headingClass}>Contact</h2>
          <dl className="mt-6 flex flex-col gap-4">
            {contactInfo.map((item) => (
              <div key={item.label}>
                <dt className="text-muted/70 text-[0.65rem] tracking-[0.18em] uppercase">
                  {item.label}
                </dt>
                <dd className="text-silver mt-1 text-sm">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Container>

      <div className="border-ivory/10 border-t">
        <Container className="text-muted/80 flex flex-col gap-4 py-7 text-xs lg:flex-row lg:items-center lg:justify-between">
          <p>© 2026 AUTOVÉRA. A portfolio project by Afnan Ramz.</p>
          <p className="max-w-md lg:text-center">
            Demonstration only. Marques belong to their respective owners.
            Photography via Unsplash.
          </p>
          <ul className="flex gap-6">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="hover:text-gold inline-flex min-h-7 items-center transition-colors duration-300"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </div>
    </footer>
  );
}
