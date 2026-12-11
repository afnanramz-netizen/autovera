/*
  Changes how the parts of a 3D model look: their colour and their finish.
  This is what makes the Configurator "live".

  The model file is never touched. A model is made of materials with names
  such as "paint", "wheel_rim" and "caliper"; this file changes the values of
  those materials while the page is open, fades from the old look to the new
  one, and puts everything back exactly as it was when the page is left.

  In the Configurator's studio a change does more than fade: the new look
  spreads over the surface in a growing circle, and new wheels arrive with a
  spin (see reveal.ts). Without the studio, or for a visitor who asked for
  less motion, a change fades or simply appears.

  It is plain TypeScript, no React: ExplorerStage.tsx creates one per model.
*/

import {
  Box3,
  Color,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
} from "three";
import type { Mesh, Object3D, Texture } from "three";
import type { ModelAppearance, SurfaceLook } from "@/lib/explorer/views";
import { easeInOut, easeInOutQuart } from "./camera-math";
import {
  AT_A_WHEEL,
  attachEffects,
  EFFECTS_SUPPORTED,
  findWheels,
  SPINS_WITH_WHEEL,
  type EffectUniforms,
} from "./reveal";

/** How long a change of colour or finish takes, in seconds. */
const FADE_SECONDS = 0.6;
/**
 * The studio is bright. A plain, non-metal surface throws that light back so
 * strongly that a colour comes out paler on the car than on its swatch: a
 * racing red turns coral. A chosen colour is therefore deepened by up to this
 * share, less the more metallic the surface is (metal mirrors the studio
 * instead). The model's own colours are left alone: whoever made the model
 * already chose them for a lit scene.
 */
const PALE_CORRECTION = 0.5;
/**
 * The opposite case: a near-white colour on a metallic surface mirrors the
 * studio's lamps at almost full strength and burns out to a flat white with
 * no shape left in it. Such a colour is held back by up to this share. Only
 * the palest colours are touched: `GLARE_FROM` and `GLARE_FULL` are how
 * light a colour has to be (0 is black, 1 is white) for it to start and to
 * apply in full. Silver is below the first.
 */
const GLARE_CORRECTION = 0.42;
const GLARE_FROM = 0.55;
const GLARE_FULL = 0.9;
/** The suede effect's edge glow is the seat colour, lightened this much. */
const SHEEN_LIGHTEN = 0.45;
const WHITE = new Color("#ffffff");

/*
  The studio's sweeps: how long the circle takes to cross the surface, in
  seconds, and how soft its edge is, in metres.
*/
const SWEEP = {
  body: { seconds: 1.15, edge: 0.22 },
  cabin: { seconds: 0.95, edge: 0.12 },
  wheel: { seconds: 0.85, edge: 0.05 },
} as const;
/** New wheels arrive with this many full turns, over this many seconds. */
const SPIN = { turns: 2, seconds: 1.3 } as const;
/**
 * A lacquer or a suede glow that is on its way out is kept at this trace
 * until the sweep has finished, so the surface can show both looks at once.
 */
const TRACE = 1e-4;

type Paintable = MeshStandardMaterial | MeshPhysicalMaterial;

/** The values this file changes. */
type Values = {
  color: Color;
  metalness: number;
  roughness: number;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  sheenRoughness: number;
};

const NUMBERS = [
  "metalness",
  "roughness",
  "clearcoat",
  "clearcoatRoughness",
  "sheen",
  "sheenRoughness",
] as const;

/** A material exactly as it came out of the model file. */
type Original = Values & {
  roughnessMap: Texture | null;
  metalnessMap: Texture | null;
  /**
   * What the roughness and metalness textures amount to on average. Used to
   * fade smoothly between "with textures" and "without".
   */
  flat: { metalness: number; roughness: number };
};

