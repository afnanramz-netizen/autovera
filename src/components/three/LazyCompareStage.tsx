"use client";

/*
  The door the comparison page uses to show a car in 3D.

  three.js and its helpers are large (several hundred kilobytes). Importing
  the stage through `next/dynamic` puts all of that into its own bundle, which
  the browser downloads only when this component appears on screen. The model
  file itself (.glb) is also only fetched then. `ssr: false` skips the stage
  when the page's HTML is prepared, because 3D drawing needs a real browser.
*/

import dynamic from "next/dynamic";

export const LazyCompareStage = dynamic(
  () => import("./CompareStage").then((module) => module.CompareStage),
  { ssr: false },
);
