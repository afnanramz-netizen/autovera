/*
  Walking around the Virtual Showroom.

  This is the visitor's body: where they stand, which way they look, how
  fast they move, and what stops them. It turns "the W key is held" or "the
  thumb stick is pushed forward" into a smooth walk, keeps the visitor out
  of walls, platforms and columns, and can also glide the eye to a chosen
  spot (the opening camera move, and the step up to a car).

  It is plain numbers with no three.js and no React. The page creates one
  walker and feeds it input; the 3D scene asks it once per picture where the
  eye is. Because it does not touch the screen, it can be stepped by hand in
  a test, which is how the collisions are checked.
*/

import {
  CAR_LOOK_HEIGHT,
  EYE_HEIGHT,
  VISITOR_RADIUS,
  type Pose,
  type ShowroomLayout,
} from "./layout";

/** Metres per second. A calm indoor walk, and a brisker one with Shift. */
const WALK_SPEED = 2.7;
const RUN_SPEED = 4.8;
/** How quickly the walk reaches its speed, and stops. Higher is snappier. */
const MOVE_RESPONSE = 9;
/** Turning with the arrow keys, in radians per second. */
const TURN_SPEED = 1.75;
const TURN_RESPONSE = 10;
/** How far the visitor can look up and down, in radians. */
const PITCH_LIMIT = 1.05;
/** Radians of turn per pixel of mouse or finger movement, at sensitivity 1. */
const LOOK_PER_PIXEL = 0.0034;
/** How quickly a look catches up with the hand. Lower is floatier. */
const LOOK_RESPONSE = 26;
/** Longest time step, in seconds, so a pause never becomes a jump. */
const MAX_STEP = 1 / 20;

/** A car is "in front of the visitor" within this distance and angle. */
const FOCUS_RANGE = 8.2;
const FOCUS_ANGLE = 0.62;

export type Glide = {
  /** Seconds the move takes. 0 jumps there. */
  seconds: number;
  /** A glide the visitor cannot interrupt by walking, like the opening. */
  locked?: boolean;
  onDone?: () => void;
};

export type Walker = ReturnType<typeof createWalker>;

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** The shortest way round from one angle to another. */
function turnBetween(from: number, to: number) {
  let turn = (to - from) % (Math.PI * 2);
  if (turn > Math.PI) turn -= Math.PI * 2;
  if (turn < -Math.PI) turn += Math.PI * 2;
  return turn;
}

