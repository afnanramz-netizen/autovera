/*
  The room of the Virtual Showroom, built from the floor plan.

  One call makes the whole static room: walls, the glass front on the left,
  the ceiling with its strips and rings of light, the display platforms, the
  columns, the name plaques, the lettering on the far wall and the doorway
  the visitor arrives through. The polished floor and the cars are added by
  ShowroomStage.tsx, because they need React.

  How it stays fast:
  - Repeated things (columns, mullions, wall slots, platforms, rings) are
    "instanced": the graphics card draws all copies of one shape in one go.
  - The light is mostly painted, not calculated. The strips and rings glow
    by themselves, and soft see-through sheets of light are laid on the
    floor, ceiling and walls where a real lamp would brighten them. Only one
    real spotlight per car is calculated, and the low quality setting
    switches those off.
  - Nothing here moves, so nothing is recalculated between pictures.

  It is plain TypeScript, no React: the stage creates one room and puts it
  in the scene.
*/

import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SpotLight,
  TorusGeometry,
  Vector3,
} from "three";
import type { Material, Texture } from "three";
import {
  DOORWAY,
  PLATFORM_HEIGHT,
  PLATFORM_RADIUS,
  type ShowroomLayout,
} from "@/lib/showroom/layout";
import {
  eveningSky,
  glowLine,
  glowPool,
  glowRing,
  glowWash,
  plaque,
  PLAQUE_ASPECT,
  wordmark,
  WORDMARK_ASPECT,
} from "./showroom-textures";

type Vec = [x: number, y: number, z: number];

/** How a platform is lit. */
export type BayState = "idle" | "focused" | "selected";

export type ShowroomRoom = ReturnType<typeof buildRoom>;

const WHITE = new Color(1, 1, 1);
const GOLD = new Color(1, 0.74, 0.36);
const WARM = new Color(1, 0.8, 0.56);

/** How far the floor glow reaches, as a multiple of the platform's radius. */
const RING_GLOW_REACH = 1.6;

