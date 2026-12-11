"use client";

/*
  The door every page should use to show a 3D model.

  three.js and its helpers are large (several hundred kilobytes). Importing
  the stage through `next/dynamic` puts all of that into its own bundle, which
  the browser downloads only when this component appears on screen. Pages
  without a 3D view never pay for it, and neither does the server: `ssr: false`
  means the stage is skipped when the page's HTML is prepared, because 3D
  drawing needs a real browser.

  The model file itself (.glb) is also only fetched when the stage appears.
*/

import dynamic from "next/dynamic";

export type { StageApi } from "./ModelStage";

export const LazyModelStage = dynamic(
  () => import("./ModelStage").then((module) => module.ModelStage),
  {
    ssr: false,
    loading: () => (
      <div
        className="text-muted flex h-full w-full items-center justify-center text-xs tracking-[0.18em] uppercase"
        role="status"
      >
        Preparing 3D view…
      </div>
    ),
  },
);
