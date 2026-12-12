"use client";

/*
  The Virtual Showroom's front page: what a visitor sees at /showroom before
  stepping inside. It is an ordinary page with the site's navigation, so it
  loads at once. The 3D engine and the car models are only fetched when the
  visitor presses "Enter the showroom".
*/

import Link from "next/link";
import { ArrowUpRight, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/SectionHeading";
import type { ShowroomCar } from "@/lib/showroom/cars";
import { ControlList } from "./ShowroomPanels";

export function ShowroomFront({
  cars,
  megabytes,
  webgl,
  touch,
  onEnter,
  onIntent,
}: {
  cars: ShowroomCar[];
  /** Size of the car models that entering downloads, already rounded. */
  megabytes: string;
  /** Whether this browser can draw 3D. Null while that is being checked. */
  webgl: boolean | null;
  touch: boolean;
  onEnter: () => void;
  /** The visitor is about to enter: a good moment to start fetching. */
  onIntent: () => void;
}) {
  return (
    <>
      <section className="relative flex min-h-svh items-end overflow-hidden">
        <Backdrop />
        <Container className="relative pt-36 pb-16 md:pb-24">
          <Eyebrow>Virtual showroom · Now open</Eyebrow>
          <h1 className="text-ivory mt-6 max-w-4xl font-serif text-5xl leading-[0.95] font-light uppercase md:text-7xl lg:text-8xl">
            Walk the <em className="text-gold">Collection</em>
          </h1>
          <p className="text-silver mt-7 max-w-xl text-base leading-relaxed">
            Step into a 3D showroom and walk among {cars.length} cars on their
            platforms. Go up to one to read its details, then inspect it from
            every angle or change its colours.
          </p>

          {webgl === false ? (
            <p
              role="status"
              className="border-gold/40 text-silver mt-10 flex max-w-xl gap-3 border px-4 py-4 text-sm leading-relaxed"
            >
              <TriangleAlert
                className="text-gold mt-0.5 size-5 shrink-0"
                strokeWidth={1.4}
              />
              This browser cannot show 3D: its 3D graphics are switched off or
              not supported. The cars on display are listed below, with links to
              their pages.
            </p>
          ) : (
            <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <Button
                size="lg"
                onClick={onEnter}
                onPointerEnter={onIntent}
                onFocus={onIntent}
                disabled={webgl === null || cars.length === 0}
              >
                Enter the Showroom
              </Button>
              <Button href="#on-display" variant="ghost">
                Cars on display
              </Button>
            </div>
          )}

          <p className="text-muted mt-6 max-w-xl text-xs leading-relaxed">
            Entering downloads the 3D engine and about {megabytes} MB of car
            models. Works with a keyboard and mouse, or on a touch screen.
          </p>
        </Container>
      </section>

      <section
        id="on-display"
        className="bg-obsidian scroll-mt-24 py-20 md:py-28"
      >
        <Container>
          <Eyebrow>On display</Eyebrow>
          <h2 className="text-ivory mt-6 max-w-2xl font-serif text-4xl leading-[1.05] font-light md:text-5xl">
            {cars.length} cars, each on its own platform
          </h2>
          <p className="text-muted mt-5 max-w-2xl text-sm leading-relaxed">
            Each car is named for what its 3D model really shows. Where that is
            not the exact car in the listing, both names are given.
          </p>

          <ul className="border-ivory/10 mt-10 grid border-t md:grid-cols-2 md:gap-x-12">
            {cars.map((car, index) => (
              <li key={car.slug} className="border-ivory/10 border-b py-7">
                <p className="text-muted font-serif text-sm tabular-nums">
                  Platform {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="text-ivory mt-1.5 font-serif text-2xl leading-tight font-light">
                  {car.name}
                </h3>
                <p className="text-muted mt-1.5 text-xs leading-relaxed">
                  {car.difference
                    ? `Shown for the ${car.listing.name} listing, which it is not an exact model of.`
                    : "The listed vehicle."}
                </p>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                  <FrontLink href={car.inspectHref}>Inspect in 3D</FrontLink>
                  {car.customizeHref && (
                    <FrontLink href={car.customizeHref}>Customize</FrontLink>
                  )}
                  <FrontLink href={car.listing.href}>Listing</FrontLink>
                </div>
                <p className="text-muted/90 mt-4 text-[0.68rem] leading-relaxed">
                  3D model: “{car.credit.title}” by {car.credit.author},{" "}
                  {car.credit.license}.{" "}
                  <Link
                    href={`${car.inspectHref}#model-credit`}
                    className="text-silver hover:text-gold underline decoration-white/25 underline-offset-4 transition-colors duration-300"
                  >
                    Credit and licence
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="bg-charcoal py-20 md:py-28">
        <Container>
          <Eyebrow>How to move</Eyebrow>
          <h2 className="text-ivory mt-6 max-w-2xl font-serif text-4xl leading-[1.05] font-light md:text-5xl">
            Walk, look, choose
          </h2>
          <div className="mt-10 max-w-3xl">
            <ControlList touch={touch} />
          </div>
          <p className="text-muted mt-8 max-w-2xl text-xs leading-relaxed">
            The room is a digital design by AUTOVÉRA, not a photograph of a real
            building. A list of the cars inside the showroom lets you reach
            every car without walking.
          </p>
        </Container>
      </section>
    </>
  );
}

function FrontLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="text-gold hover:text-gold-soft tracking-luxe inline-flex h-9 items-center gap-2 text-[0.65rem] font-semibold uppercase transition-colors duration-300"
    >
      {children}
      <ArrowUpRight className="size-3.5" strokeWidth={1.5} />
    </Link>
  );
}

/**
 * The picture behind the front page's heading: lines of light running away
 * down a dark room, drawn with plain shapes. It is a hint of the showroom,
 * not a photograph of it.
 */
function Backdrop() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,#06070a_0%,#0b0d11_46%,#050608_100%)]" />
      <svg
        className="absolute inset-0 size-full"
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          {/* Bright near the viewer, fading towards the far end of the room. */}
          <linearGradient id="showroom-strip-up" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="showroom-strip-down" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.02" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.2" />
          </linearGradient>
          <radialGradient id="showroom-glow" cx="0.5" cy="0.47" r="0.5">
            <stop offset="0" stopColor="#c6a66b" stopOpacity="0.3" />
            <stop offset="0.5" stopColor="#c6a66b" stopOpacity="0.06" />
            <stop offset="1" stopColor="#c6a66b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#showroom-glow)" />
        {/* Ceiling strips, meeting at the far end of the room. */}
        {[-900, -330, 330, 900].map((reach) => (
          <polygon
            key={`ceiling${reach}`}
            points={`800,424 ${800 + reach - 5},-20 ${800 + reach + 5},-20`}
            fill="url(#showroom-strip-up)"
          />
        ))}
        {/* Their reflections in the floor. */}
        {[-900, -330, 330, 900].map((reach) => (
          <polygon
            key={`floor${reach}`}
            points={`800,424 ${800 + reach * 1.15 - 9},920 ${800 + reach * 1.15 + 9},920`}
            fill="url(#showroom-strip-down)"
          />
        ))}
        <rect
          x="0"
          y="423"
          width="1600"
          height="1"
          fill="#c6a66b"
          opacity="0.28"
        />
      </svg>
      <div className="from-obsidian via-obsidian/55 absolute inset-0 bg-gradient-to-t to-transparent" />
      <div className="from-obsidian/85 absolute inset-0 bg-gradient-to-r to-transparent" />
      <div className="border-gold/20 pointer-events-none absolute inset-4 border md:inset-6" />
    </div>
  );
}
