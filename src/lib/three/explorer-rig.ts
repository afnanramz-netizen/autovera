/*
  The 3D Explorer's camera rig: everything that decides where the camera is.

  It does five jobs:
  1. Works out each view from the size of the car and the shape of the
     screen, so the whole car is always in the picture.
  2. Glides between views instead of jumping.
  3. Keeps the camera outside the bodywork, however far the visitor zooms in.
  4. Zooms smoothly, and hands the mouse wheel back to the page when there is
     nothing left to zoom, so the page never feels stuck.
  5. Inside the cabin, turns dragging into "looking around" and zooming into
     a change of lens, because there is no room to move the camera.

  Dragging to rotate is done by the orbit controls of the drei library; this
  rig sets their limits and does everything else. It is plain TypeScript, no
  React: ExplorerStage.tsx creates one rig per model and calls into it.
*/

import type { RootState } from "@react-three/fiber";
import { Box3, MathUtils, Spherical, Vector3 } from "three";
import type { Mesh, Object3D, PerspectiveCamera } from "three";
import {
  EXTERIOR_VIEWS,
  HOME_VIEW,
  sameView,
  type CameraReport,
  type ExplorerApi,
  type ExplorerView,
} from "@/lib/explorer/views";
import type { InteriorView } from "@/types";
import {
  directionFrom,
  distanceOutside,
  easeInOut,
  easeOut,
  exitDistance,
  fitDistance,
  type FramePadding,
  normalizeAngle,
  shortestTurn,
} from "./camera-math";

/** The parts of the orbit controls this file uses. */
type Orbit = {
  target: Vector3;
  enabled: boolean;
  enableDamping: boolean;
  enableRotate: boolean;
  rotateSpeed: number;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  minAzimuthAngle: number;
  maxAzimuthAngle: number;
  update: () => void;
};

/** A camera placement: a point to look at, and where the camera is around it. */
type Pose = {
  target: Vector3;
  /** Metres from the target. */
  radius: number;
  /** Angle down from straight overhead, in radians. */
  phi: number;
  /** Angle around the car, in radians. 0 is in front of the nose. */
  theta: number;
  /** Lens angle in degrees. A larger number is a wider lens. */
  fov: number;
};

type Move = {
  from: Pose;
  to: Pose;
  elapsed: number;
  duration: number;
  /** The view being moved to. Missing for a small turn with the keyboard. */
  view?: ExplorerView;
  /** A small turn: starts at once and can be extended by the next key press. */
  nudge: boolean;
  /**
   * True for a move around the car from one outside view to another. The
   * camera then backs away as the car turns side-on, so the whole car stays
   * in the picture all the way.
   */
  fitted: boolean;
  fromZoom: number;
  toZoom: number;
  /** True when the camera must be kept out of the bodywork on the way. */
  clear: boolean;
  /** True for a move the visitor cannot interrupt by pressing on the car. */
  locked: boolean;
};

/** Lens used outside the car. Fairly long, which flatters a car's shape. */
export const EXTERIOR_FOV = 35;
/** Wide lens used inside the cabin, like looking around with your own eyes. */
const INTERIOR_FOV = 66;
const INTERIOR_FOV_LIMITS = [36, 80] as const;

/** The camera never comes closer than this to the car's outer box, in metres. */
const BODY_CLEARANCE = 0.55;
/**
 * Inside the cabin the camera circles a point this far in front of the eye.
 * It is so small that circling it is the same as turning your head.
 */
const EYE_RADIUS = 0.05;
/** How far the head can turn to each side inside the cabin, in radians. */
const HEAD_TURN = 1.9;
/** Air left at the sides of the car: 1.14 means 14% extra room. */
const SIDE_PADDING = 1.14;
/**
 * Gap kept between the car and the page's title and buttons, as a share of
 * half the picture's height.
 */
const SAFE_MARGIN = 0.06;
/** How far out the visitor may zoom: 1 is "the car exactly fills the view". */
const MAX_ZOOM_OUT = 1.45;
/** The close-up may move this much nearer or further than where it starts. */
const DETAIL_ZOOM = [0.6, 1.7] as const;
/** The camera looks at a point this far up the car, as a share of its height. */
const TARGET_HEIGHT = 0.46;
/** Longest time step, in seconds, so a pause never becomes a jump. */
const MAX_STEP = 1 / 30;
/**
 * Wheel movements closer together than this (milliseconds) are one gesture.
 * A gesture keeps doing what it started doing: zooming, or scrolling the page.
 */
const WHEEL_GESTURE_GAP = 220;

