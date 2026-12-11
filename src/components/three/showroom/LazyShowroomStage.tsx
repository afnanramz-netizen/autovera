"use client";

/*
  The door the Virtual Showroom's page uses to show its 3D picture.

  three.js and its helpers are large. Importing the stage through
  `next/dynamic` keeps all of that in its own bundle, which the browser
  downloads only when a visitor presses "Enter the showroom". The showroom's
  front page, and every other page, never pays for it.
*/

import dynamic from "next/dynamic";

export const LazyShowroomStage = dynamic(
  () => import("./ShowroomStage").then((module) => module.ShowroomStage),
  { ssr: false },
);

/** Starts fetching the 3D engine early, when a visitor is about to enter. */
export function preloadShowroomStage() {
  void import("./ShowroomStage");
}
