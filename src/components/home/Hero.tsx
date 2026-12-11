"use client";

import Image from "next/image";
import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import { gsap, LOADED_EVENT, MOTION_OK, useGSAP } from "@/lib/gsap";
import { images } from "@/lib/data/demo";

const headline = ["Beyond", "the", "Drive."];

const facts = [
  { value: "05", label: "Featured marques" },
  { value: "04", label: "Curated categories" },
  { value: "3D", label: "Showroom in development" },
];

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        // 1. Entrance: runs once the loading screen starts to lift.
        const intro = gsap
          .timeline({ paused: true, defaults: { ease: "power4.out" } })
          .from(
            "[data-hero-image]",
            { scale: 1.3, duration: 2.6, ease: "power3.out" },
            0,
          )
          .from(
            "[data-hero-veil]",
            { opacity: 1, duration: 1.8, ease: "power2.out" },
            0,
          )
          .from(
            "[data-hero-word]",
            { yPercent: 115, duration: 1.4, stagger: 0.14 },
            0.35,
          )
          .from(
            "[data-hero-fade]",
            {
              opacity: 0,
              y: 28,
              duration: 1.1,
              stagger: 0.12,
              ease: "power3.out",
            },
            1.1,
          );

        const start = () => intro.play();
        if (document.documentElement.dataset.loaded === "true") start();
        else window.addEventListener(LOADED_EVENT, start, { once: true });

        // 2. Ambient: the photograph breathes very slowly.
        gsap.to("[data-hero-drift]", {
          scale: 1.07,
          xPercent: -1.2,
          duration: 16,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true,
        });

        // 3. Scroll: image sinks and text fades as the visitor moves on.
        const scroll = {
          trigger: root.current,
          start: "top top",
          end: "bottom top",
          scrub: true,
        };
        gsap.to("[data-hero-parallax]", {
          yPercent: 16,
          ease: "none",
          scrollTrigger: scroll,
        });
        gsap.to("[data-hero-content]", {
          opacity: 0,
          yPercent: -8,
          ease: "none",
          scrollTrigger: { ...scroll, end: "70% top" },
        });

        return () => window.removeEventListener(LOADED_EVENT, start);
      });
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      aria-label="Introduction"
      className="bg-obsidian relative flex h-svh min-h-[42rem] flex-col overflow-hidden"
    >
      {/* Photograph */}
      <div data-hero-parallax className="absolute inset-0">
        <div data-hero-image className="absolute inset-0">
          <div data-hero-drift className="absolute inset-0">
            <Image
              src={images.hero}
              alt="Dark sports car with glowing amber headlights on wet tarmac at night"
              fill
              preload
              sizes="100vw"
              className="object-cover object-[50%_58%]"
            />
          </div>
        </div>
      </div>

      {/* Lighting: top and bottom fades plus a warm glow in the corner */}
      <div
        aria-hidden
        className="from-obsidian via-obsidian/55 absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b to-transparent"
      />
      <div
        aria-hidden
        className="from-obsidian via-obsidian/70 absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t to-transparent"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_0%_0%,rgba(198,166,107,0.22),transparent_70%)]"
      />
      <div
        data-hero-veil
        aria-hidden
        className="bg-obsidian absolute inset-0 opacity-0"
      />

      <div data-hero-content className="relative flex flex-1 flex-col">
        {/* Side details, desktop only */}
        <div
          data-hero-fade
          className="text-muted absolute top-1/2 left-10 hidden -translate-y-1/2 flex-col items-center gap-4 xl:flex"
        >
          <span className="text-ivory font-serif text-lg">01</span>
          <span aria-hidden className="bg-ivory/30 h-24 w-px" />
          <span className="tracking-luxe text-[0.6rem] uppercase [writing-mode:vertical-rl]">
            Scroll
          </span>
        </div>
        <p
          data-hero-fade
          className="tracking-luxe text-muted absolute top-1/2 right-10 hidden -translate-y-1/2 text-[0.6rem] uppercase [writing-mode:vertical-rl] xl:block"
        >
          Established 2026 · Demonstration collection
        </p>

        {/* Headline */}
        <div className="px-6 pt-32 text-center md:pt-36">
          <p
            data-hero-fade
            className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase"
          >
            Curated luxury automobiles
          </p>
          <h1 className="mt-5 font-serif text-[clamp(3.4rem,11.5vw,11.5rem)] leading-[0.9] font-light tracking-[-0.01em] uppercase">
            {headline.map((word) => (
              <span
                key={word}
                className="mx-[0.12em] inline-block overflow-hidden pt-[0.08em] align-bottom"
              >
                <span
                  data-hero-word
                  className={
                    word === "the"
                      ? "text-gold inline-block italic"
                      : "from-ivory via-ivory to-ivory/25 inline-block bg-gradient-to-b bg-clip-text text-transparent"
                  }
                >
                  {word}
                </span>
              </span>
            ))}
          </h1>
        </div>

        {/* Supporting text and actions */}
        <div className="mt-auto px-6 pb-10 text-center md:pb-12">
          <p
            data-hero-fade
            className="text-silver mx-auto max-w-md text-base leading-relaxed md:text-lg"
          >
            Discover a world where engineering meets extraordinary design.
          </p>
          <div
            data-hero-fade
            className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row"
          >
            <Button href="/inventory" size="lg" className="w-full sm:w-auto">
              Explore Collection
            </Button>
            <Button
              href="#experience"
              variant="outline"
              size="lg"
              className="bg-obsidian/30 w-full backdrop-blur-sm sm:w-auto"
            >
              Discover the Experience
            </Button>
          </div>
        </div>

        {/* Facts strip */}
        <dl
          data-hero-fade
          className="border-ivory/10 bg-obsidian/40 grid grid-cols-3 border-t backdrop-blur-md"
        >
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="border-ivory/10 flex flex-col-reverse items-center gap-1 border-l px-3 py-4 text-center first:border-l-0 md:py-5"
            >
              <dt className="text-muted text-[0.6rem] tracking-[0.18em] uppercase md:text-[0.65rem]">
                {fact.label}
              </dt>
              <dd className="text-gold font-serif text-xl md:text-2xl">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
