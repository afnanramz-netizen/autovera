/*
  Changes how the parts of a 3D model look: their colour and their finish.
  This is what makes the Configurator "live".

  The model file is never touched. A model is made of materials with names
  such as "paint", "wheel_rim" and "caliper"; this file changes the values of
  those materials while the page is open, fades from the old look to the new
  one, and puts everything back exactly as it was when the page is left.

  It is plain TypeScript, no React: ExplorerStage.tsx creates one per model.
*/

import { Color, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import type { Mesh, Object3D, Texture } from "three";
import type { ModelAppearance, SurfaceLook } from "@/lib/explorer/views";
import { easeInOut } from "./camera-math";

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
/** The suede effect's edge glow is the seat colour, lightened this much. */
const SHEEN_LIGHTEN = 0.45;
const WHITE = new Color("#ffffff");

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

/**
 * @param model  The loaded car.
 * @param redraw Asks for a new picture. The 3D view only draws on request.
 */
export function createAppearance(model: Object3D, redraw: () => void) {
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
    };
    parts.set(name, part);
    return part;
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

  function goalFor(part: Part, look: SurfaceLook): Values {
    const { original } = part;
    // How metallic the surface will really be, textures included.
    const metallic = look.metalness ?? original.flat.metalness;
    return {
      color: look.color
        ? new Color(look.color).multiplyScalar(
            1 - PALE_CORRECTION * (1 - Math.min(1, metallic)),
          )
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

  return {
    /**
     * Shows the car in this look. A material that is not mentioned goes back
     * to how it is in the model file. The very first look appears at once;
     * later ones fade in unless `animate` is false.
     */
    set(appearance: ModelAppearance, options: { animate: boolean }) {
      const instant = fresh || !options.animate;
      fresh = false;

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

        if (instant) {
          if (keepTextures) retexture(part);
          else flatten(part);
          write(part.live, goal);
          part.to = goal;
          part.fading = false;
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
      if (busy) redraw();
    },

    /** Puts every material back exactly as the model file has it. */
    restore() {
      for (const part of parts.values()) {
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

    /** The changed materials as they are right now. For tests and debugging. */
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
          fading: part.fading,
        };
      }
      return report;
    },
  };
}
