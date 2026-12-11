"use client";

import { useEffect } from "react";

let locks = 0;

/*
  Stops the page behind a menu, drawer or lightbox from scrolling.
  The lock is placed on <html> because that is the element the smooth
  scrolling library (Lenis) watches. A counter lets overlays nest safely.
*/
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;

    locks += 1;
    document.documentElement.style.overflow = "hidden";

    return () => {
      locks -= 1;
      if (locks === 0) document.documentElement.style.overflow = "";
    };
  }, [active]);
}
