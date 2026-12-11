/*
  The Virtual Showroom's director: what happens between one picture and the
  next.

  Once per picture it:
  1. asks the walker where the visitor's eye is, and puts the camera there;
  2. brings the room's lights up or down when asked (the opening);
  3. eases the platform rings towards their colours;
  4. turns the chosen car's turntable slowly, and brings the others to rest;
  5. notices which car the visitor is facing;
  6. keeps an eye on how long pictures take, to suggest a lower quality.

  The showroom only draws when something changed. The director is what
  decides that: while anything is moving it asks for the next picture, and
  when everything is still it stops asking, so a visitor standing in front
  of a car costs no battery.

  Plain TypeScript, no React: ShowroomStage.tsx creates one and calls
  `frame` from the drawing loop.
*/

import type { RootState } from "@react-three/fiber";
import type { Object3D, PerspectiveCamera } from "three";
import type { ShowroomLayout } from "@/lib/showroom/layout";
import type { Walker } from "@/lib/showroom/walk";
import type { BayState, ShowroomRoom } from "./showroom-room";

/** The lens, as the width of the view in degrees on a wide screen. */
const WIDE_FOV = 58;
/** A tall phone screen keeps at least this much view from side to side. */
const MIN_HORIZONTAL_FOV = 64;
const MAX_FOV = 88;

/** Turntable speed in radians per second: one turn in about 50 seconds. */
const TURNTABLE_SPEED = 0.125;
/** How fast a turntable returns to rest when its car is no longer chosen. */
const TURNTABLE_RETURN = 0.9;

/** With the lights off the cars keep this much of their reflected light. */
const DARK_REFLECTIONS = 0.08;

/** Pictures slower than this on average, in seconds, count as not smooth. */
const SLOW_FRAME = 1 / 27;
/** How many moving pictures are timed before judging. */
const FRAME_SAMPLE = 80;

type DirectorOptions = {
  /** Reads the live camera, scene and renderer from the 3D canvas. */
  getState: () => RootState;
  layout: ShowroomLayout;
  walker: Walker;
  room: ShowroomRoom;
  onFocus: (bayIndex: number | null) => void;
  /** Called when movement has been measurably jerky for a while. */
  onSlow: () => void;
};

