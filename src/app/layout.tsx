import type { Metadata } from "next";
import { Suspense } from "react";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { OutsideStudio } from "@/components/layout/OutsideStudio";
import { AccountSync } from "@/components/providers/AccountSync";
import { ClientEffects } from "@/components/providers/ClientEffects";
import { NoticeBar } from "@/components/ui/NoticeBar";
import { Preloader } from "@/components/ui/Preloader";
import { CompareTrayLoader } from "@/components/vehicles/CompareTrayLoader";
import { siteConfig } from "@/lib/constants";
import { siteUrl } from "@/lib/site";
import "./globals.css";

// Serif for headings, sans-serif for body text.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

const defaultTitle = `${siteConfig.name} — ${siteConfig.tagline}`;

export const metadata: Metadata = {
  // Lets every page give its address and picture as a short path.
  metadataBase: new URL(siteUrl()),
  title: {
    default: defaultTitle,
    template: `%s — ${siteConfig.name}`,
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  // How a shared link looks. A page that sets its own "openGraph" replaces
  // this whole block, so it repeats the site name. The picture comes from
  // app/opengraph-image.tsx.
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: defaultTitle,
    description: siteConfig.description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: siteConfig.description,
  },
};

// The root layout wraps every page: navbar on top, footer at the bottom.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${manrope.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/* Without JavaScript the loading screen could never lift, so hide it. */}
        <noscript>
          <style>{`#preloader { display: none; }`}</style>
        </noscript>
        {/* First stop for the Tab key: jumps past the menu to the page. The
            admin pages and the Configurator studio have their own. */}
        <OutsideStudio>
          <a
            href="#main-content"
            className="bg-gold text-obsidian fixed top-3 left-3 z-[90] -translate-y-20 px-4 py-2 text-xs font-semibold tracking-[0.16em] uppercase focus:translate-y-0"
          >
            Skip to content
          </a>
        </OutsideStudio>
        <Preloader />
        <ClientEffects />
        <AccountSync />
        {/* The Configurator's studio has its own header and fills the
            screen: the site's bar, footer and comparison bar step aside. */}
        <OutsideStudio>
          <Navbar />
        </OutsideStudio>
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <OutsideStudio>
          <Footer />
        </OutsideStudio>
        <OutsideStudio>
          <Suspense fallback={null}>
            <CompareTrayLoader />
          </Suspense>
        </OutsideStudio>
        <NoticeBar />
      </body>
    </html>
  );
}
