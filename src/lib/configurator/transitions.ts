/*
  The Configurator studio's motion, in one place.

  Every animated thing in the studio takes its timing from here, so the
  camera, the masks, the panels and the text move as one system instead of
  each inventing its own speed.

  The second half is the "curtain": the small controller that takes the
  visitor in and out of the cabin. Stepping through a car door cannot be
  flown (the camera would pass through the bodywork), so it is done as a
  camera iris: the picture closes to a point, the camera changes place
  behind it, and the picture opens again.

  This file must not import three.js or React.
*/

/** Durations in seconds. */
export const TIMING = {
  /** Hover, press and focus feedback. */
  small: 0.28,
  /** The sliding marker of the step navigation. */
  navigation: 0.52,
  /** Option cards and panels arriving. */
  card: 0.45,
  /** The gap between one card arriving and the next. */
  stagger: 0.055,
  /** The iris closing before a step into or out of the cabin. */
  irisClose: 0.5,
  /** The iris opening again. The camera eases into place meanwhile. */
  irisOpen: 0.95,
  /** The light Summary screen spreading over the dark studio, and back. */
  wash: 1.05,
} as const;

/** Easing curves, as the four numbers of a cubic bezier. */
export const EASE = {
  outCubic: [0.33, 1, 0.68, 1],
  inOutCubic: [0.65, 0, 0.35, 1],
  inOutQuart: [0.76, 0, 0.24, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** How wide the iris is, in hundredths of the screen's longer side. */
export const IRIS = { open: 82, closed: -10, edge: 9 } as const;

type Step = (
  value: number,
  seconds: number,
  ease: "in" | "out",
) => Promise<void>;

/**
 * The curtain: closes the iris, lets the caller change the picture behind
 * it, and opens it again.
 *
 * It never runs twice at once. If more requests arrive while it is busy,
 * only the newest is kept: it is carried out behind the same closed iris,
 * or straight after the iris has opened. So hurried clicks can neither
 * leave the picture dark nor leave the camera half-way.
 *
 * @param animate Moves the iris to a width, and resolves when it is there.
 * @param onBusy  Told when the curtain starts and when it has finished.
 */
export function createCurtain<Change>(
  animate: Step,
  onBusy: (busy: boolean) => void,
) {
  let running = false;
  let stopped = false;
  let waiting: { change: Change; behind: (change: Change) => void } | null =
    null;

  async function run() {
    running = true;
    onBusy(true);
    while (waiting && !stopped) {
      await animate(IRIS.closed, TIMING.irisClose, "in");
      if (stopped) break;
      // Whatever was asked for last is what happens.
      const { change, behind } = waiting;
      waiting = null;
      behind(change);
      await animate(IRIS.open, TIMING.irisOpen, "out");
    }
    running = false;
    if (!stopped) onBusy(false);
  }

  return {
    /** Carries out `behind(change)` behind the closed iris. */
    cross(change: Change, behind: (change: Change) => void) {
      waiting = { change, behind };
      if (!running) void run();
    },
    get busy() {
      return running;
    },
    /** True while a change is still waiting for the iris to close. */
    get pending() {
      return waiting !== null;
    },
    /** For when the page is left: nothing more happens. */
    stop() {
      stopped = true;
      waiting = null;
    },
  };
}
