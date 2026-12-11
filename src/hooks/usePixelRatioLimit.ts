"use client";

import { useEffect, useState } from "react";
import { MOBILE_BREAKPOINT, PIXEL_RATIO_LIMIT } from "@/lib/three/config";

/**
 * How sharply a 3D view may be drawn on this screen. Phones get a lower
 * limit: their screens are so dense that drawing every pixel would cost
 * battery and speed for no visible gain.
 */
export function usePixelRatioLimit() {
  const [limit, setLimit] = useState<number>(PIXEL_RATIO_LIMIT.desktop);

  useEffect(() => {
    const query = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const update = () =>
      setLimit(
        query.matches ? PIXEL_RATIO_LIMIT.mobile : PIXEL_RATIO_LIMIT.desktop,
      );
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return limit;
}
