import {
  allOptions,
  chosenChoice,
  describeSelection,
  selectionFromQuery,
  selectionToLinkQuery,
} from "@/lib/configurator/options";
import { studioFor } from "@/lib/configurator/studio-route";

/*
  A configured car, described once, for everything that shows it outside the
  Configurator's own screen:

  - the picture a chat app or social network shows when the link is shared
    (src/app/(shop)/configurator/[slug]/card/route.tsx),
  - the title and description of the page behind that link, and
  - the photo the 3D view saves (the caption).

  It reads the choices from the link's own web address, exactly as the
  Configurator does, and it reads only what the code knows about the model
  (no database). A link that names a choice the car does not have is not an
  error: that choice is ignored, as in the Configurator.
*/

/** The paint finishes the card draws a different shine for. */
export type PaintFinish = "gloss" | "metallic" | "matte";

export type ShareLine = {
  /** "Paint colour", "Wheels" ... */
  label: string;
  /** "Midnight Blue" */
  value: string;
  /** "#rrggbb" */
  swatch: string;
};

export type ShareCard = {
  slug: string;
  /** What the 3D model really shows, e.g. "Porsche 911 Carrera 4S". */
  modelName: string;
  /** The listing the car belongs to, e.g. "Porsche 911 GT3 RS". */
  listingName: string;
  /** The choices as a link's query, e.g. "paint=midnight-blue&finish=matte". */
  query: string;
  /** True when at least one choice differs from the car as it came. */
  changed: boolean;
  /** True when the address carried any Configurator choice at all. */
  found: boolean;
  /** The paint colour and finish the card draws as a disc. */
  paint: { label: string; hex: string; finish: PaintFinish | null };
  /** One line per option the car offers, in the Configurator's order. */
  lines: ShareLine[];
  /** One sentence, e.g. "Midnight Blue · Matte · Gloss Black". */
  summary: string;
  credit: {
    title: string;
    author: string;
    license: string;
    sourceUrl: string;
    changes: string;
    shareAlike: boolean;
  };
};

const FINISHES: PaintFinish[] = ["gloss", "metallic", "matte"];

/** The Configurator's address for a car, with these choices. */
export const configuratorPath = (slug: string, query: string) =>
  `/configurator/${slug}${query ? `?${query}` : ""}`;

/** Where the picture for a shared link is drawn. */
export const cardPath = (slug: string, query: string) =>
  `/configurator/${slug}/card${query ? `?${query}` : ""}`;

/**
 * The card for a car and the "?..." of a link, or null when the car has no
 * Configurator (no tested 3D model with something to change).
 */
export function shareCardFor(slug: string, search: string): ShareCard | null {
  const studio = studioFor(slug);
  if (!studio) return null;
  const { vehicle, model, catalogue } = studio;

  const { selection, found } = selectionFromQuery(catalogue, search);
  const options = allOptions(catalogue);

  const paintOption = options.find((option) => option.id === "paint");
  const paint = paintOption ? chosenChoice(paintOption, selection) : null;
  const finishOption = options.find((option) => option.id === "finish");
  const finish = finishOption ? chosenChoice(finishOption, selection) : null;

  const lines = options.map((option): ShareLine => {
    const choice = chosenChoice(option, selection);
    return {
      label: option.label,
      value: choice.label,
      // A finish's own swatch is drawn in the paint colour.
      swatch:
        option.tintFrom && paint && option.id === "finish"
          ? paint.swatch
          : choice.swatch,
    };
  });

  return {
    slug,
    modelName: model.name,
    listingName: `${vehicle.brand} ${vehicle.model}`,
    query: selectionToLinkQuery(catalogue, selection),
    changed: Object.keys(selection).length > 0,
    found,
    paint: {
      label: paint?.label ?? model.name,
      hex: paint?.swatch ?? "#c6a66b",
      finish: FINISHES.find((id) => id === finish?.id) ?? null,
    },
    lines,
    summary: describeSelection(catalogue, selection),
    credit: {
      title: model.credit.title,
      author: model.credit.author,
      license: model.credit.license,
      sourceUrl: model.credit.sourceUrl,
      changes: model.credit.changes,
      shareAlike: model.credit.shareAlike,
    },
  };
}

/** The page title for a shared link, e.g. "Porsche 911 Carrera 4S in Midnight Blue". */
export function shareTitle(card: ShareCard) {
  return card.changed
    ? `${card.modelName} in ${card.paint.label}`
    : `${card.modelName} · 3D Configurator`;
}

/** The description for a shared link. It says the colours are demonstration colours. */
export function shareDescription(card: ShareCard) {
  return `${card.summary}. Demonstration colours, not manufacturer paint codes. 3D model by ${card.credit.author}, ${card.credit.license}.`;
}
