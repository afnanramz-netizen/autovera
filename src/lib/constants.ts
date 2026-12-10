export const siteConfig = {
  name: "AUTOVÉRA",
  tagline: "Beyond the Drive",
  description:
    "AUTOVÉRA is a curated marketplace for the world's finest automobiles. Explore, configure and reserve in a cinematic digital showroom.",
} as const;

export const mainNav = [
  { label: "Inventory", href: "/inventory" },
  { label: "Showroom", href: "/showroom" },
  { label: "Configurator", href: "/configurator" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
] as const;

export const footerNav = [
  {
    title: "Explore",
    links: [
      { label: "Inventory", href: "/inventory" },
      { label: "Virtual Showroom", href: "/showroom" },
      { label: "Configurator", href: "/configurator" },
      { label: "Compare", href: "/compare" },
    ],
  },
  {
    title: "Services",
    links: [
      { label: "Book a Test Drive", href: "/test-drive" },
      { label: "Enquiries", href: "/contact" },
      { label: "About AUTOVÉRA", href: "/about" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Sign In", href: "/login" },
      { label: "Create Account", href: "/signup" },
    ],
  },
] as const;
