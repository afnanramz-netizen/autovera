"use client";

import Image from "next/image";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";
import { cn } from "@/lib/utils";

/*
  A photograph that:
  - wipes into view the first time it is scrolled to (reveal), and
  - drifts slightly slower than the page while scrolling (parallax).
  The parent decides the size; this component fills it.
*/
export function CinematicImage({
  src,
  alt,
  sizes,
  className,
  imageClassName,
  reveal = true,
  parallax = true,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  imageClassName?: string;
  reveal?: boolean;
  parallax?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MOTION_OK, () => {
        if (reveal) {
          gsap.from(frame.current, {
            clipPath: "inset(0% 0% 100% 0%)",
            duration: 1.5,
            ease: "power4.inOut",
            scrollTrigger: {
              trigger: frame.current,
              start: "top 88%",
              once: true,
            },
          });
          gsap.from(inner.current, {
            scale: 1.25,
            duration: 2,
            ease: "power3.out",
            scrollTrigger: {
              trigger: frame.current,
              start: "top 88%",
              once: true,
            },
          });
        }
        if (parallax) {
          gsap.fromTo(
            inner.current,
            { yPercent: -7 },
            {
              yPercent: 7,
              ease: "none",
              scrollTrigger: {
                trigger: frame.current,
                start: "top bottom",
                end: "bottom top",
                scrub: true,
              },
            },
          );
        }
      });
    },
    { scope: frame },
  );

  return (
    <div
      ref={frame}
      className={cn("absolute inset-0 overflow-hidden", className)}
      style={{ clipPath: "inset(0% 0% 0% 0%)" }}
    >
      <div ref={inner} className="absolute inset-x-0 -inset-y-[9%]">
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          className={cn("object-cover", imageClassName)}
        />
      </div>
    </div>
  );
}
