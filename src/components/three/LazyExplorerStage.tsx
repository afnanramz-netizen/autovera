"use client";

/*
  The door the Explorer page uses to show its 3D picture.

  three.js and its helpers are large (several hundred kilobytes). Importing
  the stage through `next/dynamic` puts all of that into its own bundle, which
  the browser downloads only when this component appears on screen. Pages
  without a 3D view never pay for it, and neither does the server: `ssr: false`
  means the stage is skipped when the page's HTML is prepared, because 3D
  drawing needs a real browser.

  The model file itself (.glb) is also only fetched when the stage appears.
  Nothing is shown here while the bundle downloads: the Explorer page draws
  its own loading indicator over this spot.
*/

import dynamic from "next/dynamic";

export const LazyExplorerStage = dynamic(
  () => import("./ExplorerStage").then((module) => module.ExplorerStage),
  { ssr: false },
);
