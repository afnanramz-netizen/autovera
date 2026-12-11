/*
  What the 3D Configurator offers for a car, and the helpers that turn a
  visitor's choices into a look for the 3D model, a share link and a summary.

  Rules:
  - This file must not import three.js. The page's panel needs it straight
    away, while three.js is only downloaded with the 3D stage.
  - Nothing here decides what a model CAN do. That comes from the model's own
    record (src/lib/data/vehicle-models.ts): a category only exists when the
    record marks it as supported, and only the materials listed there are
    recoloured.
  - The colours below are AUTOVÉRA's own demonstration palette. They are not
    manufacturer paint codes and must never be presented as such.
*/

import {
  HOME_VIEW,
  type ExplorerView,
  type ModelAppearance,
  type SurfaceLook,
} from "@/lib/explorer/views";
import type {
  ConfigSelection,
  CustomizationOption,
  OriginalColour,
  PaintFinishId,
  VehicleModel3d,
} from "@/types";

/* ---------- Shapes ---------- */

export type ConfigCategoryId =
  "exterior" | "finish" | "wheels" | "brakes" | "interior";

export type ConfigChoice = {
  /** Short and stable: it is saved, and it appears in share links. */
  id: string;
  label: string;
  /** Colour of the swatch, as "#rrggbb". */
  swatch: string;
  /** One line under the name. Used for finishes and designs. */
  description?: string;
  /** True for the choice the model comes with. Every option has exactly one. */
  original: boolean;
  /** What it changes on the materials. Empty for the original. */
  look: SurfaceLook;
};

export type ConfigOption = {
  /** Also the name of this option in share links, e.g. "paint". */
  id: string;
  label: string;
  /**
   * - "colour": a grid of colour swatches.
   * - "finish": a few named surface finishes.
   * - "design": a list of parts to choose between, such as wheel designs.
   */
  kind: "colour" | "finish" | "design";
  /** Names of the materials in the model file that this option changes. */
  materials: string[];
  /**
   * For a finish: the colour option it belongs to. Its swatches are then
   * drawn in the colour chosen there, e.g. the paint finishes in the paint
   * colour.
   */
  tintFrom?: string;
  choices: ConfigChoice[];
  /** Small print under the choices. */
  note?: string;
};

export type ConfigCategory = {
  id: ConfigCategoryId;
  label: string;
  /** One sentence shown when the category is opened. */
  intro: string;
  /**
   * Where the camera should be for this category. If it is already in one of
   * the `accept` kinds of view it stays put; otherwise it glides to `go`.
   */
  camera: { accept: ExplorerView["kind"][]; go: ExplorerView };
  options: ConfigOption[];
};

export type ConfiguratorCatalogue = {
  categories: ConfigCategory[];
  /** Categories this model cannot offer, with the reason, said honestly. */
  unavailable: { label: string; reason: string }[];
};

/* ---------- The palette ---------- */

type Colour = { id: string; label: string; hex: string };
/** A colour that also changes the surface. `description` says how, in a few words. */
type Finish = Colour & { look: SurfaceLook; description: string };

const PAINT_COLOURS: Colour[] = [
  { id: "obsidian-black", label: "Obsidian Black", hex: "#0b0b0d" },
  { id: "graphite-grey", label: "Graphite Grey", hex: "#3a3d42" },
  { id: "sterling-silver", label: "Sterling Silver", hex: "#b4b8bd" },
  { id: "ivory-white", label: "Ivory White", hex: "#eeeeea" },
  { id: "racing-red", label: "Racing Red", hex: "#c4121c" },
  { id: "burgundy", label: "Burgundy", hex: "#5a0f1c" },
  { id: "burnt-orange", label: "Burnt Orange", hex: "#d8500a" },
  { id: "solar-yellow", label: "Solar Yellow", hex: "#f0b400" },
  { id: "racing-green", label: "Racing Green", hex: "#12372a" },
  { id: "azure-blue", label: "Azure Blue", hex: "#1f5fbf" },
  { id: "midnight-blue", label: "Midnight Blue", hex: "#0f1e45" },
  { id: "champagne", label: "Champagne", hex: "#b59a6a" },
];

