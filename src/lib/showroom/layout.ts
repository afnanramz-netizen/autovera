/*
  The floor plan of the Virtual Showroom.

  Everything about where things stand is worked out here, from one number:
  how many cars are on display. The room grows with the collection, so a new
  car in the vehicle data gets a platform without anyone redrawing the room.

  The 3D scene draws what this file describes, and the walking code uses the
  same description to know where the visitor may not go. Keeping both on one
  plan is what stops a visitor from walking through something they can see.

  This file is plain numbers: it does not import three.js, so the page can
  use it before the 3D engine has been downloaded.

  Directions, in metres:
  - x runs across the room. Negative is the visitor's left on arrival.
  - z runs along the room. The entrance is at the positive end, the feature
    wall at the negative end, so the visitor walks towards negative z.
  - y is up. The floor is y = 0.
*/

/** Half the room's width. The room is twice this from wall to wall. */
export const ROOM_HALF_WIDTH = 13;
export const CEILING_HEIGHT = 6.2;

/** How far a platform's centre is from the middle of the room. */
const BAY_OFFSET = 6.8;
/** Distance between one row of platforms and the next. */
const BAY_SPACING = 11.5;
/** Clear floor between the entrance wall and the first row. */
const FRONT_MARGIN = 12;
/** Clear floor between the last row and the feature wall. */
const BACK_MARGIN = 8.5;

export const PLATFORM_RADIUS = 3.35;
export const PLATFORM_HEIGHT = 0.16;

/** A car is turned this far towards the aisle and the entrance, in radians. */
const BAY_TURN = 0.62;

/** How high the visitor's eyes are. */
export const EYE_HEIGHT = 1.62;
/** How much room the visitor takes up: nothing comes closer than this. */
export const VISITOR_RADIUS = 0.45;

/** The doorway in the entrance wall the opening camera comes through. */
export const DOORWAY = { halfWidth: 1.9, height: 3.5, depth: 4.5 } as const;

/** One platform, and the car standing on it. */
export type Bay = {
  index: number;
  x: number;
  z: number;
  /**
   * Which way the car faces, as a turn around the upright axis in radians.
   * 0 points the nose at the entrance.
   */
  heading: number;
  /** -1 for the left of the aisle, 1 for the right, 0 for the middle. */
  side: -1 | 0 | 1;
  /** Where the car's name plaque stands. */
  plaque: { x: number; z: number; heading: number };
};

/** Something round the visitor cannot walk through. */
export type CircleCollider = {
  kind: "circle";
  x: number;
  z: number;
  r: number;
};
/** Something square the visitor cannot walk through. */
export type BoxCollider = {
  kind: "box";
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};
export type Collider = CircleCollider | BoxCollider;

/** Where the visitor's eye is and which way it looks. */
export type Pose = {
  x: number;
  y: number;
  z: number;
  /** Turn to the left or right, in radians. 0 looks down the room. */
  yaw: number;
  /** Look up (positive) or down (negative), in radians. */
  pitch: number;
};

export type ShowroomLayout = {
  /** The inside of the room, wall to wall. */
  room: {
    halfWidth: number;
    minZ: number;
    maxZ: number;
    length: number;
    height: number;
  };
  /** The part of the floor the visitor's eye may be over. */
  walkable: { minX: number; maxX: number; minZ: number; maxZ: number };
  bays: Bay[];
  /** The z of each row of platforms, nearest the entrance first. */
  rows: number[];
  columns: { x: number; z: number }[];
  colliders: Collider[];
  /** Where the visitor stands once the opening camera move is over. */
  spawn: Pose;
  /** Where the opening camera move starts: outside the doorway. */
  arrival: Pose;
};

const COLUMN_HALF = 0.32;
const PLAQUE_RADIUS = 0.34;

