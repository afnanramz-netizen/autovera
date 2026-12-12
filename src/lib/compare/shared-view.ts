/*
  The camera the compared cars share, so that turning one turns them all.

  Plain functions and a very small store; no React and no three.js, so the
  page can use it straight away and the tests can run it without a browser.
  Angles are in degrees, with the same meaning as in src/lib/explorer/views.ts:
  azimuth 0 is straight in front of the nose, 90 is beside the left side;
  elevation is the camera's height angle above the ground.
*/

import { EXTERIOR_VIEWS, HOME_VIEW } from "@/lib/explorer/views";
import type { ExteriorViewId } from "@/lib/explorer/views";

export type SharedViewState = {
  azimuth: number;
  elevation: number;
  /** 1 is the framing that fits the biggest car. Larger is closer. */
  zoom: number;
};

export const ELEVATION_RANGE = { min: 2, max: 88.5 } as const;
export const ZOOM_RANGE = { min: 0.6, max: 2.2 } as const;
/** How fast the cars turn by themselves, in degrees per second. */
export const TURN_SPEED = 14;

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** An angle brought into -180 to 180. */
export const wrapAngle = (degrees: number) => {
  const wrapped = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
};

/** The pose of one of the Explorer's named views. */
export function poseOf(id: ExteriorViewId): SharedViewState {
  const view = EXTERIOR_VIEWS.find((item) => item.id === id);
  if (!view) throw new Error(`No such view: ${id}`);
  return { azimuth: view.azimuth, elevation: view.elevation, zoom: 1 };
}

export const HOME_POSE = poseOf(HOME_VIEW);

export type SharedView = {
  get: () => SharedViewState;
  set: (change: Partial<SharedViewState>) => void;
  /** Turn by this many degrees round the cars. */
  turn: (degrees: number) => void;
  /** Tilt the camera up (positive) or down. */
  tilt: (degrees: number) => void;
  /** Move closer (above 1) or further (below 1) by this factor. */
  zoomBy: (factor: number) => void;
  /** Calls back after every change. Returns a function that stops it. */
  subscribe: (listener: () => void) => () => void;
};

export function createSharedView(
  start: SharedViewState = HOME_POSE,
): SharedView {
  let state = { ...start };
  const listeners = new Set<() => void>();

  const set: SharedView["set"] = (change) => {
    const next: SharedViewState = {
      azimuth: wrapAngle(change.azimuth ?? state.azimuth),
      elevation: clamp(
        change.elevation ?? state.elevation,
        ELEVATION_RANGE.min,
        ELEVATION_RANGE.max,
      ),
      zoom: clamp(change.zoom ?? state.zoom, ZOOM_RANGE.min, ZOOM_RANGE.max),
    };
    if (
      next.azimuth === state.azimuth &&
      next.elevation === state.elevation &&
      next.zoom === state.zoom
    ) {
      return;
    }
    state = next;
    listeners.forEach((listener) => listener());
  };

  return {
    get: () => state,
    set,
    turn: (degrees) => set({ azimuth: state.azimuth + degrees }),
    tilt: (degrees) => set({ elevation: state.elevation + degrees }),
    zoomBy: (factor) => set({ zoom: state.zoom * factor }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type Size = { length: number; width: number; height: number };

/**
 * How far from the middle of the cars the camera stands so that the biggest
 * of them fits the picture from every side, on this shape of picture.
 *
 * Every car is drawn from this same distance, which is what makes their sizes
 * comparable: a longer car really does fill more of the picture.
 */
export function frameDistance(
  sizes: readonly Size[],
  fieldOfView: number,
  aspect: number,
) {
  if (sizes.length === 0) return 0;
  const halfHeight = Math.tan((fieldOfView * Math.PI) / 360);
  const halfWidth = halfHeight * Math.max(aspect, 0.2);
  // Seen from an angle a car is at most as wide as its floor plan's diagonal.
  const across = Math.max(...sizes.map((s) => Math.hypot(s.length, s.width)));
  const tall = Math.max(...sizes.map((s) => s.height));
  const horizontal = across / 2 / halfWidth;
  const vertical = (tall + 0.6) / 2 / halfHeight;
  // A little air round the car, so that the near wheel arch does not clip.
  return Math.max(horizontal, vertical) * 1.08;
}

/** "4.62 × 2.25 × 1.24 m", for the caption under a car. */
export function sizeText(size: Size) {
  return `${size.length.toFixed(2)} × ${size.width.toFixed(2)} × ${size.height.toFixed(2)} m`;
}