/*
  The three paint finishes. Each is a recipe of four numbers the 3D engine
  understands: how metallic the surface is, how rough, and how much clear
  lacquer lies on top. A model's own finish is never replaced by a recipe:
  it keeps the values from its file (see `finishOption`).
*/
const PAINT_FINISHES: Record<
  PaintFinishId,
  { label: string; description: string; look: SurfaceLook }
> = {
  gloss: {
    label: "Gloss",
    description: "A deep shine with crisp reflections.",
    look: {
      metalness: 0,
      roughness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
    },
  },
  metallic: {
    label: "Metallic",
    description: "A bright metal sheen under clear lacquer.",
    look: {
      metalness: 0.85,
      roughness: 0.4,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    },
  },
  matte: {
    label: "Matte",
    description: "A flat surface that swallows reflections.",
    look: {
      metalness: 0.25,
      roughness: 0.78,
      clearcoat: 0,
      clearcoatRoughness: 0.5,
    },
  },
};

const WHEEL_FINISHES: Finish[] = [
  {
    id: "bright-silver",
    label: "Bright Silver",
    hex: "#c9ccd1",
    description: "Polished bright metal",
    look: { metalness: 1, roughness: 0.24 },
  },
  {
    id: "gunmetal",
    label: "Gunmetal",
    hex: "#4a4d52",
    description: "Dark satin metal",
    look: { metalness: 1, roughness: 0.3 },
  },
  {
    id: "gloss-black",
    label: "Gloss Black",
    hex: "#0c0c0e",
    description: "Black with a mirror shine",
    look: { metalness: 0.6, roughness: 0.22 },
  },
  {
    id: "satin-black",
    label: "Satin Black",
    hex: "#131315",
    description: "Black with a soft, low sheen",
    look: { metalness: 0.4, roughness: 0.62 },
  },
  {
    id: "bronze",
    label: "Bronze",
    hex: "#8a6a3c",
    description: "Warm satin metal",
    look: { metalness: 1, roughness: 0.34 },
  },
  {
    id: "champagne-gold",
    label: "Champagne Gold",
    hex: "#b89a5e",
    description: "Pale gold satin metal",
    look: { metalness: 1, roughness: 0.3 },
  },
];

const CALIPER_COLOURS: Colour[] = [
  { id: "red", label: "Red", hex: "#d0161b" },
  { id: "yellow", label: "Yellow", hex: "#f2c200" },
  { id: "orange", label: "Orange", hex: "#e8650a" },
  { id: "blue", label: "Blue", hex: "#0b4bd6" },
  { id: "green", label: "Green", hex: "#2f9e44" },
  { id: "silver", label: "Silver", hex: "#b9bdc2" },
  { id: "black", label: "Black", hex: "#0d0d0f" },
];

const SEAT_COLOURS: Colour[] = [
  { id: "black", label: "Black", hex: "#121214" },
  { id: "cream", label: "Cream", hex: "#d9d2c3" },
  { id: "bordeaux", label: "Bordeaux", hex: "#6d0f18" },
  { id: "navy", label: "Navy", hex: "#1a2540" },
  { id: "stone-grey", label: "Stone Grey", hex: "#5a5d62" },
];

/*
  The cabin's own plastics are almost black, and a colour too close to that
  would be left out as a duplicate, so these are a clear step lighter.
*/
const CABIN_COLOURS: Colour[] = [
  { id: "graphite", label: "Graphite", hex: "#30333a" },
  { id: "espresso", label: "Espresso", hex: "#3d2619" },
  { id: "navy", label: "Navy", hex: "#18243f" },
];

const PALETTE_NOTE =
  "AUTOVÉRA demonstration colours. They are not manufacturer paint codes.";

/* ---------- Building the options for one model ---------- */

const HOME: ExplorerView = { kind: "exterior", id: HOME_VIEW };
const WHEEL: ExplorerView = { kind: "detail", id: "wheel" };

