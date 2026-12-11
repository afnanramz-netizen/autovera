"use client";

import { useSyncExternalStore } from "react";

let supported: boolean | null = null;

/** Asks the browser, once, whether it can draw 3D graphics (WebGL 2). */
function detect() {
  if (supported === null) {
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      supported = context !== null;
      // Hand the test canvas's graphics memory straight back.
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      supported = false;
    }
  }
  return supported;
}

const subscribe = () => () => {};

/**
 * Whether this browser can show 3D graphics: true or false, or null while
 * the page is still being prepared on the server. Checking first means a
 * device that cannot show 3D never downloads the 3D engine at all.
 */
export function useWebglSupport() {
  return useSyncExternalStore<boolean | null>(subscribe, detect, () => null);
}