type Part = {
  name: string;
  meshes: Mesh[];
  /** The material from the file. It is put back when the page is left. */
  source: Paintable;
  /** The material on the car right now: the source, or a richer stand-in. */
  live: Paintable;
  original: Original;
  /** True while the roughness and metalness textures are in use. */
  textured: boolean;
  from: Values;
  to: Values;
  /** True when the textures must be put back once the fade has finished. */
  toTextured: boolean;
  elapsed: number;
  fading: boolean;
  /** What was last asked for, to notice when nothing changes. */
  wanted: { goal: Values; textures: boolean };
  /** The studio's dials for this material. Null outside the studio. */
  effects: EffectUniforms | null;
  /** The sweep under way, if any. `reach` is how far the circle must grow. */
  sweep: { elapsed: number; seconds: number; reach: number } | null;
};

/*
  The originals are remembered per material for as long as the page lives.
  The same loaded model is shared by the Explorer and the Configurator, so
  the true original must be noted the first time a material is seen, never
  half-way through a change.
*/
const originals = new WeakMap<Paintable, Original>();

function physical(material: Paintable): material is MeshPhysicalMaterial {
  return (material as MeshPhysicalMaterial).isMeshPhysicalMaterial === true;
}

function read(material: Paintable): Values {
  const rich = physical(material) ? material : null;
  return {
    color: material.color.clone(),
    metalness: material.metalness,
    roughness: material.roughness,
    clearcoat: rich?.clearcoat ?? 0,
    clearcoatRoughness: rich?.clearcoatRoughness ?? 0,
    sheen: rich?.sheen ?? 0,
    sheenRoughness: rich?.sheenRoughness ?? 1,
  };
}

function write(material: Paintable, values: Values) {
  material.color.copy(values.color);
  material.metalness = values.metalness;
  material.roughness = values.roughness;
  if (!physical(material)) return;
  material.clearcoat = values.clearcoat;
  material.clearcoatRoughness = values.clearcoatRoughness;
  material.sheen = values.sheen;
  material.sheenRoughness = values.sheenRoughness;
  material.sheenColor.copy(values.color).lerp(WHITE, SHEEN_LIGHTEN);
}

/**
 * The average of a texture's roughness (green) and metalness (blue), from
 * 0 to 1. Returns null if the browser will not let the picture be read.
 */
function averageOf(texture: Texture) {
  try {
    const size = 32;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(texture.image as CanvasImageSource, 0, 0, size, size);
    const pixels = context.getImageData(0, 0, size, size).data;
    let green = 0;
    let blue = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      green += pixels[index + 1];
      blue += pixels[index + 2];
    }
    const count = (pixels.length / 4) * 255;
    return { roughness: green / count, metalness: blue / count };
  } catch {
    return null;
  }
}

function originalOf(material: Paintable): Original {
  const known = originals.get(material);
  if (known) return known;

  const values = read(material);
  const roughness = material.roughnessMap
    ? averageOf(material.roughnessMap)
    : null;
  const metalness = material.metalnessMap
    ? averageOf(material.metalnessMap)
    : null;
  const original: Original = {
    ...values,
    roughnessMap: material.roughnessMap,
    metalnessMap: material.metalnessMap,
    flat: {
      // A texture multiplies the plain value, so the average does too.
      roughness: values.roughness * (roughness?.roughness ?? 1),
      metalness: values.metalness * (metalness?.metalness ?? 1),
    },
  };
  originals.set(material, original);
  return original;
}

export type AppearanceReport = Record<
  string,
  {
    color: string;
    metalness: number;
    roughness: number;
    clearcoat: number;
    sheen: number;
    /** True while the model's own roughness texture is in use. */
    textured: boolean;
    fading: boolean;
  }
>;

export type Appearance = ReturnType<typeof createAppearance>;

/** What the studio's effects need to know about the camera. */
export type StudioEye = () => { position: Vector3; target: Vector3 };

function sameValues(a: Values, b: Values) {
  return a.color.equals(b.color) && NUMBERS.every((key) => a[key] === b[key]);
}

/**
 * @param model  The loaded car.
 * @param redraw Asks for a new picture. The 3D view only draws on request.
 * @param eye    Only in the Configurator's studio: where the camera is. With
 *               it, changes sweep over the car and new wheels spin.
 */
