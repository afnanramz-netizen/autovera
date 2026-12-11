/*
  The geometry behind the 3D Explorer's camera. Plain functions, no React.

  Everything is in metres. The car stands on y = 0, its nose points to +z and
  its left side is +x.
*/

import { MathUtils, Vector3 } from "three";
import type { Box3 } from "three";

const WORLD_UP = new Vector3(0, 1, 0);

// Scratch vectors, reused so that moving the camera creates no garbage.
const forward = new Vector3();
const right = new Vector3();
const up = new Vector3();
const corner = new Vector3();

/**
 * The direction from the car to a camera standing at this compass angle
 * (0 = in front of the nose, 90 = beside the left side) and this height
 * angle above the ground, both in degrees.
 */
export function directionFrom(
  azimuth: number,
  elevation: number,
  out = new Vector3(),
) {
  const around = MathUtils.degToRad(azimuth);
  const above = MathUtils.degToRad(elevation);
  return out.set(
    Math.sin(around) * Math.cos(above),
    Math.sin(above),
    Math.cos(around) * Math.cos(above),
  );
}

/**
 * How much air to leave around the car. 1 means none: the car may touch that
 * edge of the picture. 2 means the car may only reach half-way from the
 * middle of the picture to that edge.
 */
export type FramePadding = { x: number; top: number; bottom: number };

/**
 * How far from `target` a camera must stand, looking back along `direction`,
 * for the whole box to be inside the picture.
 *
 * The room above and below the car is set separately, because the page lays
 * its title over the top of the picture and its buttons over the bottom.
 */
export function fitDistance(
  box: Box3,
  target: Vector3,
  direction: Vector3,
  fieldOfView: number,
  aspect: number,
  padding: FramePadding,
) {
  // The same axes three.js gives a camera that looks at the target.
  forward.copy(direction).negate();
  right.crossVectors(forward, WORLD_UP);
  if (right.lengthSq() < 1e-10) right.set(1, 0, 0);
  right.normalize();
  up.crossVectors(right, forward).normalize();

  const halfHeight = Math.tan(MathUtils.degToRad(fieldOfView) / 2);
  const halfWidth = halfHeight * aspect;

  let distance = 0;
  for (let index = 0; index < 8; index++) {
    corner
      .set(
        index & 1 ? box.max.x : box.min.x,
        index & 2 ? box.max.y : box.min.y,
        index & 4 ? box.max.z : box.min.z,
      )
      .sub(target);
    // A corner that sticks out towards the camera needs the camera further
    // back than one on the far side of the car.
    const towardsCamera = corner.dot(direction);
    const above = corner.dot(up);
    distance = Math.max(
      distance,
      towardsCamera + (Math.abs(corner.dot(right)) * padding.x) / halfWidth,
      towardsCamera +
        (Math.abs(above) * (above > 0 ? padding.top : padding.bottom)) /
          halfHeight,
    );
  }
  return distance;
}

/**
 * Starting at `origin` (a point inside the box) and travelling along
 * `direction`, the distance at which you are `clearance` metres outside the
 * box. The camera is never allowed closer than this, which is what stops it
 * from poking through the bodywork.
 */
export function exitDistance(
  box: Box3,
  origin: Vector3,
  direction: Vector3,
  clearance: number,
) {
  let distance = Infinity;
  for (const axis of ["x", "y", "z"] as const) {
    const step = direction[axis];
    if (Math.abs(step) < 1e-6) continue;
    const wall =
      step > 0 ? box.max[axis] + clearance : box.min[axis] - clearance;
    distance = Math.min(distance, (wall - origin[axis]) / step);
  }
  return Number.isFinite(distance) ? Math.max(distance, 0) : 0;
}

/** How far outside the box a point is, in metres. 0 when it is inside. */
export function distanceOutside(box: Box3, point: Vector3) {
  return box.distanceToPoint(point);
}

/** The short way round from one angle to another, in radians (-π to π). */
export function shortestTurn(from: number, to: number) {
  return MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
}

/** Brings any angle into the range -π to π. */
export function normalizeAngle(angle: number) {
  return shortestTurn(0, angle);
}

/** Starts at full speed, ends gently. `amount` runs from 0 to 1. */
export function easeOut(amount: number) {
  return 1 - Math.pow(1 - amount, 3);
}

/** Starts gently, ends gently. `amount` runs from 0 to 1. */
export function easeInOut(amount: number) {
  return amount < 0.5
    ? 4 * amount * amount * amount
    : 1 - Math.pow(-2 * amount + 2, 3) / 2;
}

/** The same, but slower at both ends and faster in the middle. */
export function easeInOutQuart(amount: number) {
  return amount < 0.5
    ? 8 * Math.pow(amount, 4)
    : 1 - Math.pow(-2 * amount + 2, 4) / 2;
}