export function createLayout(carCount: number): ShowroomLayout {
  const rowCount = Math.max(1, Math.ceil(carCount / 2));
  const length = (rowCount - 1) * BAY_SPACING + FRONT_MARGIN + BACK_MARGIN;
  const maxZ = length / 2;
  const minZ = -length / 2;

  const rows = Array.from(
    { length: rowCount },
    (_, row) => maxZ - FRONT_MARGIN - row * BAY_SPACING,
  );

  const bays: Bay[] = [];
  for (let index = 0; index < carCount; index++) {
    const row = Math.floor(index / 2);
    // An odd car out gets the middle of the last row, facing the entrance.
    const alone = carCount % 2 === 1 && index === carCount - 1 && carCount > 1;
    const side: Bay["side"] = alone ? 0 : index % 2 === 0 ? -1 : 1;
    const x = side * BAY_OFFSET;
    const z = rows[row];
    // Left-hand cars turn their nose right, towards the aisle, and the
    // right-hand cars mirror them.
    const heading = -side * BAY_TURN;
    // The plaque stands off the platform on the entrance side, where a
    // visitor walking in reads it first, and clear of the spot a visitor is
    // taken to for a look at the car (see viewingPose below).
    const plaqueAngle = side === 0 ? -0.6 : -side * 0.2;
    const reach = PLATFORM_RADIUS + 0.62;
    bays.push({
      index,
      x,
      z,
      heading,
      side,
      plaque: {
        x: x + Math.sin(plaqueAngle) * reach,
        z: z + Math.cos(plaqueAngle) * reach,
        heading: plaqueAngle,
      },
    });
  }

  // Slim columns against the side walls, between the rows and at the ends.
  const columnX = ROOM_HALF_WIDTH - 1.15;
  const columnRows = [
    rows[0] + BAY_SPACING / 2,
    ...rows.slice(0, -1).map((z) => z - BAY_SPACING / 2),
    rows[rows.length - 1] - BAY_SPACING / 2,
  ].filter((z) => z < maxZ - 1.5 && z > minZ + 1.5);
  const columns = columnRows.flatMap((z) => [
    { x: -columnX, z },
    { x: columnX, z },
  ]);

  const colliders: Collider[] = [
    ...bays.map<Collider>((bay) => ({
      kind: "circle",
      x: bay.x,
      z: bay.z,
      r: PLATFORM_RADIUS + 0.05,
    })),
    ...bays.map<Collider>((bay) => ({
      kind: "circle",
      x: bay.plaque.x,
      z: bay.plaque.z,
      r: PLAQUE_RADIUS,
    })),
    ...columns.map<Collider>((column) => ({
      kind: "box",
      minX: column.x - COLUMN_HALF,
      maxX: column.x + COLUMN_HALF,
      minZ: column.z - COLUMN_HALF,
      maxZ: column.z + COLUMN_HALF,
    })),
  ];

  const wallGap = VISITOR_RADIUS + 0.2;
  const spawnZ = maxZ - 2.8;

  return {
    room: {
      halfWidth: ROOM_HALF_WIDTH,
      minZ,
      maxZ,
      length,
      height: CEILING_HEIGHT,
    },
    walkable: {
      minX: -ROOM_HALF_WIDTH + wallGap,
      maxX: ROOM_HALF_WIDTH - wallGap,
      minZ: minZ + wallGap,
      maxZ: maxZ - wallGap,
    },
    bays,
    rows,
    columns,
    colliders,
    spawn: { x: 0, y: EYE_HEIGHT, z: spawnZ, yaw: 0, pitch: -0.03 },
    arrival: {
      x: 0,
      y: EYE_HEIGHT + 0.25,
      z: maxZ + DOORWAY.depth - 0.6,
      yaw: 0,
      pitch: 0.02,
    },
  };
}

/** How far a visitor stands from the middle of a platform to view its car. */
export const VIEWING_DISTANCE = PLATFORM_RADIUS + 2.7;
/** The point on a car the visitor looks at, as a height above the floor. */
export const CAR_LOOK_HEIGHT = PLATFORM_HEIGHT + 0.62;

/** True when the visitor may stand at this spot. */
export function isFree(layout: ShowroomLayout, x: number, z: number) {
  const { walkable } = layout;
  if (
    x < walkable.minX ||
    x > walkable.maxX ||
    z < walkable.minZ ||
    z > walkable.maxZ
  ) {
    return false;
  }
  return layout.colliders.every((collider) => {
    if (collider.kind === "circle") {
      const reach = collider.r + VISITOR_RADIUS;
      return (
        (x - collider.x) ** 2 + (z - collider.z) ** 2 >= reach * reach - 1e-6
      );
    }
    const nearX = Math.max(collider.minX, Math.min(x, collider.maxX));
    const nearZ = Math.max(collider.minZ, Math.min(z, collider.maxZ));
    return (
      (x - nearX) ** 2 + (z - nearZ) ** 2 >=
      VISITOR_RADIUS * VISITOR_RADIUS - 1e-6
    );
  });
}

/** The yaw and pitch that look from one point at another. */
export function lookFrom(
  from: { x: number; y: number; z: number },
  at: { x: number; y: number; z: number },
) {
  const dx = at.x - from.x;
  const dz = at.z - from.z;
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(at.y - from.y, Math.hypot(dx, dz)),
  };
}

/**
 * Where to stand to look at a car: on a circle around its platform, facing
 * it. `from` is where the visitor is now. If that side of the car is free
 * the visitor stays on it; otherwise, or when no position is given, the
 * car's front corner on the aisle side is used.
 */
export function viewingPose(
  layout: ShowroomLayout,
  bayIndex: number,
  from?: { x: number; z: number },
): Pose {
  const bay = layout.bays[bayIndex];
  const candidates: number[] = [];
  if (from) candidates.push(Math.atan2(from.x - bay.x, from.z - bay.z));
  // Front three-quarter on the aisle side, then further round either way.
  const front = bay.heading + (bay.side === 0 ? 0.55 : -bay.side * 0.5);
  for (const offset of [0, 0.45, -0.45, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2, 3.1]) {
    candidates.push(front + offset);
  }
  for (const angle of candidates) {
    const x = bay.x + Math.sin(angle) * VIEWING_DISTANCE;
    const z = bay.z + Math.cos(angle) * VIEWING_DISTANCE;
    if (!isFree(layout, x, z)) continue;
    const eye = { x, y: EYE_HEIGHT, z };
    return {
      ...eye,
      ...lookFrom(eye, { x: bay.x, y: CAR_LOOK_HEIGHT, z: bay.z }),
    };
  }
  return layout.spawn;
}
