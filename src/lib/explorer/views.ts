/*
  The camera views of the 3D Explorer, and the small "remote control" the
  page uses to drive the 3D stage.

  This file must not import three.js. The page's buttons need these names
  straight away, while three.js itself is only downloaded when the 3D stage
  appears.
*/

import type { InteriorView } from "@/types";

export type ExteriorViewId =
  | "front-three-quarter"
  | "front"
  | "left"
  | "right"
  | "rear-three-quarter"
  | "rear"
  | "top";

export type ExteriorView = {
  id: ExteriorViewId;
  label: string;
  /**
   * Where the camera stands around the car, in degrees: 0 is straight in
   * front of the nose, 90 is beside the car's left side, 180 is behind it.
   */
  azimuth: number;
  /** How high the camera is, in degrees above the ground. 90 is overhead. */
  elevation: number;
};

/*
  No distances here on purpose. The stage works out how far back the camera
  must stand for each car and each screen shape, so the whole car is always
  in the picture, on a wide monitor and on a phone held upright alike.
*/
export const EXTERIOR_VIEWS: ExteriorView[] = [
  { id: "front-three-quarter", label: "Front ¾", azimuth: 38, elevation: 11 },
  { id: "front", label: "Front", azimuth: 0, elevation: 6 },
  { id: "left", label: "Left", azimuth: 90, elevation: 5 },
  { id: "right", label: "Right", azimuth: -90, elevation: 5 },
  { id: "rear-three-quarter", label: "Rear ¾", azimuth: -142, elevation: 13 },
  { id: "rear", label: "Rear", azimuth: 180, elevation: 6 },
  { id: "top", label: "Top", azimuth: 90, elevation: 88.5 },
];

/** The view the Explorer opens with, and returns to on "Reset view". */
export const HOME_VIEW: ExteriorViewId = "front-three-quarter";

/** Any view the Explorer can show. */
export type ExplorerView =
  | { kind: "exterior"; id: ExteriorViewId }
  /** A close look at the front wheel. Every model has wheels. */
  | { kind: "detail"; id: "wheel" }
  /** From inside the cabin. Only for models that list interior views. */
  | { kind: "interior"; id: string };

export function sameView(a: ExplorerView | null, b: ExplorerView | null) {
  return a?.kind === b?.kind && a?.id === b?.id;
}

/** Where the camera is right now. Used by tests and for debugging. */
export type CameraReport = {
  view: ExplorerView | null;
  kind: ExplorerView["kind"];
  moving: boolean;
  /** Degrees around the car, same meaning as in ExteriorView. */
  azimuth: number;
  elevation: number;
  /** Metres between the camera and the point it looks at. */
  distance: number;
  /** Outside the car: 1 means the car exactly fills the picture. */
  zoom: number;
  fieldOfView: number;
  position: number[];
  target: number[];
  /** Smallest gap, in metres, between the camera and the car's outer box. */
  clearance: number;
  /**
   * Where the car's outer box lands in the picture. Each value runs from -1
   * (left or bottom edge) to 1 (right or top edge); the whole car is in view
   * when all four are inside that range.
   */
  carInPicture: { left: number; right: number; bottom: number; top: number };
  /**
   * The lines the car is framed between, on the same scale, so that it
   * clears the page's title (top) and buttons (bottom).
   */
  safeBand: { top: number; bottom: number };
  /**
   * How far the picture is slid sideways and down, in pixels, to centre the
   * car beside a side panel. Zero where there are no side panels.
   */
  shift: number[];
};

/**
 * How one material of the model should look. Every value is optional: what
 * is left out stays as it is in the model file.
 */
export type SurfaceLook = {
  /** Colour, as "#rrggbb". */
  color?: string;
  /** 0 is paint or plastic, 1 is bare metal. */
  metalness?: number;
  /** 0 is a mirror, 1 is completely dull. */
  roughness?: number;
  /** A clear, glossy layer on top, like lacquer. 0 is none, 1 is full. */
  clearcoat?: number;
  clearcoatRoughness?: number;
  /** A soft glow at the edges, as fabric has. Used for the suede effect. */
  sheen?: number;
  sheenRoughness?: number;
};

/**
 * Looks by material name, for example { paint: { color: "#0f1e45" } }.
 * A material that is not listed looks as it does in the model file.
 */
export type ModelAppearance = Record<string, SurfaceLook>;

export type ShowOptions = {
  /** Jump there instead of gliding. */
  instant?: boolean;
  /** The visitor cannot interrupt the glide by pressing on the car. */
  locked?: boolean;
  /**
   * For stepping in or out of the cabin: cut to a spot just short of the
   * view and ease the last part of the way, instead of a plain cut.
   */
  arrive?: boolean;
};

export type ExplorerApi = {
  /** Move the camera to a view. Glides there unless `instant` is set. */
  show: (view: ExplorerView, options?: ShowOptions) => void;
  zoom: (direction: "in" | "out") => void;
  /** Turn the camera around the car (or the head, inside the cabin). */
  rotate: (degrees: number) => void;
  camera: () => CameraReport;
  /**
   * A still of what is on screen right now: one fresh picture of the 3D
   * view, cut to the space the page leaves free (not the strips its buttons
   * and panels cover), with a see-through background. Null if the graphics
   * card gave nothing. The caller adds the backdrop and the credit.
   */
  capture: () => HTMLCanvasElement | null;
};

export type ExplorerStageProps = {
  /** Public address of the model, e.g. "/models/cars/x/x.glb". */
  path: string;
  /** Size of the model file, so the download can be shown as a percentage. */
  fileBytes: number;
  interiorViews: InteriorView[];
  /**
   * How many pixels of the 3D picture the page covers with its title (top)
   * and its buttons (bottom), and in the Configurator with panels at the
   * sides. The car is framed in the space that is left.
   */
  covered: { top: number; bottom: number; left?: number; right?: number };
  /**
   * Set by the Configurator's studio only. It switches on the studio's
   * lighting, its shorter opening and its sweeps and wheel spin. `materials`
   * names every material the car's options can change.
   */
  studio?: { materials: string[] };
  /**
   * Colours and finishes chosen in the Configurator. Left out by the
   * Explorer, which always shows the model as it is in its file.
   */
  appearance?: ModelAppearance;
  /** True when the visitor asked their device for less animation. */
  reducedMotion: boolean;
  /** Called while the model downloads, with a value from 0 to 1. */
  onProgress: (fraction: number) => void;
  /** Called once the model is on screen. */
  onReady: (api: ExplorerApi) => void;
  onError: (error: Error) => void;
  /** Called when the view changes. Null means the visitor moved freely. */
  onViewChange: (view: ExplorerView | null) => void;
  /** Called when the visitor first touches the 3D view. */
  onInteract: () => void;
};