export function buildRoom(
  layout: ShowroomLayout,
  cars: { brand: string; label: string }[],
  fonts: { serif: string; sans: string },
) {
  const { room, bays } = layout;
  const W = room.halfWidth;
  const H = room.height;
  const L = room.length;

  const group = new Group();
  group.name = "showroom-room";

  const geometries: BufferGeometry[] = [];
  const materials: Material[] = [];
  const textures: Texture[] = [];
  const keep = {
    geometry<T extends BufferGeometry>(geometry: T) {
      geometries.push(geometry);
      return geometry;
    },
    material<T extends Material>(material: T) {
      materials.push(material);
      return material;
    },
    texture<T extends Texture>(texture: T) {
      textures.push(texture);
      return texture;
    },
  };

  /*
    Every surface that glows is listed here with its full colour, so the
    lights can come on in order when the showroom opens. `at` is when in
    that sequence a light starts, from 0 (first) to 1 (last).
  */
  const lamps: { material: MeshBasicMaterial; full: Color; at: number }[] = [];
  function lamp(material: MeshBasicMaterial, at: number) {
    lamps.push({ material, full: material.color.clone(), at });
    return material;
  }

  /** A flat sheet with corners at centre ± u/2 ± v/2. It faces u × v. */
  function sheet(centre: Vec, u: Vec, v: Vec, material: Material) {
    const [cx, cy, cz] = centre;
    const corners = [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ].flatMap(([a, b]) => [
      cx + u[0] * a + v[0] * b,
      cy + u[1] * a + v[1] * b,
      cz + u[2] * a + v[2] * b,
    ]);
    const normal = new Vector3(...u).cross(new Vector3(...v)).normalize();
    const geometry = keep.geometry(new BufferGeometry());
    geometry.setAttribute("position", new Float32BufferAttribute(corners, 3));
    geometry.setAttribute(
      "normal",
      new Float32BufferAttribute(
        [0, 1, 2, 3].flatMap(() => [normal.x, normal.y, normal.z]),
        3,
      ),
    );
    geometry.setAttribute(
      "uv",
      new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
    );
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  }

  /** Many copies of one shape, drawn together. */
  function copies(
    geometry: BufferGeometry,
    material: Material | Material[],
    places: { position: Vec; scale?: Vec; turn?: number }[],
  ) {
    const mesh = new InstancedMesh(geometry, material, places.length);
    const matrix = new Matrix4();
    const helper = new Object3D();
    places.forEach((place, index) => {
      helper.position.set(...place.position);
      helper.scale.set(...(place.scale ?? [1, 1, 1]));
      helper.rotation.set(0, place.turn ?? 0, 0);
      helper.updateMatrix();
      matrix.copy(helper.matrix);
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    // The copies are spread over the room: never skip drawing them as a group.
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }

  /** A see-through sheet of light. Black adds nothing, so its colour is its strength. */
  function lightSheet(
    map: Texture,
    colour: Color,
    strength: number,
    at: number,
  ) {
    return lamp(
      keep.material(
        new MeshBasicMaterial({
          map,
          color: colour.clone().multiplyScalar(strength),
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
          side: DoubleSide,
          toneMapped: false,
        }),
      ),
      at,
    );
  }

  /* ---------- Shared shapes and finishes ---------- */

  const unitBox = keep.geometry(new BoxGeometry(1, 1, 1));

  const wallFinish = keep.material(
    new MeshStandardMaterial({
      color: 0x14161a,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  const ceilingFinish = keep.material(
    new MeshStandardMaterial({
      color: 0x0a0b0d,
      roughness: 0.96,
      metalness: 0,
    }),
  );
  const raftFinish = keep.material(
    new MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.72,
      metalness: 0.1,
    }),
  );
  const metalFinish = keep.material(
    new MeshStandardMaterial({
      color: 0x0e0f12,
      roughness: 0.42,
      metalness: 0.75,
    }),
  );
  const stoneFinish = keep.material(
    new MeshStandardMaterial({
      color: 0x0d0e11,
      roughness: 0.58,
      metalness: 0.15,
    }),
  );

  const lineGlow = keep.texture(glowLine());
  const poolGlow = keep.texture(glowPool());
  const washGlow = keep.texture(glowWash());
  const ringGlow = keep.texture(glowRing(1 / RING_GLOW_REACH));

  const midZ = (room.minZ + room.maxZ) / 2;

  /* ---------- Ceiling ---------- */

  sheet([0, H, midZ], [2 * W, 0, 0], [0, 0, L], ceilingFinish);

  // A lowered panel down the middle of the room, carrying the long strips.
  const raft = { halfWidth: 5.4, thickness: 0.2, bottom: H - 0.62 };
  const raftLength = L - 4.6;
  const raftMesh = new Mesh(unitBox, raftFinish);
  raftMesh.position.set(0, raft.bottom + raft.thickness / 2, midZ);
  raftMesh.scale.set(raft.halfWidth * 2, raft.thickness, raftLength);
  group.add(raftMesh);

  // Hidden lighting above the panel's edges, washing the ceiling around it.
  const coveGlow = lightSheet(lineGlow, WHITE, 0.2, 0.1);
  for (const side of [-1, 1]) {
    sheet(
      [side * raft.halfWidth, H - 0.02, midZ],
      [0, 0, raftLength + 1.2],
      [3.4, 0, 0],
      coveGlow,
    );
  }
  for (const end of [-1, 1]) {
    sheet(
      [0, H - 0.02, midZ + (end * raftLength) / 2],
      [raft.halfWidth * 2 + 1.2, 0, 0],
      [0, 0, 3.4],
      coveGlow,
    );
  }

  // The long strips of light, and the glow they leave on the panel.
  const stripLight = lamp(
    keep.material(
      new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    ),
    0.12,
  );
  const stripGlow = lightSheet(lineGlow, WHITE, 0.26, 0.12);
  const stripLength = raftLength - 2.4;
  const stripsAt = [-4.3, -1.5, 1.5, 4.3];
  copies(
    unitBox,
    stripLight,
    stripsAt.map((x) => ({
      position: [x, raft.bottom - 0.012, midZ],
      scale: [0.075, 0.024, stripLength],
    })),
  );
  for (const x of stripsAt) {
    sheet(
      [x, raft.bottom - 0.004, midZ],
      [0, 0, stripLength + 0.8],
      [1.15, 0, 0],
      stripGlow,
    );
  }

  /* ---------- Far wall: the AUTOVÉRA lettering ---------- */

  sheet([0, H / 2, room.minZ], [2 * W, 0, 0], [0, H, 0], stoneFinish);

  const lettering = keep.texture(wordmark(fonts));
  const letteringWidth = 9.2;
  sheet(
    [0, 3.35, room.minZ + 0.03],
    [letteringWidth, 0, 0],
    [0, letteringWidth / WORDMARK_ASPECT, 0],
    lamp(
      keep.material(
        new MeshBasicMaterial({
          map: lettering,
          color: 0xffffff,
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
      0,
    ),
  );
  // A soft pool of light behind the lettering, and one washing up the wall.
  sheet(
    [0, 3.3, room.minZ + 0.02],
    [15, 0, 0],
    [0, 6, 0],
    lightSheet(poolGlow, WARM, 0.1, 0),
  );
  sheet(
    [0, 1.3, room.minZ + 0.015],
    [2 * W - 1, 0, 0],
    [0, -2.6, 0],
    lightSheet(washGlow, WARM, 0.16, 0.05),
  );

  /* ---------- Right wall: stone panels with slots of warm light ---------- */

  sheet([W, H / 2, midZ], [0, 0, L], [0, H, 0], wallFinish);

  const slotSpacing = 1.62;
  const slotCount = Math.max(2, Math.floor((L - 2) / slotSpacing));
  const slotStart = midZ - ((slotCount - 1) * slotSpacing) / 2;
  const slotPlaces = Array.from({ length: slotCount }, (_, index) => ({
    z: slotStart + index * slotSpacing,
  }));
  copies(
    unitBox,
    lamp(
      keep.material(
        new MeshBasicMaterial({
          color: WARM.clone().multiplyScalar(0.95),
          toneMapped: false,
        }),
      ),
      0.45,
    ),
    slotPlaces.map(({ z }) => ({
      position: [W - 0.012, H / 2, z],
      scale: [0.02, H - 1.3, 0.055],
    })),
  );
  const slotGlow = lightSheet(lineGlow, WARM, 0.2, 0.45);
  for (const { z } of slotPlaces) {
    sheet([W - 0.03, H / 2, z], [0, H - 0.5, 0], [0, 0, 0.95], slotGlow);
  }

  /* ---------- Left wall: glass onto the evening ---------- */

  // The backdrop sits well outside, with its horizon at eye height.
  const sky = keep.texture(eveningSky());
  const skyHeight = 15;
  sheet(
    [-W - 10, skyHeight / 2 - 1.75, midZ],
    [0, 0, -(L + 30)],
    [0, skyHeight, 0],
    keep.material(
      new MeshBasicMaterial({ map: sky, toneMapped: false, fog: false }),
    ),
  );

  const glass = keep.material(
    new MeshStandardMaterial({
      color: 0x0b1118,
      roughness: 0.04,
      metalness: 1,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
  );
  sheet([-W, H / 2, midZ], [0, 0, -L], [0, H, 0], glass);

  const paneCount = Math.max(4, Math.round(L / 2.55));
  const paneWidth = L / paneCount;
  copies(unitBox, metalFinish, [
    // Upright mullions.
    ...Array.from({ length: paneCount + 1 }, (_, index) => ({
      position: [-W + 0.05, H / 2, room.minZ + index * paneWidth] as Vec,
      scale: [0.14, H, 0.085] as Vec,
    })),
    // Rails along the floor, at door height and under the ceiling.
    ...[0.06, 3.5, H - 0.07].map((y) => ({
      position: [-W + 0.05, y, midZ] as Vec,
      scale: [0.14, y === 3.5 ? 0.07 : 0.14, L] as Vec,
    })),
    // The columns against both side walls.
    ...layout.columns.map((column) => ({
      position: [column.x, H / 2, column.z] as Vec,
      scale: [0.64, H, 0.64] as Vec,
    })),
  ]);

  /* ---------- Entrance wall and the doorway ---------- */

  const door = DOORWAY;
  const wingWidth = W - door.halfWidth;
  for (const side of [-1, 1]) {
    sheet(
      [side * (door.halfWidth + wingWidth / 2), H / 2, room.maxZ],
      [-wingWidth, 0, 0],
      [0, H, 0],
      wallFinish,
    );
    // The passage the visitor arrives through.
    sheet(
      [side * door.halfWidth, door.height / 2, room.maxZ + door.depth / 2],
      [0, 0, side * door.depth],
      [0, door.height, 0],
      stoneFinish,
    );
  }
  sheet(
    [0, (door.height + H) / 2, room.maxZ],
    [-door.halfWidth * 2, 0, 0],
    [0, H - door.height, 0],
    wallFinish,
  );
  sheet(
    [0, door.height, room.maxZ + door.depth / 2],
    [door.halfWidth * 2, 0, 0],
    [0, 0, door.depth],
    ceilingFinish,
  );
  sheet(
    [0, door.height / 2, room.maxZ + door.depth],
    [-door.halfWidth * 2, 0, 0],
    [0, door.height, 0],
    stoneFinish,
  );
  // A warm glow at the end of the passage, and a fine gold frame on the door.
  sheet(
    [0, door.height / 2, room.maxZ + door.depth - 0.02],
    [door.halfWidth * 2, 0, 0],
    [0, door.height, 0],
    lightSheet(poolGlow, WARM, 0.22, 0),
  );
  copies(
    unitBox,
    lamp(
      keep.material(
        new MeshBasicMaterial({
          color: GOLD.clone().multiplyScalar(0.7),
          toneMapped: false,
        }),
      ),
      0.3,
    ),
    [
      ...[-1, 1].map((side) => ({
        position: [
          side * door.halfWidth,
          door.height / 2,
          room.maxZ - 0.01,
        ] as Vec,
        scale: [0.03, door.height, 0.03] as Vec,
      })),
      {
        position: [0, door.height, room.maxZ - 0.01] as Vec,
        scale: [door.halfWidth * 2 + 0.03, 0.03, 0.03] as Vec,
      },
    ],
  );

  /* ---------- Platforms ---------- */

  const platformShape = keep.geometry(
    new CylinderGeometry(PLATFORM_RADIUS, PLATFORM_RADIUS, PLATFORM_HEIGHT, 96),
  );
  const platformTop = keep.material(
    new MeshStandardMaterial({
      color: 0x0c0d10,
      roughness: 0.2,
      metalness: 0.6,
    }),
  );
  const platformSide = keep.material(
    new MeshStandardMaterial({
      color: 0x08090b,
      roughness: 0.5,
      metalness: 0.4,
    }),
  );
  // A cylinder's faces come in this order: its side, its top, its bottom.
  copies(
    platformShape,
    [platformSide, platformTop, platformSide],
    bays.map((bay) => ({ position: [bay.x, PLATFORM_HEIGHT / 2, bay.z] })),
  );

  // A ring of light hangs over each platform.
  const ceilingRingAt = H - 0.78;
  copies(
    keep.geometry(new TorusGeometry(2.72, 0.028, 8, 128).rotateX(Math.PI / 2)),
    lamp(
      keep.material(
        new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      ),
      0.3,
    ),
    bays.map((bay) => ({ position: [bay.x, ceilingRingAt, bay.z] })),
  );
  const ceilingRingGlow = lightSheet(ringGlow, WHITE, 0.2, 0.3);
  const floorPool = lightSheet(poolGlow, WHITE, 0.085, 0.4);

  const edgeShape = keep.geometry(
    new CylinderGeometry(
      PLATFORM_RADIUS + 0.004,
      PLATFORM_RADIUS + 0.004,
      0.034,
      96,
      1,
      true,
    ),
  );

  /** The parts of each platform that change colour when its car is chosen. */
  const bayLights = bays.map((bay, index) => {
    const at = 0.5 + 0.4 * (index / Math.max(1, bays.length - 1));
    const reach = 2.72 * RING_GLOW_REACH * 2;
    sheet(
      [bay.x, H - 0.015, bay.z],
      [reach, 0, 0],
      [0, 0, reach],
      ceilingRingGlow,
    );
    sheet([bay.x, 0.006, bay.z], [13, 0, 0], [0, 0, -13], floorPool);

    const edge = keep.material(
      new MeshBasicMaterial({
        color: 0xffffff,
        toneMapped: false,
        side: DoubleSide,
      }),
    );
    const edgeMesh = new Mesh(edgeShape, edge);
    edgeMesh.position.set(bay.x, 0.045, bay.z);
    group.add(edgeMesh);

    const halo = keep.material(
      new MeshBasicMaterial({
        map: ringGlow,
        color: 0xffffff,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const haloSize = PLATFORM_RADIUS * RING_GLOW_REACH * 2;
    sheet([bay.x, 0.008, bay.z], [haloSize, 0, 0], [0, 0, -haloSize], halo);

    return { edge, halo, at, state: "idle" as BayState, warmth: 0 };
  });

  /* ---------- Name plaques ---------- */

  const plaqueWidth = 0.62;
  const plaqueFace = keep.geometry(
    new PlaneGeometry(plaqueWidth - 0.08, (plaqueWidth - 0.08) / PLAQUE_ASPECT),
  );
  bays.forEach((bay, index) => {
    const car = cars[index];
    if (!car) return;
    const stand = new Group();
    stand.position.set(bay.plaque.x, 0, bay.plaque.z);
    stand.rotation.y = bay.plaque.heading;

    const slab = new Mesh(unitBox, metalFinish);
    slab.scale.set(plaqueWidth, 1.16, 0.07);
    slab.position.y = 0.58;
    stand.add(slab);

    const face = new Mesh(
      plaqueFace,
      lamp(
        keep.material(
          new MeshBasicMaterial({
            map: keep.texture(plaque(car.brand, car.label, fonts)),
            color: new Color(0.92, 0.92, 0.92),
            toneMapped: false,
          }),
        ),
        0.6,
      ),
    );
    face.position.set(0, 0.9, 0.037);
    stand.add(face);
    group.add(stand);
  });

  /* ---------- Real lights ---------- */

  const ambient = new AmbientLight(0xffffff, 0.2);
  group.add(ambient);

  // One spotlight straight above each car. It casts no shadow: the soft
  // shadow under each car is painted once instead (see ShowroomStage.tsx).
  const SPOT_POWER = 150;
  const spots = bays.map((bay) => {
    const spot = new SpotLight(0xfff4e6, SPOT_POWER, 13, 0.6, 0.85, 2);
    spot.position.set(bay.x, H - 0.7, bay.z);
    spot.target.position.set(bay.x, 0.4, bay.z);
    group.add(spot, spot.target);
    return spot;
  });

  /* ---------- Switching the lights ---------- */

  let level = 1;

  /** How far a light has come on, given how far the whole sequence is. */
  const share = (at: number) => {
    const local = (level - at * 0.62) / 0.38;
    const clamped = Math.max(0, Math.min(1, local));
    return clamped * clamped * (3 - 2 * clamped);
  };

  const scratch = new Color();
  function paintBay(index: number) {
    const bay = bayLights[index];
    const on = share(bay.at);
    scratch.copy(WHITE).lerp(GOLD, bay.warmth);
    bay.edge.color
      .copy(scratch)
      .multiplyScalar(on * (0.85 + bay.warmth * 0.15));
    bay.halo.color
      .copy(scratch)
      .multiplyScalar(on * (0.24 + bay.warmth * 0.46));
  }

  function applyLevel() {
    for (const { material, full, at } of lamps) {
      material.color.copy(full).multiplyScalar(share(at));
    }
    bayLights.forEach((_, index) => paintBay(index));
    ambient.intensity = 0.05 + 0.15 * level;
    spots.forEach((spot, index) => {
      spot.intensity = SPOT_POWER * share(bayLights[index].at);
    });
  }
  applyLevel();

  const TARGET_WARMTH: Record<BayState, number> = {
    idle: 0,
    focused: 0.55,
    selected: 1,
  };

  return {
    group,

    /** 0 is a dark room, 1 is every light on. The lights come on in order. */
    setLevel(next: number) {
      level = Math.max(0, Math.min(1, next));
      applyLevel();
    },

    setBayState(index: number, state: BayState) {
      const bay = bayLights[index];
      if (bay) bay.state = state;
    },

    /** The low quality setting does without the real spotlights. */
    setSpotlights(on: boolean) {
      for (const spot of spots) spot.visible = on;
    },

    /**
     * Eases each platform's ring towards the colour its state asks for.
     * Returns true while a ring is still changing.
     */
    update(delta: number) {
      let changing = false;
      const step = 1 - Math.exp(-6 * Math.min(delta, 0.1));
      bayLights.forEach((bay, index) => {
        const target = TARGET_WARMTH[bay.state];
        const gap = target - bay.warmth;
        if (Math.abs(gap) < 0.002) {
          if (bay.warmth !== target) {
            bay.warmth = target;
            paintBay(index);
          }
          return;
        }
        bay.warmth += gap * step;
        paintBay(index);
        changing = true;
      });
      return changing;
    },

    dispose() {
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
    },
  };
}