export type ShowroomDirector = ReturnType<typeof createDirector>;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export function createDirector({
  getState,
  layout,
  walker,
  room,
  onFocus,
  onSlow,
}: DirectorOptions) {
  /** One turntable per platform: the part of the scene that holds its car. */
  const turntables: (Object3D | null)[] = layout.bays.map(() => null);
  const spin = layout.bays.map(() => 0);

  let selected: number | null = null;
  let reducedMotion = false;
  let lastFocus: number | null | undefined;

  let lights = 0;
  let ramp: {
    from: number;
    to: number;
    elapsed: number;
    seconds: number;
  } | null = null;

  let wasActive = false;
  let sampleTotal = 0;
  let sampleCount = 0;

  function applyLights() {
    room.setLevel(lights);
    getState().scene.environmentIntensity =
      DARK_REFLECTIONS + (1 - DARK_REFLECTIONS) * lights;
  }

  function placeCamera() {
    const camera = getState().camera;
    const { pose } = walker;
    camera.position.set(pose.x, pose.y, pose.z);
    // Turn first, then tilt: the way a head moves.
    camera.rotation.set(pose.pitch, pose.yaw, 0, "YXZ");
  }

  function placeTurntable(index: number) {
    const turntable = turntables[index];
    if (turntable)
      turntable.rotation.y = layout.bays[index].heading + spin[index];
  }

  return {
    setTurntable(index: number, object: Object3D | null) {
      turntables[index] = object;
      placeTurntable(index);
    },

    setSelected(index: number | null) {
      selected = index;
    },

    setBayStates(states: BayState[]) {
      states.forEach((state, index) => room.setBayState(index, state));
    },

    setReducedMotion(value: boolean) {
      reducedMotion = value;
    },

    /** Brings the lights to a level (0 to 1) over a number of seconds. */
    setLights(level: number, seconds: number) {
      if (seconds <= 0) {
        ramp = null;
        lights = level;
        applyLights();
      } else {
        ramp = { from: lights, to: level, elapsed: 0, seconds };
      }
    },

    /** Fits the lens to the shape of the screen. */
    resize() {
      const { camera, size } = getState();
      const lens = camera as PerspectiveCamera;
      const aspect = size.width / Math.max(1, size.height);
      const needed =
        (2 *
          Math.atan(
            Math.tan((MIN_HORIZONTAL_FOV * Math.PI) / 360) /
              Math.max(aspect, 0.01),
          ) *
          180) /
        Math.PI;
      lens.fov = Math.min(MAX_FOV, Math.max(WIDE_FOV, needed));
      lens.updateProjectionMatrix();
    },

    /** Starts the timing of pictures afresh, after the quality changed. */
    resetTiming() {
      sampleTotal = 0;
      sampleCount = 0;
    },

    /** Call once per picture. `delta` is the seconds since the last one. */
    frame(delta: number) {
      let active = walker.update(delta);
      placeCamera();

      const step = Math.min(Math.max(delta, 0), 0.1);

      if (ramp) {
        ramp.elapsed += step;
        const t = Math.min(1, ramp.elapsed / ramp.seconds);
        lights = ramp.from + (ramp.to - ramp.from) * easeOut(t);
        if (t >= 1) ramp = null;
        applyLights();
        active = true;
      }

      if (room.update(step)) active = true;

      for (let index = 0; index < spin.length; index++) {
        if (index === selected && !reducedMotion) {
          spin[index] = (spin[index] + TURNTABLE_SPEED * step) % (Math.PI * 2);
          placeTurntable(index);
          active = true;
        } else if (spin[index] !== 0) {
          // Carry on round to the starting position, the short way.
          const left =
            spin[index] > Math.PI ? Math.PI * 2 - spin[index] : -spin[index];
          const move = Math.sign(left) * TURNTABLE_RETURN * step;
          spin[index] =
            Math.abs(move) >= Math.abs(left)
              ? 0
              : (spin[index] + move + Math.PI * 2) % (Math.PI * 2);
          placeTurntable(index);
          active = true;
        }
      }

      const focus = walker.focus();
      if (focus !== lastFocus) {
        lastFocus = focus;
        onFocus(focus);
      }

      // Time the pictures while the visitor is really moving. A long gap is
      // a pause (the window was hidden, say), not a slow picture.
      if (
        active &&
        wasActive &&
        delta > 0 &&
        delta < 0.25 &&
        !document.hidden
      ) {
        sampleTotal += delta;
        sampleCount += 1;
        if (sampleCount >= FRAME_SAMPLE) {
          const average = sampleTotal / sampleCount;
          sampleTotal = 0;
          sampleCount = 0;
          if (average > SLOW_FRAME) onSlow();
        }
      }
      wasActive = active;

      if (active) getState().invalidate();
    },

    /**
     * Gets everything ready to be shown: lets the reflections and the soft
     * shadows draw once, and has the graphics card prepare every material,
     * so the first steps into the room are smooth.
     */
    async prepare() {
      const pause = () =>
        new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 300);
          requestAnimationFrame(() => {
            window.clearTimeout(timer);
            resolve();
          });
        });
      placeCamera();
      applyLights();
      for (let picture = 0; picture < 3; picture++) {
        getState().invalidate();
        await pause();
      }
      const { gl, scene, camera } = getState();
      try {
        await gl.compileAsync(scene, camera);
      } catch {
        // An older graphics driver prepares materials as it draws instead.
      }
      getState().invalidate();
      await pause();
    },

    /* ---------- For tests while developing ---------- */

    /**
     * Moves time on by hand and draws one picture. The browser slows a
     * hidden page to about one picture a second, so tests step time
     * themselves instead of waiting.
     */
    step(seconds: number, tick = 1 / 60) {
      for (let passed = 0; passed < seconds; passed += tick) {
        walker.update(tick);
      }
      placeCamera();
      const { gl, scene, camera } = getState();
      gl.render(scene, camera);
    },

    /** Milliseconds one picture takes, measured honestly. */
    drawTime(frames = 20) {
      const { gl, scene, camera } = getState();
      const context = gl.getContext();
      const pixel = new Uint8Array(4);
      const draw = () => {
        gl.render(scene, camera);
        // Reading a pixel back makes the browser wait until the graphics
        // card has really finished.
        context.readPixels(
          0,
          0,
          1,
          1,
          context.RGBA,
          context.UNSIGNED_BYTE,
          pixel,
        );
      };
      for (let warmUp = 0; warmUp < 4; warmUp++) draw();
      const began = performance.now();
      for (let frame = 0; frame < frames; frame++) draw();
      return (performance.now() - began) / frames;
    },

    /** What the last picture cost: how many draws and triangles. */
    stats() {
      const { gl } = getState();
      gl.info.autoReset = false;
      gl.info.reset();
      const { scene, camera } = getState();
      gl.render(scene, camera);
      const report = {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
      };
      gl.info.autoReset = true;
      return report;
    },
  };
}
