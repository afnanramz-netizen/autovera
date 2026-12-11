/*
  What the Virtual Showroom's page and its 3D picture say to each other.

  Types only, so the page can use them without downloading the 3D engine.
*/

import type { QualityLevel } from "@/stores/showroom";
import type { ShowroomCar } from "./cars";
import type { ShowroomLayout } from "./layout";
import type { Walker } from "./walk";

/** What the page may ask of the 3D picture once it is ready. */
export type ShowroomApi = {
  /** Asks for a new picture. Call it whenever the visitor gives input. */
  wake: () => void;
  /** Brings the room's lights to a level (0 to 1) over a number of seconds. */
  setLights: (level: number, seconds: number) => void;
  /** Starts the timing of pictures afresh, after the quality changed. */
  resetTiming: () => void;
};

export type ShowroomStageProps = {
  cars: ShowroomCar[];
  layout: ShowroomLayout;
  /** The visitor's body. The page feeds it input; the picture follows it. */
  walker: Walker;
  quality: QualityLevel;
  reducedMotion: boolean;
  /** The car whose details are open, as its place in `cars`. */
  selected: number | null;
  /** The car the visitor points at or faces. */
  highlighted: number | null;
  /** A car's download moved on. `fraction` runs from 0 to 1. */
  onProgress: (index: number, fraction: number) => void;
  /** A car finished loading (`ok`) or could not be loaded. */
  onCarSettled: (index: number, ok: boolean) => void;
  /** Every car is settled and the room is ready to be shown. */
  onReady: (api: ShowroomApi) => void;
  /** The 3D graphics themselves failed. */
  onError: (error: Error) => void;
  /** The visitor clicked or tapped a car. */
  onPick: (index: number) => void;
  /** The mouse moved onto a car, or off it (null). */
  onHover: (index: number | null) => void;
  /** The car the visitor is facing changed. */
  onFocus: (index: number | null) => void;
  /** Movement has been measurably jerky for a while. */
  onSlow: () => void;
};
