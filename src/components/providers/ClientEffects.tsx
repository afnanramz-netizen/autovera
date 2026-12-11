"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useCompare } from "@/stores/compare";
import { useConfigurator } from "@/stores/configurator";
import { useWishlist } from "@/stores/wishlist";

/*
  Browser-only setup that runs once for the whole site:
  1. Lenis smooth scrolling, kept in step with GSAP's ScrollTrigger.
  2. Loading the saved wishlist, comparison and Configurator choices from
     localStorage.
*/
export function ClientEffects() {
  useEffect(() => {
    useWishlist.persist.rehydrate();
    useCompare.persist.rehydrate();
    useConfigurator.persist.rehydrate();

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({ autoToggle: true, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  return null;
}
