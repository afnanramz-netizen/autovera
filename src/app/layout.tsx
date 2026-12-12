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

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s — ${siteConfig.name}`,
  },
  description: siteConfig.description,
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
        <Preloader />
        <ClientEffects />
        <AccountSync />
        {/* The Configurator's studio has its own header and fills the
            screen: the site's bar, footer and comparison bar step aside. */}
        <OutsideStudio>
          <Navbar />
        </OutsideStudio>
        <main className="flex-1">{children}</main>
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
