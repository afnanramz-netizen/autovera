"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type TouchEvent,
} from "react";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { Overlay } from "@/components/ui/Overlay";
import { cn } from "@/lib/utils";
import type { VehicleImage } from "@/types";

const controlClass =
  "border-ivory/20 bg-obsidian/55 text-ivory hover:border-gold hover:text-gold flex size-11 items-center justify-center border backdrop-blur-md transition-colors duration-300";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/*
  Photo gallery for a vehicle page.
  - One large photo, changed with the arrows, the thumbnails or a swipe.
  - All photos are stacked on top of each other and only the current one is
    visible. Changing photo is then just a soft fade, with no loading gap.
  - The expand button opens a full-screen viewer (arrow keys and Escape work).
*/
export function VehicleGallery({
  images,
  name,
}: {
  images: VehicleImage[];
  name: string;
}) {
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const count = images.length;

  const step = useCallback(
    (delta: number) => setIndex((current) => (current + delta + count) % count),
    [count],
  );

  // Left and right arrow keys while the full-screen viewer is open.
  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") step(1);
      if (event.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [fullscreen, step]);

  // Swipe left or right on a touch screen.
  const touchStart = useRef<number | null>(null);
  const swipe = {
    onTouchStart: (event: TouchEvent) => {
      touchStart.current = event.touches[0].clientX;
    },
    onTouchEnd: (event: TouchEvent) => {
      if (touchStart.current === null) return;
      const distance = event.changedTouches[0].clientX - touchStart.current;
      touchStart.current = null;
      if (Math.abs(distance) > 48) step(distance < 0 ? 1 : -1);
    },
  };

  const counter = `${pad(index + 1)} / ${pad(count)}`;

  return (
    <div>
      <div
        {...swipe}
        className="bg-charcoal relative aspect-[4/3] overflow-hidden md:aspect-[3/2]"
      >
        {images.map((image, position) => (
          <Image
            key={image.src}
            src={image.src}
            alt={image.alt}
            fill
            preload={position === 0}
            sizes="(min-width: 1280px) 800px, (min-width: 1024px) 60vw, 100vw"
            aria-hidden={position !== index}
            className={cn(
              "ease-luxe object-cover transition-[opacity,scale] duration-700",
              position === index
                ? "scale-100 opacity-100"
                : "scale-[1.03] opacity-0",
            )}
          />
        ))}

        <button
          type="button"
          onClick={() => setFullscreen(true)}
          aria-label={`Open ${name} photos in full screen`}
          className="absolute inset-0 cursor-zoom-in"
        />
        <div
          aria-hidden
          className="from-obsidian/70 pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t to-transparent"
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between p-4 md:p-5">
          <p
            aria-live="polite"
            className="text-ivory font-serif text-xl tabular-nums"
          >
            <span className="sr-only">Photo </span>
            {counter}
          </p>
          <div className="pointer-events-auto flex gap-2">
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous photo"
                  className={controlClass}
                >
                  <ChevronLeft className="size-5" strokeWidth={1.4} />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next photo"
                  className={controlClass}
                >
                  <ChevronRight className="size-5" strokeWidth={1.4} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              aria-label="View full screen"
              title="View full screen"
              className={controlClass}
            >
              <Expand className="size-4" strokeWidth={1.4} />
            </button>
          </div>
        </div>
      </div>

      {count > 1 && (
        <ul className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
          {images.map((image, position) => (
            <li key={image.src}>
              <button
                type="button"
                onClick={() => setIndex(position)}
                aria-label={`Show photo ${position + 1} of ${count}`}
                aria-current={position === index}
                className={cn(
                  "relative block aspect-[4/3] w-full overflow-hidden border transition-[opacity,border-color] duration-300",
                  position === index
                    ? "border-gold"
                    : "border-transparent opacity-50 hover:opacity-100",
                )}
              >
                <Image
                  src={image.src}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 160px, 24vw"
                  className="object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Full-screen viewer */}
      <Overlay
        open={fullscreen}
        onClose={() => setFullscreen(false)}
        label={`${name} photo gallery`}
        variant="fullscreen"
      >
        <div className="flex h-20 shrink-0 items-center justify-between gap-6 px-6 md:px-10">
          <p className="text-ivory truncate font-serif text-xl font-light md:text-2xl">
            {name}
          </p>
          <div className="flex shrink-0 items-center gap-6">
            <p className="text-silver font-serif text-lg tabular-nums">
              {counter}
            </p>
            <button
              type="button"
              onClick={() => setFullscreen(false)}
              aria-label="Close full screen"
              className={controlClass}
            >
              <X className="size-5" strokeWidth={1.4} />
            </button>
          </div>
        </div>

        <div {...swipe} className="relative min-h-0 flex-1">
          <motion.div
            key={index}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 md:inset-x-24"
          >
            <Image
              src={images[index].src}
              alt={images[index].alt}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </motion.div>

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous photo"
                className={cn(
                  controlClass,
                  "absolute top-1/2 left-4 -translate-y-1/2 md:left-8",
                )}
              >
                <ChevronLeft className="size-5" strokeWidth={1.4} />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next photo"
                className={cn(
                  controlClass,
                  "absolute top-1/2 right-4 -translate-y-1/2 md:right-8",
                )}
              >
                <ChevronRight className="size-5" strokeWidth={1.4} />
              </button>
            </>
          )}
        </div>

        <p className="text-muted shrink-0 px-6 py-4 text-center text-xs">
          {images[index].alt}
        </p>
        {count > 1 && (
          <ul className="flex shrink-0 justify-center gap-2 px-6 pb-6">
            {images.map((image, position) => (
              <li key={image.src}>
                <button
                  type="button"
                  onClick={() => setIndex(position)}
                  aria-label={`Show photo ${position + 1} of ${count}`}
                  aria-current={position === index}
                  className={cn(
                    "relative block h-12 w-16 overflow-hidden border transition-[opacity,border-color] duration-300 md:h-14 md:w-20",
                    position === index
                      ? "border-gold"
                      : "border-transparent opacity-45 hover:opacity-100",
                  )}
                >
                  <Image
                    src={image.src}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Overlay>
    </div>
  );
}