const supported = (option: CustomizationOption) =>
  option.support !== "unsupported";

/** How far apart two "#rrggbb" colours are. 0 is identical, 441 is black to white. */
function distance(a: string, b: string) {
  const parts = (hex: string) =>
    [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  const [first, second] = [parts(a), parts(b)];
  return Math.hypot(
    first[0] - second[0],
    first[1] - second[1],
    first[2] - second[2],
  );
}

/**
 * A colour option: the model's own colour first, then the palette. A palette
 * colour that is nearly the model's own is left out, so nothing is listed
 * twice.
 */
function colourOption(input: {
  id: string;
  label: string;
  materials: string[];
  original: OriginalColour;
  palette: (Colour & { look?: SurfaceLook; description?: string })[];
  note?: string;
}): ConfigOption {
  return {
    id: input.id,
    label: input.label,
    kind: "colour",
    materials: input.materials,
    note: input.note,
    choices: [
      {
        id: "original",
        label: input.original.label,
        swatch: input.original.hex,
        original: true,
        look: {},
      },
      ...input.palette
        .filter((colour) => distance(colour.hex, input.original.hex) > 45)
        .map((colour) => ({
          id: colour.id,
          label: colour.label,
          swatch: colour.hex,
          description: colour.description,
          original: false,
          look: { color: colour.hex, ...colour.look },
        })),
    ],
  };
}

/**
 * The three paint finishes. The one the model already has keeps the exact
 * values from its file, so "Reset" really is the original car.
 */
function finishOption(
  materials: string[],
  original: PaintFinishId,
  swatch: string,
): ConfigOption {
  return {
    id: "finish",
    label: "Paint finish",
    kind: "finish",
    materials,
    tintFrom: "paint",
    choices: (Object.keys(PAINT_FINISHES) as PaintFinishId[]).map((id) => ({
      id,
      label: PAINT_FINISHES[id].label,
      description: PAINT_FINISHES[id].description,
      swatch,
      original: id === original,
      look: id === original ? {} : PAINT_FINISHES[id].look,
    })),
  };
}

const notes = (...parts: (string | undefined)[]) =>
  parts.filter(Boolean).join(" ") || undefined;

/** Everything the Configurator offers for this model, and what it cannot. */
export function buildCatalogue(model: VehicleModel3d): ConfiguratorCatalogue {
  const { customization: can, originals } = model;
  const categories: ConfigCategory[] = [];
  const unavailable: ConfiguratorCatalogue["unavailable"] = [];

  if (supported(can.paintColor)) {
    categories.push({
      id: "exterior",
      label: "Exterior",
      intro: "Choose the colour of the bodywork.",
      camera: { accept: ["exterior"], go: HOME },
      options: [
        colourOption({
          id: "paint",
          label: "Exterior colour",
          materials: can.paintColor.materials,
          original: originals.paint,
          palette: PAINT_COLOURS,
          note: notes(PALETTE_NOTE, can.paintColor.visitorNote),
        }),
      ],
    });
  }

  if (supported(can.paintFinish)) {
    categories.push({
      id: "finish",
      label: "Paint finish",
      intro: "Choose how the paint catches the light.",
      camera: { accept: ["exterior"], go: HOME },
      options: [
        {
          ...finishOption(
            can.paintFinish.materials,
            originals.paint.finish,
            originals.paint.hex,
          ),
          note: notes(
            "The finish is drawn by the 3D engine from the colour alone. A metallic finish shows a smooth sheen, without visible flakes.",
            can.paintFinish.visitorNote,
          ),
        },
      ],
    });
  }

  if (supported(can.wheels)) {
    categories.push({
      id: "wheels",
      label: "Wheels",
      intro: "Choose the colour of the wheels.",
      camera: { accept: ["exterior", "detail"], go: HOME },
      options: [
        {
          /*
            Wheel designs. Today every car has exactly one: the wheels that
            are part of its own 3D model. To offer another design, a real 3D
            model of that wheel, made to fit this car, has to exist first.
            Then it is added to this list (and the 3D stage is taught to
            swap the wheel parts). Never list a design that has no model.
          */
          id: "wheel-design",
          label: "Design",
          kind: "design",
          materials: [],
          choices: [
            {
              id: "original",
              label: "Original wheels",
              description: "The wheels that are part of this 3D model.",
              swatch: originals.wheels.hex,
              original: true,
              look: {},
            },
          ],
          note: "This is the only wheel design for this model. Other designs need their own matching 3D wheels, and none exist yet.",
        },
        colourOption({
          id: "wheels",
          label: "Wheel colour",
          materials: can.wheels.materials,
          original: originals.wheels,
          palette: WHEEL_FINISHES,
          note: can.wheels.visitorNote,
        }),
      ],
    });
  }

  if (supported(can.caliperColor) && originals.calipers) {
    categories.push({
      id: "brakes",
      label: "Brakes",
      intro: "Choose the colour of the brake calipers.",
      camera: { accept: ["detail"], go: WHEEL },
      options: [
        colourOption({
          id: "calipers",
          label: "Caliper colour",
          materials: can.caliperColor.materials,
          original: originals.calipers,
          palette: CALIPER_COLOURS,
          note: can.caliperColor.visitorNote,
        }),
      ],
    });
  } else {
    unavailable.push({ label: "Brakes", reason: can.caliperColor.note });
  }

  const interior = originals.interior;
  if (supported(can.interiorColor) && interior) {
    const seats = can.interiorColor.materials;
    const insideView =
      model.interiorViews.find((view) => view.id === "seats") ??
      model.interiorViews[0];
    const options: ConfigOption[] = [
      colourOption({
        id: "seats",
        label: "Seat colour",
        materials: seats,
        original: interior.seats,
        palette: SEAT_COLOURS,
      }),
    ];
    if (supported(can.interiorMaterial)) {
      options.push({
        id: "seat-finish",
        label: "Seat finish",
        kind: "finish",
        materials: seats,
        tintFrom: "seats",
        choices: [
          {
            id: "leather",
            label: "Leather",
            description: "Smooth, with a soft shine.",
            swatch: interior.seats.hex,
            original: true,
            look: {},
          },
          {
            id: "suede",
            label: "Suede effect",
            description: "Matte, with a soft glow at the edges.",
            swatch: interior.seats.hex,
            original: false,
            look: { roughness: 1, sheen: 1, sheenRoughness: 0.5 },
          },
        ],
        note: can.interiorMaterial.visitorNote,
      });
      if (can.interiorMaterial.materials.includes(interior.cabin.material)) {
        options.push(
          colourOption({
            id: "cabin",
            label: "Dashboard and panels",
            materials: [interior.cabin.material],
            original: interior.cabin,
            palette: CABIN_COLOURS,
          }),
        );
      }
    }
    categories.push({
      id: "interior",
      label: "Interior",
      intro: "Choose the colours and finish of the cabin.",
      camera: insideView
        ? {
            accept: ["interior"],
            go: { kind: "interior", id: insideView.id },
          }
        : { accept: ["exterior"], go: HOME },
      options,
    });
  } else {
    unavailable.push({ label: "Interior", reason: can.interiorColor.note });
  }

  return { categories, unavailable };
}

/* ---------- Working with a visitor's choices ---------- */

/** Every option name any car can have. Used to recognise them in a link. */
const OPTION_IDS = [
  "paint",
  "finish",
  "wheel-design",
  "wheels",
  "calipers",
  "seats",
  "seat-finish",
  "cabin",
] as const;

export const allOptions = (catalogue: ConfiguratorCatalogue) =>
  catalogue.categories.flatMap((category) => category.options);

export function originalChoice(option: ConfigOption) {
  return option.choices.find((choice) => choice.original) ?? option.choices[0];
}

/** The choice in force for an option: the visitor's, or the original. */
export function chosenChoice(option: ConfigOption, selection: ConfigSelection) {
  return (
    option.choices.find((choice) => choice.id === selection[option.id]) ??
    originalChoice(option)
  );
}

/**
 * Keeps only what this car really offers. Anything else (an option the car
 * does not have, a colour that no longer exists, an original choice that
 * need not be stored) is dropped. `ignored` counts what was thrown away
 * because it did not fit this car.
 */
export function cleanSelection(
  catalogue: ConfiguratorCatalogue,
  raw: Record<string, unknown> | undefined,
) {
  const selection: ConfigSelection = {};
  let ignored = 0;
  if (!raw) return { selection, ignored };

  const options = new Map(
    allOptions(catalogue).map((option) => [option.id, option]),
  );
  for (const [id, value] of Object.entries(raw)) {
    const option = options.get(id);
    const choice =
      typeof value === "string"
        ? option?.choices.find((item) => item.id === value)
        : undefined;
    if (!choice) ignored += 1;
    else if (!choice.original) selection[id] = choice.id;
  }
  return { selection, ignored };
}

export function sameSelection(a: ConfigSelection, b: ConfigSelection) {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => a[key] === b[key])
  );
}

