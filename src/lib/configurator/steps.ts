/*
  The four steps of the Configurator's studio:

    01 — EXTERIOR   02 — WHEELS   03 — INTERIOR   04 — SUMMARY

  The options themselves are not decided here. They come from the catalogue
  built for the car (options.ts), which only lists what the car's 3D model
  can really change. This file sorts those options into the four steps, and
  says where the camera goes for each step.

  Every car has all four steps. A step the car has nothing to offer for (an
  interior on a model without one) still exists, and says so honestly
  instead of pretending.

  This file must not import three.js.
*/

import { HOME_VIEW, type ExplorerView } from "@/lib/explorer/views";
import type { InteriorView } from "@/types";
import type {
  ConfigCategoryId,
  ConfigOption,
  ConfiguratorCatalogue,
} from "./options";

export type StudioStepId = "exterior" | "wheels" | "interior" | "summary";

export const STUDIO_STEPS: {
  id: StudioStepId;
  number: string;
  name: string;
}[] = [
  { id: "exterior", number: "01", name: "Exterior" },
  { id: "wheels", number: "02", name: "Wheels" },
  { id: "interior", number: "03", name: "Interior" },
  { id: "summary", number: "04", name: "Summary" },
];

/** A step's name as the navigation shows it: "01 — EXTERIOR". */
export function stepLabel(id: StudioStepId) {
  const step = STUDIO_STEPS.find((item) => item.id === id) ?? STUDIO_STEPS[0];
  return `${step.number} — ${step.name.toUpperCase()}`;
}

/** Which of the catalogue's categories each step shows. */
const CATEGORIES: Record<StudioStepId, ConfigCategoryId[]> = {
  exterior: ["exterior", "finish"],
  wheels: ["wheels", "brakes"],
  interior: ["interior"],
  summary: [],
};

/**
 * Where an interior option is best seen from. The seats are looked at from
 * the dashboard; the dashboard from between the seats.
 */
const INTERIOR_VANTAGE: Record<string, string> = {
  seats: "seats",
  "seat-finish": "seats",
  cabin: "cabin",
};

export type StudioStep = {
  id: StudioStepId;
  /** One sentence under the car's name while this step is open. */
  intro: string;
  /** This car's options for the step. Empty when it has none. */
  options: ConfigOption[];
  /** Why the car has no options here, when it has none. */
  unavailable: string | null;
};

export type StudioPlan = Record<StudioStepId, StudioStep>;

/** Sorts a car's options into the studio's steps. */
export function buildStudioPlan(catalogue: ConfiguratorCatalogue): StudioPlan {
  const optionsOf = (id: StudioStepId) =>
    catalogue.categories
      .filter((category) => CATEGORIES[id].includes(category.id))
      .flatMap((category) => category.options);
  const reason = (label: string) =>
    catalogue.unavailable.find((item) => item.label === label)?.reason ?? null;

  const exterior = optionsOf("exterior");
  const wheels = optionsOf("wheels");
  const interior = optionsOf("interior");

  return {
    exterior: {
      id: "exterior",
      intro: "Choose the colour of the bodywork and how it catches the light.",
      options: exterior,
      unavailable:
        exterior.length === 0
          ? "The paint of this 3D model cannot be changed."
          : null,
    },
    wheels: {
      id: "wheels",
      intro: wheels.some((option) => option.id === "calipers")
        ? "Choose the finish of the wheels and the colour of the brake calipers."
        : "Choose the finish of the wheels.",
      options: wheels,
      unavailable:
        wheels.length === 0
          ? "The wheels of this 3D model cannot be changed."
          : null,
    },
    interior: {
      id: "interior",
      intro:
        interior.length > 0
          ? "Choose the colours and finish of the cabin."
          : "This 3D model has no cabin to configure.",
      options: interior,
      unavailable: interior.length === 0 ? reason("Interior") : null,
    },
    summary: {
      id: "summary",
      intro: "Everything chosen for this car, in one place.",
      options: [],
      unavailable: null,
    },
  };
}

/** Why this car has no brake options, or null when it has them. */
export function brakesUnavailable(catalogue: ConfiguratorCatalogue) {
  return (
    catalogue.unavailable.find((item) => item.label === "Brakes")?.reason ??
    null
  );
}

/** The step an option belongs to. Used by the Summary's "Edit" buttons. */
export function stepOfOption(plan: StudioPlan, optionId: string) {
  return (
    STUDIO_STEPS.find((step) =>
      plan[step.id].options.some((option) => option.id === optionId),
    )?.id ?? "exterior"
  );
}

/**
 * The option the left and right arrow keys step through in each step: the
 * first one that offers a real choice.
 */
export function primaryOption(step: StudioStep) {
  return step.options.find((option) => option.choices.length > 1) ?? null;
}

const HOME: ExplorerView = { kind: "exterior", id: HOME_VIEW };

/** Where the camera goes when a step is opened. */
export function viewForStep(
  id: StudioStepId,
  interiorViews: InteriorView[],
): ExplorerView {
  if (id === "wheels") return { kind: "detail", id: "wheel" };
  if (id === "interior") {
    const inside =
      interiorViews.find((view) => view.id === "seats") ?? interiorViews[0];
    // No cabin to step into: show the car side-on instead.
    return inside
      ? { kind: "interior", id: inside.id }
      : { kind: "exterior", id: "left" };
  }
  if (id === "summary") return { kind: "exterior", id: "rear-three-quarter" };
  return HOME;
}

/**
 * The cabin view an interior option is best seen from, when the model has
 * that view. Null for every other option: the camera stays where it is.
 */
export function vantageFor(
  optionId: string,
  interiorViews: InteriorView[],
): ExplorerView | null {
  const id = INTERIOR_VANTAGE[optionId];
  return id && interiorViews.some((view) => view.id === id)
    ? { kind: "interior", id }
    : null;
}