type RigOptions = {
  /** Reads the live camera, controls and screen size from the 3D canvas. */
  getState: () => RootState;
  model: Object3D;
  interiorViews: InteriorView[];
  onViewChange: (view: ExplorerView | null) => void;
  onInteract: () => void;
  /**
   * True in the Configurator's studio. The opening glide is shorter there,
   * and a close-up is centred in the part of the picture the page leaves
   * free, instead of in the whole picture.
   */
  studio?: boolean;
};

/** How long the opening glide takes, in seconds. */
const OPENING_SECONDS = 2.2;
const STUDIO_OPENING_SECONDS = 1.4;

export type ExplorerRig = ReturnType<typeof createExplorerRig>;

export function createExplorerRig({
  getState,
  model,
  interiorViews,
  onViewChange,
  onInteract,
  studio = false,
}: RigOptions) {
  // Measure the car once. Every view is worked out from this box.
  model.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model);
  const orbitTarget = new Vector3(
    (box.min.x + box.max.x) / 2,
    box.min.y + (box.max.y - box.min.y) * TARGET_HEIGHT,
    (box.min.z + box.max.z) / 2,
  );
  const wheel = findFrontWheel(model);

  let reducedMotion = false;
  let started = false;
  let kind: ExplorerView["kind"] = "exterior";
  let view: ExplorerView | null = null;
  let move: Move | null = null;
  let lastAspect = 0;
  /**
   * How much of the picture the page covers with its title (top) and its
   * buttons (bottom), in pixels. The car is framed in what is left.
   */
  let coveredTop = 0;
  let coveredBottom = 0;
  /** The same for panels at the sides. Only the Configurator has those. */
  let coveredLeft = 0;
  let coveredRight = 0;
  /**
   * How far the whole picture is slid, in pixels, so that its middle lands
   * in the middle of the free space beside a side panel. It eases to its
   * new place when the panels change.
   */
  let shiftX = 0;
  let shiftY = 0;
  let reframe = false;
  const padding: FramePadding = { x: SIDE_PADDING, top: 1.6, bottom: 1.6 };

  /*
    Outside the car, "zoom" is the camera's distance compared with the
    distance at which the car exactly fills the picture from that side:
    1 is framed, 0.5 is twice as close. Keeping a ratio instead of a distance
    means the car stays framed as the visitor turns it, even on a narrow
    phone screen where the side view needs far more room than the front.
  */
  let zoom = 1;
  let zoomGoal = 1;
  /** The distance the close-up starts at; its zoom is measured against it. */
  let detailDistance = 1;
  /** Inside the cabin, zooming changes the lens instead. */
  let fovGoal = EXTERIOR_FOV;
  let interiorHeading = 0;
  /** True from the moment the visitor drags, until the next glide. */
  let grabbed = false;
  let lastTheta = 0;
  let lastPhi = 0;

  // Scratch objects, reused on every frame.
  const offset = new Vector3();
  const direction = new Vector3();
  const corner = new Vector3();
  const spherical = new Spherical();
  const moving: Pose = {
    target: new Vector3(),
    radius: 1,
    phi: 1,
    theta: 0,
    fov: EXTERIOR_FOV,
  };

  const camera = () => getState().camera as PerspectiveCamera;
  const orbit = () => getState().controls as unknown as Orbit | null;
  const redraw = () => getState().invalidate();
  const aspect = () => {
    const { width, height } = getState().size;
    return Math.max(width / Math.max(height, 1), 0.2);
  };
  /** The part of the picture the page leaves free, in pixels. */
  const freeArea = () => {
    const { width, height } = getState().size;
    return {
      width: Math.max(width - coveredLeft - coveredRight, width * 0.3, 1),
      height: Math.max(height - coveredTop - coveredBottom, height * 0.3, 1),
    };
  };
  /** The shape of the free space: its width compared with the full height. */
  const freeAspect = () =>
    Math.max(freeArea().width / Math.max(getState().size.height, 1), 0.2);

  /** Where the middle of the picture should be slid to, in pixels. */
  function shiftGoal() {
    // Inside the cabin the picture fills the screen, panels or not.
    if (kind === "interior") return { x: 0, y: 0 };
    return {
      x: (coveredLeft - coveredRight) / 2,
      // The studio also slides it up or down, to the middle of what the
      // header and the option strip leave free.
      y: studio ? (coveredTop - coveredBottom) / 2 : 0,
    };
  }

  /** Slides the picture without changing what the camera looks at. */
  function applyShift() {
    const eye = camera();
    const { width, height } = getState().size;
    if (Math.abs(shiftX) < 0.5 && Math.abs(shiftY) < 0.5) {
      if (eye.view?.enabled) eye.clearViewOffset();
      return;
    }
    eye.setViewOffset(width, height, -shiftX, -shiftY, width, height);
  }

  /**
   * The picture runs from -1 at the bottom edge to 1 at the top edge. These
   * are the lines the car has to stay between to clear the title and buttons.
   */
  function safeBand() {
    const height = Math.max(getState().size.height, 1);
    if (studio) {
      // The studio slides the picture to the middle of the free space, so
      // the car has the same room above and below that middle.
      const half = Math.max(0.3, freeArea().height / height - SAFE_MARGIN);
      return { top: half, bottom: -half };
    }
    const edge = (covered: number) =>
      Math.max(0.3, 1 - (2 * covered) / height - SAFE_MARGIN);
    return { top: edge(coveredTop), bottom: -edge(coveredBottom) };
  }

  /** The distance at which the whole car fills the picture from a direction. */
  const fit = (from: Vector3) => {
    const band = safeBand();
    padding.top = 1 / band.top;
    padding.bottom = -1 / band.bottom;
    // A side panel leaves less width: the car has to fit in what is left.
    padding.x =
      (SIDE_PADDING * Math.max(getState().size.width, 1)) / freeArea().width;
    return fitDistance(box, orbitTarget, from, EXTERIOR_FOV, aspect(), padding);
  };

  const changeView = (next: ExplorerView | null) => {
    view = next;
    onViewChange(next);
  };

  /* ---------- Working out a view ---------- */

  function poseFor(next: ExplorerView): Pose {
    if (next.kind === "interior") {
      const spot =
        interiorViews.find((item) => item.id === next.id) ?? interiorViews[0];
      const eye = new Vector3(...spot.position);
      direction
        .set(...spot.lookAt)
        .sub(eye)
        .normalize();
      spherical.setFromVector3(
        offset.copy(direction).multiplyScalar(-EYE_RADIUS),
      );
      return {
        target: eye.addScaledVector(direction, EYE_RADIUS),
        radius: EYE_RADIUS,
        phi: spherical.phi,
        theta: spherical.theta,
        fov: INTERIOR_FOV,
      };
    }

    if (next.kind === "detail" && wheel) {
      // Far enough back to see the whole wheel with some bodywork around it.
      const halfHeight = Math.tan(MathUtils.degToRad(EXTERIOR_FOV) / 2);
      // In the studio the wheel is sized for the free space, not the screen.
      const tall = studio
        ? freeArea().height / Math.max(getState().size.height, 1)
        : 1;
      return {
        target: wheel.centre.clone(),
        radius: Math.max(
          (wheel.diameter * 0.95) / (halfHeight * tall),
          (wheel.diameter * 0.8) / (halfHeight * freeAspect()),
        ),
        phi: MathUtils.degToRad(90 - 8),
        theta: MathUtils.degToRad(58),
        fov: EXTERIOR_FOV,
      };
    }

    const definition =
      EXTERIOR_VIEWS.find((item) => item.id === next.id) ?? EXTERIOR_VIEWS[0];
    // Seen from above, the car lies along the longer side of the screen.
    const azimuth =
      definition.id === "top"
        ? freeAspect() >= 1
          ? 90
          : 180
        : definition.azimuth;
    directionFrom(azimuth, definition.elevation, direction);
    return {
      target: orbitTarget.clone(),
      radius: fit(direction),
      phi: MathUtils.degToRad(90 - definition.elevation),
      theta: MathUtils.degToRad(azimuth),
      fov: EXTERIOR_FOV,
    };
  }

  function currentPose(): Pose {
    const controls = orbit();
    const target = controls ? controls.target : orbitTarget;
    spherical.setFromVector3(offset.copy(camera().position).sub(target));
    return {
      target: target.clone(),
      radius: spherical.radius,
      phi: spherical.phi,
      theta: spherical.theta,
      fov: camera().fov,
    };
  }

  function place(pose: Pose) {
    const eye = camera();
    offset.setFromSphericalCoords(pose.radius, pose.phi, pose.theta);
    eye.position.copy(pose.target).add(offset);
    eye.fov = pose.fov;
    eye.updateProjectionMatrix();
    eye.lookAt(pose.target);
    orbit()?.target.copy(pose.target);
  }

  /* ---------- Limits: what the visitor may do in each kind of view ---------- */

  function limit(next: ExplorerView, pose: Pose) {
    const controls = orbit();
    if (!controls) return;
    kind = next.kind;
    const heading = normalizeAngle(pose.theta);

    if (kind === "exterior") {
      controls.rotateSpeed = 0.55;
      // From almost overhead down to just above the floor, never under it.
      controls.minPolarAngle = 0.02;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minAzimuthAngle = -Infinity;
      controls.maxAzimuthAngle = Infinity;
      controls.minDistance = 0;
      controls.maxDistance = Infinity;
    } else if (kind === "detail") {
      controls.rotateSpeed = 0.45;
      // A close-up may only swing a little, so it stays a close-up.
      controls.minPolarAngle = Math.max(0.5, pose.phi - 0.45);
      controls.maxPolarAngle = Math.min(Math.PI / 2 - 0.03, pose.phi + 0.12);
      controls.minAzimuthAngle = heading - 0.85;
      controls.maxAzimuthAngle = heading + 0.85;
      controls.minDistance = 0;
      controls.maxDistance = Infinity;
      detailDistance = pose.radius;
    } else {
      // In the cabin: look around, but do not move.
      // Negative, so the view follows the finger like turning your head.
      controls.rotateSpeed = -0.32;
      controls.minPolarAngle = 0.65;
      controls.maxPolarAngle = 2.05;
      controls.minAzimuthAngle = heading - HEAD_TURN;
      controls.maxAzimuthAngle = heading + HEAD_TURN;
      controls.minDistance = EYE_RADIUS;
      controls.maxDistance = EYE_RADIUS;
      interiorHeading = heading;
    }
  }

  /**
   * Outside the car: the nearest and furthest the camera may be from the
   * point it looks at, when it stands in this direction from it.
   */
  function range(target: Vector3, from: Vector3) {
    const reference = kind === "detail" ? detailDistance : fit(from);
    const far = reference * (kind === "detail" ? DETAIL_ZOOM[1] : MAX_ZOOM_OUT);
    // Never inside the bodywork: this is what stops the camera clipping.
    let near = exitDistance(box, target, from, BODY_CLEARANCE);
    if (kind === "detail") near = Math.max(near, reference * DETAIL_ZOOM[0]);
    return { reference, near: Math.min(near, far), far };
  }

  /**
   * Outside the car: puts the camera at the distance the current zoom asks
   * for, in whichever direction it now stands. Called after every change.
   */
  function frameCamera() {
    const controls = orbit();
    if (!controls || kind === "interior") return;
    const eye = camera();
    offset.copy(eye.position).sub(controls.target);
    const radius = offset.length();
    if (radius === 0) return;
    direction.copy(offset).divideScalar(radius);
    const { reference, near, far } = range(controls.target, direction);
    const wanted = MathUtils.clamp(zoom * reference, near, far);
    if (Math.abs(wanted - radius) > 1e-5) {
      eye.position.copy(controls.target).addScaledVector(direction, wanted);
      redraw();
    }
  }

  /** The zoom values that are possible from where the camera stands now. */
  function zoomLimits() {
    const controls = orbit();
    if (!controls) return { min: 1, max: 1 };
    direction.copy(camera().position).sub(controls.target).normalize();
    const { reference, near, far } = range(controls.target, direction);
    return { min: near / reference, max: far / reference };
  }

  /* ---------- Zooming ---------- */

  /** `factor` below 1 zooms in. `immediate` follows a pinch without easing. */
  function zoomBy(factor: number, immediate = false) {
    if (kind === "interior") {
      fovGoal = MathUtils.clamp(fovGoal * factor, ...INTERIOR_FOV_LIMITS);
      if (immediate) {
        camera().fov = fovGoal;
        camera().updateProjectionMatrix();
      }
    } else {
      const { min, max } = zoomLimits();
      zoomGoal = MathUtils.clamp(
        MathUtils.clamp(zoomGoal, min, max) * factor,
        min,
        max,
      );
      if (immediate) {
        zoom = zoomGoal;
        frameCamera();
      }
    }
    redraw();
  }

  /** True when zooming further in this direction would do nothing. */
  function atZoomLimit(inward: boolean) {
    if (kind === "interior") {
      return inward
        ? fovGoal <= INTERIOR_FOV_LIMITS[0] + 0.05
        : fovGoal >= INTERIOR_FOV_LIMITS[1] - 0.05;
    }
    const { min, max } = zoomLimits();
    return inward ? zoomGoal <= min + 0.002 : zoomGoal >= max - 0.002;
  }

  /* ---------- Moving ---------- */

  /** Hands the camera back to the visitor at `pose`. */
  function settle(pose: Pose, next?: ExplorerView) {
    if (next) limit(next, pose);
    if (kind === "interior") {
      fovGoal = pose.fov;
    } else {
      direction.setFromSphericalCoords(1, pose.phi, pose.theta);
      zoom = zoomGoal = pose.radius / range(pose.target, direction).reference;
    }
    lastTheta = pose.theta;
    lastPhi = pose.phi;
    const controls = orbit();
    if (controls) {
      controls.enabled = true;
      controls.update();
    }
    frameCamera();
    redraw();
  }

  function go(
    to: Pose,
    options: {
      view?: ExplorerView;
      duration: number;
      instant?: boolean;
      nudge?: boolean;
      locked?: boolean;
    },
  ) {
    const controls = orbit();
    // From here on the camera moves by itself, not under the visitor's hand.
    // (Said first: stopping the spin below reports one last camera change,
    // which must not be mistaken for the visitor turning the car.)
    grabbed = false;
    if (controls && !move) {
      // Drop any spin left over from the visitor's last drag, so it cannot
      // carry on after the move.
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = true;
    }

    if (options.instant || reducedMotion || options.duration <= 0) {
      move = null;
      place(to);
      settle(to, options.view);
      return;
    }

    const from = currentPose();
    const endsOutside = !options.view || options.view.kind === "exterior";
    const fitted = kind === "exterior" && endsOutside;
    let fromZoom = 1;
    let toZoom = 1;
    if (fitted) {
      direction.setFromSphericalCoords(1, from.phi, from.theta);
      fromZoom = from.radius / fit(direction);
      // A view button frames the car exactly; a small turn keeps the zoom.
      toZoom = options.view ? 1 : fromZoom;
    }
    move = {
      from,
      // Turn the short way round.
      to: { ...to, theta: from.theta + shortestTurn(from.theta, to.theta) },
      elapsed: 0,
      duration: options.duration,
      view: options.view,
      nudge: options.nudge ?? false,
      fitted,
      fromZoom,
      toZoom,
      clear:
        !fitted && kind !== "interior" && options.view?.kind !== "interior",
      locked: options.locked ?? false,
    };
    if (controls) controls.enabled = false;
    redraw();
  }

  /**
   * The visitor pressed on the car while the camera was gliding around it.
   * They take over at once. Glides to a close-up, or inside the cabin, are
   * short and are left to finish instead, because stopping one half-way
   * would leave the camera pointing nowhere useful.
   */
  function interrupt() {
    if (!move || move.locked || !(move.fitted || move.nudge)) return;
    const stopped = move;
    move = null;
    if (stopped.view && view) changeView(null);
    settle(currentPose());
  }

  /** Called before every picture is drawn. `delta` is seconds since the last. */
  function frame(delta: number) {
    const step = Math.min(delta, MAX_STEP);
    const eye = camera();

    // The picture slides to its new place when a side panel comes or goes.
    const slide = shiftGoal();
    if (shiftX !== slide.x || shiftY !== slide.y) {
      if (reducedMotion) {
        shiftX = slide.x;
        shiftY = slide.y;
      } else {
        shiftX = MathUtils.damp(shiftX, slide.x, 5, step);
        shiftY = MathUtils.damp(shiftY, slide.y, 5, step);
        if (Math.abs(shiftX - slide.x) < 0.5) shiftX = slide.x;
        if (Math.abs(shiftY - slide.y) < 0.5) shiftY = slide.y;
      }
      applyShift();
      redraw();
    }

    if (move) {
      move.elapsed += step;
      const progress = Math.min(1, move.elapsed / move.duration);
      const amount = move.nudge ? easeOut(progress) : easeInOut(progress);
      const { from, to } = move;
      moving.target.lerpVectors(from.target, to.target, amount);
      moving.phi = MathUtils.lerp(from.phi, to.phi, amount);
      moving.theta = MathUtils.lerp(from.theta, to.theta, amount);
      moving.fov = MathUtils.lerp(from.fov, to.fov, amount);
      moving.radius = MathUtils.lerp(from.radius, to.radius, amount);
      if (move.fitted || move.clear) {
        direction.setFromSphericalCoords(1, moving.phi, moving.theta);
        if (move.fitted) {
          moving.radius =
            fit(direction) * MathUtils.lerp(move.fromZoom, move.toZoom, amount);
        }
        // Swinging round a corner of the car must not cut through it.
        moving.radius = Math.max(
          moving.radius,
          exitDistance(box, moving.target, direction, BODY_CLEARANCE),
        );
      }
      place(moving);

      if (progress >= 1) {
        const done = move;
        move = null;
        settle(done.fitted ? currentPose() : done.to, done.view);
      } else {
        redraw();
      }
      return;
    }

    if (kind === "interior") {
      // The lens eases to its new angle.
      if (Math.abs(eye.fov - fovGoal) > 0.02) {
        eye.fov = MathUtils.damp(eye.fov, fovGoal, 9, step);
        eye.updateProjectionMatrix();
        redraw();
      }
      return;
    }

    // Zooming eases in and out instead of stepping.
    if (zoom !== zoomGoal) {
      zoom = MathUtils.damp(zoom, zoomGoal, 9, step);
      if (Math.abs(zoom - zoomGoal) < 0.0005) zoom = zoomGoal;
      frameCamera();
      redraw();
    }
  }

  /* ---------- What the page can ask for ---------- */

  const api: ExplorerApi = {
    show(next, options) {
      if (!started) return;
      // Never show a view the model has no parts for.
      if (
        next.kind === "interior" &&
        !interiorViews.some((item) => item.id === next.id)
      ) {
        return;
      }
      if (next.kind === "detail" && !wheel) return;

      const pose = poseFor(next);
      // Going in or out of the cabin is a cut, not a flight through the door.
      const crossing = (next.kind === "interior") !== (kind === "interior");
      changeView(next);

      if (crossing && options?.arrive && !reducedMotion && !options.instant) {
        /*
          The studio's way in and out: cut to a spot just short of the view,
          then ease the last part of the way. Stepping in, the lens opens
          and the head turns to face the cabin. Stepping out, the camera
          starts close to the car and draws back.
        */
        const start: Pose = { ...pose, target: pose.target.clone() };
        if (next.kind === "interior") {
          start.fov = pose.fov - 18;
          start.theta = pose.theta + 0.26;
        } else {
          start.theta = pose.theta + 0.3;
          start.radius = pose.radius * 0.8;
        }
        move = null;
        place(start);
        settle(start, next);
        go(pose, {
          view: next,
          duration: next.kind === "interior" ? 1.2 : 1.3,
          locked: true,
        });
        return;
      }

      go(pose, {
        view: next,
        duration: next.kind === "interior" ? 1 : 1.3,
        instant: options?.instant || crossing,
        locked: options?.locked,
      });
    },

    zoom(towards) {
      if (!started || move) return;
      zoomBy(towards === "in" ? 0.76 : 1.3);
    },

    rotate(degrees) {
      if (!started || kind === "detail" || (move && !move.nudge)) return;
      // Holding a key down keeps adding to the turn already under way.
      const pose = move ? { ...move.to } : currentPose();
      if (kind === "interior") {
        // Stay inside the range the cabin view allows.
        const turned = shortestTurn(
          interiorHeading,
          pose.theta - MathUtils.degToRad(degrees),
        );
        pose.theta =
          interiorHeading + MathUtils.clamp(turned, -HEAD_TURN, HEAD_TURN);
      } else {
        pose.theta += MathUtils.degToRad(degrees);
        if (view) changeView(null);
      }
      go(pose, { duration: 0.45, nudge: true });
    },

    capture() {
      const { gl, scene, size } = getState();
      const source = gl.domElement;
      if (source.width === 0 || source.height === 0) return null;

      // Draw one fresh picture and copy it in the same moment: the browser
      // may clear the canvas as soon as this function has returned.
      gl.render(scene, camera());

      // From the page's pixels to the canvas's own (they differ on dense screens).
      const ratio = source.width / Math.max(size.width, 1);
      // Inside the cabin the picture fills the screen, panels or not.
      const free = kind === "interior" ? null : freeArea();
      const left = free ? Math.max(coveredLeft, 0) * ratio : 0;
      const top = free ? Math.max(coveredTop, 0) * ratio : 0;
      const width = Math.min(
        free ? free.width * ratio : source.width,
        source.width - left,
      );
      const height = Math.min(
        free ? free.height * ratio : source.height,
        source.height - top,
      );
      if (width < 2 || height < 2) return null;

      const still = document.createElement("canvas");
      still.width = Math.round(width);
      still.height = Math.round(height);
      const context = still.getContext("2d");
      if (!context) return null;
      context.drawImage(
        source,
        left,
        top,
        width,
        height,
        0,
        0,
        still.width,
        still.height,
      );
      return still;
    },

    camera(): CameraReport {
      const pose = currentPose();
      const eye = camera();
      eye.updateMatrixWorld();
      const picture = { left: 1, right: -1, bottom: 1, top: -1 };
      for (let index = 0; index < 8; index++) {
        corner
          .set(
            index & 1 ? box.max.x : box.min.x,
            index & 2 ? box.max.y : box.min.y,
            index & 4 ? box.max.z : box.min.z,
          )
          .project(eye);
        picture.left = Math.min(picture.left, corner.x);
        picture.right = Math.max(picture.right, corner.x);
        picture.bottom = Math.min(picture.bottom, corner.y);
        picture.top = Math.max(picture.top, corner.y);
      }
      return {
        view,
        kind,
        moving: move !== null,
        azimuth: MathUtils.radToDeg(normalizeAngle(pose.theta)),
        elevation: 90 - MathUtils.radToDeg(pose.phi),
        distance: pose.radius,
        zoom,
        fieldOfView: eye.fov,
        position: eye.position.toArray(),
        target: pose.target.toArray(),
        clearance: distanceOutside(box, eye.position),
        carInPicture: picture,
        safeBand: safeBand(),
        shift: [shiftX, shiftY],
      };
    },
  };

  /* ---------- Wiring to the canvas ---------- */

  /** Listens to the visitor's mouse wheel and fingers on the 3D picture. */
  function listen(element: HTMLElement) {
    const fingers = new Map<number, { x: number; y: number }>();
    let spread = 0;
    let wheelAt = -Infinity;
    let wheelDoes: "zoom" | "page" = "zoom";

    const onPointerDown = (event: PointerEvent) => {
      onInteract();
      // Let the visitor take over at once if the camera is still gliding.
      interrupt();
      if (event.pointerType === "touch") {
        fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        spread = 0;
        // Two fingers pinch to zoom. Turning waits until both are lifted,
        // or the car would lurch round as the second finger lands.
        const controls = orbit();
        if (controls && fingers.size > 1) controls.enableRotate = false;
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!fingers.has(event.pointerId)) return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size !== 2 || move) return;
      // Two fingers: pinching zooms, and follows the fingers directly.
      const [first, second] = [...fingers.values()];
      const now = Math.hypot(first.x - second.x, first.y - second.y);
      if (spread > 0 && now > 0) zoomBy(spread / now, true);
      spread = now;
    };
    const onPointerUp = (event: PointerEvent) => {
      fingers.delete(event.pointerId);
      spread = 0;
      const controls = orbit();
      if (controls && fingers.size === 0) controls.enableRotate = true;
    };

    /*
      The mouse wheel zooms the car. But this page also scrolls, so a wheel
      movement must never get stuck: when the car cannot zoom any further,
      the next movement scrolls the page instead. And a scroll that started
      elsewhere on the page keeps scrolling when the car slides under the
      mouse, instead of suddenly zooming it.
    */
    const onWheel = (event: WheelEvent) => {
      const now = performance.now();
      const inward = event.deltaY < 0;
      // Holding Ctrl (or pinching on a trackpad) always means "zoom".
      if (event.ctrlKey) {
        wheelDoes = "zoom";
      } else if (now - wheelAt > WHEEL_GESTURE_GAP) {
        // A new gesture. It zooms only while the 3D picture is (nearly)
        // all on screen; once the visitor has scrolled on, the wheel
        // belongs to the page until they scroll back.
        const frame = element.getBoundingClientRect();
        const showing =
          Math.min(frame.bottom, window.innerHeight) - Math.max(frame.top, 0);
        const inView = showing >= frame.height * 0.85;
        wheelDoes =
          !started || !inView || atZoomLimit(inward) ? "page" : "zoom";
      }
      wheelAt = now;

      if (wheelDoes === "page") {
        // Let the page's smooth scrolling have this one.
        element.removeAttribute("data-lenis-prevent-wheel");
        return;
      }
      element.setAttribute("data-lenis-prevent-wheel", "");
      event.preventDefault();
      onInteract();
      if (move) return;
      // Some browsers report lines instead of pixels.
      const pixels = event.deltaY * (event.deltaMode === 1 ? 32 : 1);
      zoomBy(Math.exp(pixels * (event.ctrlKey ? 0.008 : 0.0012)));
    };
    const onWheelElsewhere = (event: WheelEvent) => {
      if (event.target instanceof Node && element.contains(event.target)) {
        return;
      }
      wheelAt = performance.now();
      wheelDoes = "page";
    };

    /*
      "capture" makes these run before the orbit controls see the event, so a
      press that interrupts a glide can also start a drag. The orbit controls
      take hold of the finger once a drag starts, so the rest of the gesture
      is followed on the window.
    */
    element.addEventListener("pointerdown", onPointerDown, { capture: true });
    element.addEventListener("wheel", onWheel, {
      capture: true,
      passive: false,
    });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("wheel", onWheelElsewhere, {
      capture: true,
      passive: true,
    });
    return () => {
      element.removeEventListener("pointerdown", onPointerDown, {
        capture: true,
      });
      element.removeEventListener("wheel", onWheel, { capture: true });
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("wheel", onWheelElsewhere, { capture: true });
      element.removeAttribute("data-lenis-prevent-wheel");
      const controls = orbit();
      if (controls) controls.enableRotate = true;
    };
  }

  /**
   * Puts the camera in its opening position and, once the first picture is
   * on screen, tells the page the Explorer is ready. Returns the clean-up.
   */
  function begin(element: HTMLElement, onReady: (api: ExplorerApi) => void) {
    const homeView: ExplorerView = { kind: "exterior", id: HOME_VIEW };
    const home = poseFor(homeView);
    lastAspect = aspect();
    reframe = false;
    move = null;
    view = homeView;
    limit(homeView, home);
    // The picture starts where its side panels want it: no slide at first.
    ({ x: shiftX, y: shiftY } = shiftGoal());
    applyShift();

    if (reducedMotion) {
      place(home);
    } else {
      // Start a little to one side and further back, then glide in.
      const theta = home.theta + 0.6;
      direction.setFromSphericalCoords(1, home.phi, theta);
      place({ ...home, theta, radius: fit(direction) * 1.2 });
    }
    settle(currentPose());
    started = true;

    const stopListening = listen(element);
    // Two frames: the first draws the car, the second confirms it is shown.
    let waiting = requestAnimationFrame(() => {
      waiting = requestAnimationFrame(() => {
        onViewChange(homeView);
        onReady(api);
        go(home, {
          view: homeView,
          duration: studio ? STUDIO_OPENING_SECONDS : OPENING_SECONDS,
        });
      });
    });

    return () => {
      cancelAnimationFrame(waiting);
      stopListening();
      started = false;
      move = null;
    };
  }

  /**
   * The 3D picture changed shape (phone turned, window resized, full screen)
   * or the page's title and buttons now cover a different part of it.
   */
  function resize() {
    if (!started) return;
    // The slide is measured in pixels of the picture's own size.
    applyShift();
    const shape = aspect();
    if (Math.abs(shape - lastAspect) < 0.001 && !reframe) return;
    lastAspect = shape;
    reframe = false;
    if (kind === "interior") return;
    if (view) {
      const pose = poseFor(view);
      if (move?.view && sameView(move.view, view)) {
        // Already gliding to this view: aim for its new framing, and keep
        // the pace of the glide.
        move.to = {
          ...pose,
          theta: move.from.theta + shortestTurn(move.from.theta, pose.theta),
        };
        redraw();
      } else {
        // Re-frame the chosen view so the whole car still fits.
        go(pose, { view, duration: 0.5 });
      }
    } else if (!move) {
      frameCamera();
      redraw();
    }
  }

  return {
    api,
    begin,
    frame,
    resize,
    setReducedMotion: (value: boolean) => {
      reducedMotion = value;
    },
    /**
     * How many pixels of the picture the page covers: top and bottom, and in
     * the Configurator also left and right.
     */
    setCovered: (top: number, bottom: number, left = 0, right = 0) => {
      if (
        top === coveredTop &&
        bottom === coveredBottom &&
        left === coveredLeft &&
        right === coveredRight
      ) {
        return;
      }
      coveredTop = top;
      coveredBottom = bottom;
      coveredLeft = left;
      coveredRight = right;
      reframe = true;
      resize();
      redraw();
    },
    /** From the orbit controls: the visitor started dragging. */
    handleStart: () => {
      grabbed = true;
    },
    /** From the orbit controls: the camera moved. */
    handleChange: () => {
      if (move || kind === "interior") return;
      const pose = currentPose();
      const turned =
        Math.abs(pose.theta - lastTheta) > 1e-4 ||
        Math.abs(pose.phi - lastPhi) > 1e-4;
      lastTheta = pose.theta;
      lastPhi = pose.phi;
      // Once the visitor turns the car it is no longer "the front view".
      if (turned && grabbed && view?.kind === "exterior") changeView(null);
      frameCamera();
    },
  };
}

/**
 * Finds the front wheel on the car's left side. In every model the four
 * tyres are one part named "tyre", so its outline gives the wheel positions.
 */
function findFrontWheel(model: Object3D) {
  const tyres = new Box3();
  model.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material)
      ? mesh.material[0]
      : mesh.material;
    if (material?.name === "tyre") tyres.expandByObject(mesh);
  });
  if (tyres.isEmpty()) return null;

  const diameter = tyres.max.y - tyres.min.y;
  return {
    diameter,
    centre: new Vector3(
      tyres.max.x - 0.1,
      tyres.min.y + diameter / 2,
      tyres.max.z - diameter / 2,
    ),
  };
}