/** How the 3D model should look for these choices. */
export function appearanceFor(
  catalogue: ConfiguratorCatalogue,
  selection: ConfigSelection,
) {
  const appearance: ModelAppearance = {};
  for (const option of allOptions(catalogue)) {
    const { look } = chosenChoice(option, selection);
    if (Object.keys(look).length === 0) continue;
    for (const material of option.materials) {
      appearance[material] = { ...appearance[material], ...look };
    }
  }
  return appearance;
}

/**
 * The choices as the end of a web address, e.g. "paint=midnight-blue&finish=matte".
 * `current` is the address's existing query: anything in it that is not a
 * Configurator option is kept.
 */
export function selectionToQuery(selection: ConfigSelection, current = "") {
  const query = new URLSearchParams(current);
  for (const id of OPTION_IDS) {
    query.delete(id);
    if (selection[id]) query.set(id, selection[id]);
  }
  return query.toString();
}

/**
 * The same, for a link that is handed to someone else or kept for later. A
 * car left exactly as it came still gets one entry ("paint=original"), so
 * the link means "the original car" and not "whatever was last chosen here".
 */
export function selectionToLinkQuery(
  catalogue: ConfiguratorCatalogue,
  selection: ConfigSelection,
) {
  const query = selectionToQuery(selection);
  if (query) return query;
  const first = allOptions(catalogue)[0];
  return first ? `${first.id}=${originalChoice(first).id}` : "";
}