export function createAppearance(
  model: Object3D,
  redraw: () => void,
  eye?: StudioEye,
) {
  const studio = eye !== undefined && EFFECTS_SUPPORTED;
  const wheels = studio ? findWheels(model) : null;
  const carBox = new Box3();
  if (studio) carBox.setFromObject(model);
  /** The wheel spin under way, if any. */
  let spin: { elapsed: number } | null = null;
  // Every material of the car, by name, with the parts that wear it.
  const found = new Map<string, { material: Paintable; meshes: Mesh[] }>();
  model.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const material = mesh.material as Paintable;
    if (!material.isMeshStandardMaterial) return;
    const entry = found.get(material.name);
    if (entry) entry.meshes.push(mesh);
    else found.set(material.name, { material, meshes: [mesh] });
  });

  /** Only the materials that have been changed at least once. */
  const parts = new Map<string, Part>();
  /** True until the first look is applied: that one must not fade in. */
  let fresh = true;

  function partFor(name: string) {
    const known = parts.get(name);
    if (known) return known;
    const entry = found.get(name);
    if (!entry) return null;
    const original = originalOf(entry.material);
    const now = read(entry.material);
    const part: Part = {
      name,
      meshes: entry.meshes,
      source: entry.material,
      live: entry.material,
      original,
      textured: Boolean(original.roughnessMap || original.metalnessMap),
      from: now,
      to: now,
      toTextured: false,
      elapsed: 0,
      fading: false,
      // Until something is asked for, a part is wanted as it is.
      wanted: {
        goal: now,
        textures: Boolean(original.roughnessMap || original.metalnessMap),
      },
      effects: null,
      sweep: null,
    };
    parts.set(name, part);
    if (studio) dress(part);
    return part;
  }

  /**
   * The studio never touches a material of the loaded model. Each part it
   * works on wears a copy, and the sweep and the spin are added to the copy.
   */
  function dress(part: Part) {
    const copy = new MeshPhysicalMaterial();
    if (physical(part.source)) {
      copy.copy(part.source);
    } else {
      MeshStandardMaterial.prototype.copy.call(copy, part.source);
      copy.defines = { STANDARD: "", PHYSICAL: "" };
    }
    for (const mesh of part.meshes) mesh.material = copy;
    part.live = copy;
    part.effects = attachEffects(copy, part.meshes[0], wheels);
  }

  /**
   * A clear coat and the suede glow need the richer kind of material. Most
   * parts of our models use the simple kind, so the part gets a stand-in
   * that looks identical until one of those two is turned up.
   */
  function enrich(part: Part) {
    if (physical(part.live)) return;
    const standIn = new MeshPhysicalMaterial();
    MeshStandardMaterial.prototype.copy.call(standIn, part.live);
    standIn.defines = { STANDARD: "", PHYSICAL: "" };
    for (const mesh of part.meshes) mesh.material = standIn;
    part.live = standIn;
  }

  /** Takes the textures off, leaving the plain values they average to. */
  function flatten(part: Part) {
    if (!part.textured) return;
    part.live.roughnessMap = null;
    part.live.metalnessMap = null;
    part.live.roughness = part.original.flat.roughness;
    part.live.metalness = part.original.flat.metalness;
    part.live.needsUpdate = true;
    part.textured = false;
  }

  /** Puts the model's own textures back, with the values that go with them. */
  function retexture(part: Part) {
    if (part.textured) return;
    part.live.roughnessMap = part.original.roughnessMap;
    part.live.metalnessMap = part.original.metalnessMap;
    part.live.roughness = part.original.roughness;
    part.live.metalness = part.original.metalness;
    part.live.needsUpdate = true;
    part.textured = true;
  }

  /** A chosen colour, adjusted so it looks on the car as it does on its swatch. */
  function corrected(hex: string, metalness: number) {
    const colour = new Color(hex);
    const metallic = Math.min(1, Math.max(0, metalness));
    // How light the colour is, as the eye weighs red, green and blue.
    const lightness = 0.2126 * colour.r + 0.7152 * colour.g + 0.0722 * colour.b;
    const amount = Math.min(
      1,
      Math.max(0, (lightness - GLARE_FROM) / (GLARE_FULL - GLARE_FROM)),
    );
    const glare = amount * amount * (3 - 2 * amount);
    return colour.multiplyScalar(
      (1 - PALE_CORRECTION * (1 - metallic)) *
        (1 - GLARE_CORRECTION * glare * metallic),
    );
  }

  function goalFor(part: Part, look: SurfaceLook): Values {
    const { original } = part;
    // How metallic the surface will really be, textures included.
    const metallic = look.metalness ?? original.flat.metalness;
    return {
      color: look.color
        ? corrected(look.color, metallic)
        : original.color.clone(),
      metalness: look.metalness ?? original.metalness,
      roughness: look.roughness ?? original.roughness,
      clearcoat: look.clearcoat ?? original.clearcoat,
      clearcoatRoughness:
        look.clearcoatRoughness ?? original.clearcoatRoughness,
      sheen: look.sheen ?? original.sheen,
      sheenRoughness: look.sheenRoughness ?? original.sheenRoughness,
    };
  }

  /* ---------- The studio's sweep and spin ---------- */

  /** Ends whatever is still under way on a part, at its final look. */
  function finish(part: Part) {
    if (!part.fading && !part.sweep) return;
    write(part.live, part.to);
    if (part.toTextured) retexture(part);
    if (part.effects) part.effects.uRevealOn.value = 0;
    part.fading = false;
    part.sweep = null;
  }

  /** The furthest corner of a part from a point, in metres. */
  function reachFrom(part: Part, origin: Vector3) {
    const box = new Box3();
    for (const mesh of part.meshes) box.expandByObject(mesh);
    const corner = new Vector3();
    let reach = 0;
    for (let index = 0; index < 8; index++) {
      corner.set(
        index & 1 ? box.max.x : box.min.x,
        index & 2 ? box.max.y : box.min.y,
        index & 4 ? box.max.z : box.min.z,
      );
      reach = Math.max(reach, corner.distanceTo(origin));
    }
    return reach;
  }

  /**
   * Where a sweep starts: the spot on the car in the middle of the picture.
   * Outside, that is where the camera's line of sight meets the car. Inside
   * the cabin it is a point a little way ahead of the eye.
   */
  function middleOfPicture(out: Vector3) {
    if (!eye) return carBox.getCenter(out);
    const { position, target } = eye();
    const direction = out.copy(target).sub(position);
    const length = direction.length();
    if (length < 1e-6) return out.copy(target);
    direction.divideScalar(length);
    if (carBox.containsPoint(position)) {
      return out.multiplyScalar(0.9).add(position);
    }
    // The nearest point where the line of sight enters the car's outer box.
    let enter = 0;
    for (const axis of ["x", "y", "z"] as const) {
      const step = direction[axis];
      if (Math.abs(step) < 1e-6) continue;
      const first = (carBox.min[axis] - position[axis]) / step;
      const second = (carBox.max[axis] - position[axis]) / step;
      enter = Math.max(enter, Math.min(first, second));
    }
    return out.multiplyScalar(enter).add(position);
  }

  function startSweep(part: Part, goal: Values, keepTextures: boolean) {
    const dials = part.effects;
    if (!dials) return;
    finish(part);

    // Same rule as the fade: the model's own textures only suit its own
    // finish, so anything else is shown on plain values.
    if (!(keepTextures && part.textured)) flatten(part);
    const from = read(part.live);
    part.from = from;
    part.to =
      keepTextures && !part.textured
        ? { ...goal, ...part.original.flat }
        : goal;
    part.toTextured = keepTextures && !part.textured;

    dials.uFromColor.value.copy(from.color);
    dials.uFromRoughness.value = from.roughness;
    dials.uFromMetalness.value = from.metalness;
    dials.uFromClearcoat.value = from.clearcoat;
    dials.uFromClearcoatRoughness.value = from.clearcoatRoughness;
    dials.uFromSheenColor.value
      .copy(from.color)
      .lerp(WHITE, SHEEN_LIGHTEN)
      .multiplyScalar(from.sheen);
    dials.uFromSheenRoughness.value = from.sheenRoughness;

    // The surface takes its new look at once; the program paints the old
    // one wherever the circle has not arrived yet.
    write(part.live, {
      ...part.to,
      clearcoat: Math.max(part.to.clearcoat, from.clearcoat > 0 ? TRACE : 0),
      sheen: Math.max(part.to.sheen, from.sheen > 0 ? TRACE : 0),
    });

    const atWheel = wheels !== null && AT_A_WHEEL.test(part.name);
    const kind = atWheel
      ? SWEEP.wheel
      : part.name.startsWith("interior")
        ? SWEEP.cabin
        : SWEEP.body;
    let reach: number;
    if (atWheel && wheels) {
      // From each hub outwards, on all four wheels at once.
      dials.uRevealMode.value = 1;
      reach = wheels.radius * 1.1;
    } else {
      dials.uRevealMode.value = 0;
      middleOfPicture(dials.uRevealOrigin.value);
      reach = reachFrom(part, dials.uRevealOrigin.value);
    }
    dials.uRevealEdge.value = kind.edge;
    dials.uRevealRadius.value = 0;
    dials.uRevealOn.value = 1;
    part.sweep = {
      elapsed: 0,
      seconds: kind.seconds,
      reach: reach + kind.edge,
    };
  }

  /** Turns the wheels: a quick, eased spin that ends exactly where it began. */
  function startSpin() {
    if (!wheels) return;
    // Every part of a wheel has to turn together, changed or not.
    for (const name of found.keys()) {
      if (SPINS_WITH_WHEEL.test(name)) partFor(name);
    }
    spin = { elapsed: 0 };
  }

  function setSpin(angle: number, blur: number) {
    for (const part of parts.values()) {
      if (!part.effects || !SPINS_WITH_WHEEL.test(part.name)) continue;
      part.effects.uSpinOn.value = angle === 0 ? 0 : 1;
      part.effects.uSpinAngle.value = angle;
      part.effects.uSpinBlur.value = blur;
    }
  }

  return {
    /**
     * Gets parts ready before they are first changed. The studio calls this
     * with every material the car's options can change, so the first change
     * of each is as smooth as the later ones.
     */
    prepare(names: string[]) {
      if (!studio) return;
      for (const name of names) partFor(name);
      if (wheels) {
        for (const name of found.keys()) {
          if (SPINS_WITH_WHEEL.test(name)) partFor(name);
        }
      }
      redraw();
    },

    /**
     * Shows the car in this look. A material that is not mentioned goes back
     * to how it is in the model file. The very first look appears at once;
     * later ones fade in unless `animate` is false.
     */
    set(appearance: ModelAppearance, options: { animate: boolean }) {
      const instant = fresh || !options.animate;
      fresh = false;
      let newWheels = false;

      for (const name of new Set([
        ...Object.keys(appearance),
        ...parts.keys(),
      ])) {
        const part = partFor(name);
        if (!part) continue;
        const look = appearance[name] ?? {};
        const goal = goalFor(part, look);
        if (goal.clearcoat > 0 || goal.sheen > 0) enrich(part);

        // The model's own textures only suit its own roughness and metalness.
        const hasTextures = Boolean(
          part.original.roughnessMap || part.original.metalnessMap,
        );
        const keepTextures =
          hasTextures &&
          look.roughness === undefined &&
          look.metalness === undefined;

        // Nothing new for this part: leave it, and whatever it is doing.
        const unchanged =
          part.wanted.textures === keepTextures &&
          sameValues(part.wanted.goal, goal);
        part.wanted = { goal, textures: keepTextures };

        if (instant) {
          finish(part);
          if (keepTextures) retexture(part);
          else flatten(part);
          write(part.live, goal);
          part.to = goal;
          part.fading = false;
          continue;
        }
        if (unchanged) continue;

        if (part.effects) {
          // The studio: the new look spreads over the surface.
          startSweep(part, goal, keepTextures);
          if (name.startsWith("wheel_")) newWheels = true;
          continue;
        }

        if (keepTextures && part.textured) {
          // Only the colour changes: the textures can stay where they are.
          part.from = read(part.live);
          part.to = goal;
          part.toTextured = false;
        } else {
          // Fade on plain values. If the model's own finish is wanted, aim
          // for what its textures average to and put them back at the end.
          flatten(part);
          part.from = read(part.live);
          part.to = keepTextures ? { ...goal, ...part.original.flat } : goal;
          part.toTextured = keepTextures;
        }
        part.elapsed = 0;
        part.fading = true;
      }
      if (newWheels) startSpin();
      redraw();
    },

    /** Called before every picture is drawn. `delta` is seconds since the last. */
    frame(delta: number) {
      let busy = false;
      for (const part of parts.values()) {
        if (!part.fading) continue;
        part.elapsed += Math.min(delta, 1 / 20);
        const progress = Math.min(1, part.elapsed / FADE_SECONDS);
        const amount = easeInOut(progress);
        const { from, to, live } = part;
        const now = read(live);
        now.color.lerpColors(from.color, to.color, amount);
        for (const key of NUMBERS) {
          now[key] = from[key] + (to[key] - from[key]) * amount;
        }
        write(live, now);

        if (progress >= 1) {
          part.fading = false;
          if (part.toTextured) retexture(part);
        } else {
          busy = true;
        }
      }

      // The studio's sweeps: the circle grows until it has crossed the part.
      const step = Math.min(delta, 1 / 20);
      for (const part of parts.values()) {
        if (!part.sweep || !part.effects) continue;
        part.sweep.elapsed += step;
        const progress = Math.min(1, part.sweep.elapsed / part.sweep.seconds);
        part.effects.uRevealRadius.value =
          part.sweep.reach * easeInOut(progress);
        if (progress >= 1) finish(part);
        else busy = true;
      }

      // The wheel spin: slow, fast, slow, and back to where it started.
      if (spin) {
        spin.elapsed += step;
        const progress = Math.min(1, spin.elapsed / SPIN.seconds);
        if (progress >= 1) {
          setSpin(0, 0);
          spin = null;
        } else {
          setSpin(
            SPIN.turns * Math.PI * 2 * easeInOutQuart(progress),
            // Fastest in the middle of the spin.
            Math.sin(progress * Math.PI) ** 2,
          );
          busy = true;
        }
      }
      if (busy) redraw();
    },

    /** Puts every material back exactly as the model file has it. */
    restore() {
      spin = null;
      for (const part of parts.values()) {
        part.sweep = null;
        part.effects = null;
        if (part.live !== part.source) {
          for (const mesh of part.meshes) mesh.material = part.source;
          part.live.dispose();
          part.live = part.source;
        }
        part.textured = false;
        retexture(part);
        write(part.source, part.original);
        part.fading = false;
      }
      parts.clear();
      fresh = true;
      redraw();
    },

    /**
     * The materials this page works on, as they are right now. For tests and
     * debugging.
     */
    report(): AppearanceReport {
      const report: AppearanceReport = {};
      for (const part of parts.values()) {
        const now = read(part.live);
        report[part.name] = {
          color: `#${now.color.getHexString()}`,
          metalness: Number(now.metalness.toFixed(3)),
          roughness: Number(now.roughness.toFixed(3)),
          clearcoat: Number(now.clearcoat.toFixed(3)),
          sheen: Number(now.sheen.toFixed(3)),
          textured: part.textured,
          fading: part.fading || part.sweep !== null,
        };
      }
      return report;
    },

    /** What the studio's effects can do on this model. For tests. */
    effects() {
      return {
        sweeps: studio,
        spins: wheels !== null,
        spinning: spin !== null,
        wheels: wheels
          ? {
              radius: Number(wheels.radius.toFixed(3)),
              centres: wheels.centres.map((centre) =>
                centre.toArray().map((value) => Number(value.toFixed(3))),
              ),
              axles: wheels.axles.map((axle) =>
                axle.toArray().map((value) => Number(value.toFixed(3))),
              ),
            }
          : null,
      };
    },

    /**
     * Holds the wheels at a given turn, in degrees. Only for checking the
     * spin in the browser while developing: 0 lets them go again.
     */
    holdSpin(degrees: number) {
      if (!wheels) return;
      spin = null;
      for (const name of found.keys()) {
        if (SPINS_WITH_WHEEL.test(name)) partFor(name);
      }
      setSpin((degrees * Math.PI) / 180, 0);
      redraw();
    },
  };
}
