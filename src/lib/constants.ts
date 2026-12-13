export const siteConfig = {
  name: "AUTOVÉRA",
  tagline: "Beyond the Drive",
  description:
    "AUTOVÉRA is a curated marketplace for the world's finest automobiles. Explore, configure and reserve in a cinematic digital showroom.",
} as const;

export const mainNav = [
  { label: "Home", href: "/" },
  { label: "Explore Cars", href: "/inventory" },
  { label: "Configurator", href: "/configurator" },
  { label: "Showroom", href: "/showroom" },
  { label: "Car Finder", href: "/finder" },
  { label: "Compare", href: "/compare" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
] as const;

export const footerNav = [
  {
    title: "Explore",
    links: [
      { label: "Explore Cars", href: "/inventory" },
      { label: "Virtual Showroom", href: "/showroom" },
      { label: "Configurator", href: "/configurator" },
      { label: "Car Finder", href: "/finder" },
      { label: "Compare", href: "/compare" },
      { label: "Wishlist", href: "/wishlist" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About AUTOVÉRA", href: "/about" },
      { label: "Book a Viewing", href: "/test-drive" },
      { label: "Contact", href: "/contact" },
      { label: "Sign In", href: "/login" },
    ],
  },
] as const;

// The site owner's own contact details (shown in the footer and on /contact).
// The Contact page and the Terms say these belong to the project's maker and
// that there is no real showroom. Change those sentences if these change.
export const contactInfo = [
  { label: "Showroom", value: "Sanigawan Road" },
  { label: "Email", value: "afnanramz3579@gmail.com" },
  { label: "Telephone", value: "7355312008" },
] as const;

export const socialLinks = [
  { label: "Instagram", href: "https://www.instagram.com" },
  { label: "YouTube", href: "https://www.youtube.com" },
  { label: "LinkedIn", href: "https://www.linkedin.com" },
  { label: "X", href: "https://x.com" },
] as const;

export const legalLinks = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms and Conditions", href: "/terms" },
] as const;
