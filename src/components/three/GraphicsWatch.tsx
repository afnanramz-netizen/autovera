"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/**
 * A browser can take the graphics card away from a page, for example when
 * the device runs low on memory. The picture would freeze; this reports it
 * instead, so the page can offer to load the view again.
 *
 * Place it inside a 3D canvas.
 */
export function GraphicsWatch({ onLost }: { onLost: (error: Error) => void }) {
  const canvas = useThree((state) => state.gl.domElement);

  useEffect(() => {
    const report = (event: Event) => {
      event.preventDefault();
      onLost(new Error("The browser stopped the 3D graphics."));
    };
    canvas.addEventListener("webglcontextlost", report);
    return () => canvas.removeEventListener("webglcontextlost", report);
  }, [canvas, onLost]);

  return null;
}