export function createWalker(layout: ShowroomLayout) {
  const pose: Pose = { ...layout.arrival };

  /** What the keyboard asks for: -1, 0 or 1 on each. */
  const keys = { forward: 0, strafe: 0, turn: 0, run: false };
  /** What the on-screen stick asks for: -1 to 1 on each. */
  const stick = { x: 0, y: 0 };

  let velocityX = 0;
  let velocityZ = 0;
  let turnVelocity = 0;
  /** Looking the hand has asked for that the eye has not done yet. */
  let pendingYaw = 0;
  let pendingPitch = 0;
  let sensitivity = 1;
  let reducedMotion = false;

  let glide:
    (Glide & { from: Pose; to: Pose; turn: number; elapsed: number }) | null =
    null;

  /** Pushes a point out of everything solid. Returns true if it was moved. */
  function resolve(point: { x: number; z: number }) {
    let moved = false;
    // Twice, so being pushed out of one thing into another is sorted too.
    for (let pass = 0; pass < 2; pass++) {
      for (const collider of layout.colliders) {
        if (collider.kind === "circle") {
          const reach = collider.r + VISITOR_RADIUS;
          const dx = point.x - collider.x;
          const dz = point.z - collider.z;
          const distance = Math.hypot(dx, dz);
          if (distance >= reach) continue;
          if (distance < 1e-6) {
            point.z = collider.z + reach;
          } else {
            point.x = collider.x + (dx / distance) * reach;
            point.z = collider.z + (dz / distance) * reach;
          }
          moved = true;
        } else {
          const nearX = Math.max(
            collider.minX,
            Math.min(point.x, collider.maxX),
          );
          const nearZ = Math.max(
            collider.minZ,
            Math.min(point.z, collider.maxZ),
          );
          const dx = point.x - nearX;
          const dz = point.z - nearZ;
          const distance = Math.hypot(dx, dz);
          if (distance >= VISITOR_RADIUS) continue;
          if (distance < 1e-6) {
            // Inside the box: leave by the nearest side.
            const gaps = [
              { axis: "x" as const, to: collider.minX - VISITOR_RADIUS },
              { axis: "x" as const, to: collider.maxX + VISITOR_RADIUS },
              { axis: "z" as const, to: collider.minZ - VISITOR_RADIUS },
              { axis: "z" as const, to: collider.maxZ + VISITOR_RADIUS },
            ].sort(
              (a, b) =>
                Math.abs(point[a.axis] - a.to) - Math.abs(point[b.axis] - b.to),
            );
            point[gaps[0].axis] = gaps[0].to;
          } else {
            point.x = nearX + (dx / distance) * VISITOR_RADIUS;
            point.z = nearZ + (dz / distance) * VISITOR_RADIUS;
          }
          moved = true;
        }
      }
      const { walkable } = layout;
      const x = Math.max(walkable.minX, Math.min(point.x, walkable.maxX));
      const z = Math.max(walkable.minZ, Math.min(point.z, walkable.maxZ));
      if (x !== point.x || z !== point.z) moved = true;
      point.x = x;
      point.z = z;
    }
    return moved;
  }

  function wantsToMove() {
    return (
      keys.forward !== 0 ||
      keys.strafe !== 0 ||
      Math.abs(stick.x) > 0.02 ||
      Math.abs(stick.y) > 0.02
    );
  }

  function finishGlide() {
    if (!glide) return;
    const done = glide.onDone;
    Object.assign(pose, glide.to);
    glide = null;
    velocityX = 0;
    velocityZ = 0;
    turnVelocity = 0;
    pendingYaw = 0;
    pendingPitch = 0;
    done?.();
  }

  return {
    /** Where the eye is now. The same object every time: read it, do not keep it. */
    pose,

    setKeys(next: Partial<typeof keys>) {
      Object.assign(keys, next);
    },

    /** The on-screen stick: x is right, y is forward, each from -1 to 1. */
    setStick(x: number, y: number) {
      stick.x = x;
      stick.y = y;
    },

    /** Lets go of everything, for when the window loses the keyboard. */
    releaseInput() {
      keys.forward = 0;
      keys.strafe = 0;
      keys.turn = 0;
      keys.run = false;
      stick.x = 0;
      stick.y = 0;
    },

    /** The mouse or a finger moved this many pixels while looking around. */
    look(pixelsX: number, pixelsY: number) {
      if (glide?.locked) return;
      pendingYaw -= pixelsX * LOOK_PER_PIXEL * sensitivity;
      pendingPitch -= pixelsY * LOOK_PER_PIXEL * sensitivity;
    },

    setSensitivity(value: number) {
      sensitivity = value;
    },

    setReducedMotion(value: boolean) {
      reducedMotion = value;
    },

    /** Puts the eye somewhere at once. */
    teleport(to: Pose) {
      glide = null;
      Object.assign(pose, to);
      velocityX = 0;
      velocityZ = 0;
      turnVelocity = 0;
      pendingYaw = 0;
      pendingPitch = 0;
    },

    /** Carries the eye smoothly to a new place and direction. */
    glideTo(to: Pose, options: Glide) {
      const seconds = reducedMotion ? 0 : options.seconds;
      glide = {
        ...options,
        seconds,
        from: { ...pose },
        to: { ...to },
        turn: turnBetween(pose.yaw, to.yaw),
        elapsed: 0,
      };
      if (seconds <= 0) finishGlide();
    },

    /** Ends a glide where it is going, at once. */
    skipGlide() {
      finishGlide();
    },

    get gliding() {
      return glide !== null;
    },
    get lockedGlide() {
      return glide?.locked === true;
    },

    /**
     * Moves time on by `delta` seconds. Returns true while anything is still
     * moving, which tells the 3D scene to draw another picture.
     */
    update(delta: number) {
      const step = Math.min(Math.max(delta, 0), MAX_STEP);

      if (glide) {
        // A glide the visitor may interrupt ends the moment they walk.
        if (!glide.locked && wantsToMove()) {
          glide = null;
        } else {
          glide.elapsed += step;
          const t = Math.min(1, glide.elapsed / glide.seconds);
          const eased = easeInOut(t);
          const { from, to } = glide;
          pose.x = from.x + (to.x - from.x) * eased;
          pose.y = from.y + (to.y - from.y) * eased;
          pose.z = from.z + (to.z - from.z) * eased;
          pose.yaw = from.yaw + glide.turn * eased;
          pose.pitch = from.pitch + (to.pitch - from.pitch) * eased;
          if (t >= 1) finishGlide();
          return true;
        }
      }

      // Looking: the eye closes most of the gap to the hand each moment.
      const lookShare = 1 - Math.exp(-LOOK_RESPONSE * step);
      const yawStep = pendingYaw * lookShare;
      const pitchStep = pendingPitch * lookShare;
      pendingYaw -= yawStep;
      pendingPitch -= pitchStep;
      turnVelocity +=
        (keys.turn * TURN_SPEED - turnVelocity) *
        (1 - Math.exp(-TURN_RESPONSE * step));
      pose.yaw += yawStep - turnVelocity * step;
      pose.pitch = Math.max(
        -PITCH_LIMIT,
        Math.min(PITCH_LIMIT, pose.pitch + pitchStep),
      );

      // Walking: forward is where the eye looks, flat along the floor.
      let forward = keys.forward + stick.y;
      let strafe = keys.strafe + stick.x;
      const push = Math.hypot(forward, strafe);
      if (push > 1) {
        forward /= push;
        strafe /= push;
      }
      const speed = keys.run ? RUN_SPEED : WALK_SPEED;
      const sin = Math.sin(pose.yaw);
      const cos = Math.cos(pose.yaw);
      const targetX = (-sin * forward + cos * strafe) * speed;
      const targetZ = (-cos * forward - sin * strafe) * speed;
      const moveShare = 1 - Math.exp(-MOVE_RESPONSE * step);
      velocityX += (targetX - velocityX) * moveShare;
      velocityZ += (targetZ - velocityZ) * moveShare;

      const before = { x: pose.x, z: pose.z };
      const next = {
        x: pose.x + velocityX * step,
        z: pose.z + velocityZ * step,
      };
      if (resolve(next) && step > 0) {
        // Stopped by something: keep only the movement that really happened,
        // so the visitor slides along a wall instead of pressing into it.
        velocityX = (next.x - before.x) / step;
        velocityZ = (next.z - before.z) / step;
      }
      pose.x = next.x;
      pose.z = next.z;
      pose.y += (EYE_HEIGHT - pose.y) * moveShare;

      return (
        Math.hypot(velocityX, velocityZ) > 0.004 ||
        Math.abs(turnVelocity) > 0.002 ||
        Math.abs(pendingYaw) > 0.0004 ||
        Math.abs(pendingPitch) > 0.0004 ||
        Math.abs(pose.y - EYE_HEIGHT) > 0.002 ||
        wantsToMove() ||
        keys.turn !== 0
      );
    },

    /**
     * The car the visitor is facing and near enough to choose, or null.
     * Of several, the one most squarely in front wins.
     */
    focus(): number | null {
      let best: number | null = null;
      let bestScore = Infinity;
      const sin = Math.sin(pose.yaw);
      const cos = Math.cos(pose.yaw);
      const pitchCos = Math.cos(pose.pitch);
      // The direction the eye looks, including up and down.
      const lookX = -sin * pitchCos;
      const lookY = Math.sin(pose.pitch);
      const lookZ = -cos * pitchCos;
      for (const bay of layout.bays) {
        const dx = bay.x - pose.x;
        const dy = CAR_LOOK_HEIGHT - pose.y;
        const dz = bay.z - pose.z;
        const flat = Math.hypot(dx, dz);
        if (flat > FOCUS_RANGE) continue;
        const distance = Math.hypot(flat, dy);
        const facing = (dx * lookX + dy * lookY + dz * lookZ) / distance;
        const angle = Math.acos(Math.max(-1, Math.min(1, facing)));
        if (angle > FOCUS_ANGLE) continue;
        const score = angle + flat * 0.02;
        if (score < bestScore) {
          bestScore = score;
          best = bay.index;
        }
      }
      return best;
    },

    /** How far the visitor is from the middle of a platform, along the floor. */
    distanceTo(bayIndex: number) {
      const bay = layout.bays[bayIndex];
      return Math.hypot(bay.x - pose.x, bay.z - pose.z);
    },
  };
}