/**
 * Reads choices back from a web address. `found` is false when the address
 * carries no Configurator options at all.
 */
export function selectionFromQuery(
  catalogue: ConfiguratorCatalogue,
  search: string,
) {
  const query = new URLSearchParams(search);
  const raw: Record<string, string> = {};
  for (const id of OPTION_IDS) {
    const value = query.get(id);
    if (value !== null) raw[id] = value;
  }
  return {
    ...cleanSelection(catalogue, raw),
    found: Object.keys(raw).length > 0,
  };
}

/** One line for a list, e.g. "Midnight Blue · Matte · Gloss Black". */
export function describeSelection(
  catalogue: ConfiguratorCatalogue,
  selection: ConfigSelection,
) {
  const changed = allOptions(catalogue)
    .map((option) => chosenChoice(option, selection))
    .filter((choice) => !choice.original)
    .map((choice) => choice.label);
  return changed.length > 0 ? changed.join(" · ") : "Original configuration";
}

/** The short category names of a model, for links: "Paint, wheels and brakes". */
export function categorySummary(catalogue: ConfiguratorCatalogue) {
  const names: string[] = [];
  for (const { id } of catalogue.categories) {
    if (id === "exterior" || id === "finish") {
      if (!names.includes("paint")) names.push("paint");
    } else {
      names.push(id);
    }
  }
  const text =
    names.length > 1
      ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
      : (names[0] ?? "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
