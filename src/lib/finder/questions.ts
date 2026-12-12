import { formatPrice } from "@/lib/format";
import type { CategorySlug, Vehicle } from "@/types";

/*
  The Car Finder's five questions, and what each answer means.

  There is no AI here. Every answer is a plain rule written down in this
  file, and the rules page ("How the finder decides") is built from the same
  data, so what a visitor reads is what the finder does.

  Two kinds of answer:
  - Some are about the price and the figures of a listing (budget, speed).
  - Some are about the kind of car (use, style). The listings do not record
    "good for the track" or "understated", so these are rated by category,
    and the finder says "usually" when it gives such a reason.

  The listings' prices and figures are demonstration data, and so are the
  results built from them.
*/

export type QuestionId = "budget" | "use" | "people" | "style" | "pace";

/** One answer per question, by the id of the option chosen. */
export type Answers = Record<QuestionId, string>;

/** How well one listing fits one answer, and what to say about it. */
export type Fit = {
  /** 0 (does not fit) to 1 (fits perfectly). */
  score: number;
  /** A reason in favour, or null when there is nothing worth saying. */
  good: string | null;
  /** A reason against, or null. */
  bad: string | null;
};

type Option = {
  id: string;
  label: string;
  /** One line under the label, saying what the answer means. */
  hint: string;
};

export type FinderOption = Option & {
  /** Rates one listing against this answer. `categoryLabel` is e.g. "Grand Tourer". */
  fit: (vehicle: Vehicle, categoryLabel: string) => Fit;
};

export type FinderQuestion = {
  id: QuestionId;
  /** The question itself. */
  title: string;
  /** A short note under the question. */
  note: string;
  /** How much this question counts towards a car's total (see rules.ts). */
  weight: number;
  options: FinderOption[];
};

/* ---------- Small helpers ---------- */

const seconds = (value: number) => `${value.toFixed(1)} s`;

/** Rates a listing by its category from a table, with reasons in plain words. */
function byCategory(
  table: Record<CategorySlug, number>,
  goodText: (categoryLabel: string) => string,
  badText: (categoryLabel: string) => string,
): FinderOption["fit"] {
  return (vehicle, categoryLabel) => {
    const score = table[vehicle.category];
    return {
      score,
      good: score >= 0.8 ? goodText(categoryLabel) : null,
      bad: score <= 0.4 ? badText(categoryLabel) : null,
    };
  };
}

/* ---------- 1. Budget ---------- */

type BudgetBand = { min: number; max: number };

/** The price range of each budget answer, in demonstration dollars. */
export const BUDGET_BANDS: Record<string, BudgetBand | null> = {
  "to-150k": { min: 0, max: 150_000 },
  "150k-300k": { min: 150_000, max: 300_000 },
  "300k-600k": { min: 300_000, max: 600_000 },
  "over-600k": { min: 600_000, max: Number.POSITIVE_INFINITY },
  "no-limit": null,
};

function budgetFit(optionId: string): FinderOption["fit"] {
  return (vehicle) => {
    const band = BUDGET_BANDS[optionId];
    const price = vehicle.price;
    // "No limit" makes every price acceptable, so it favours none.
    if (!band) return { score: 0.7, good: null, bad: null };

    if (price > band.max) {
      const over = (price - band.max) / band.max;
      return {
        score: over <= 0.1 ? 0.6 : over <= 0.25 ? 0.3 : 0,
        good: null,
        bad: `Demo price ${formatPrice(price)} is ${formatPrice(price - band.max)} over your ${formatPrice(band.max)} limit`,
      };
    }
    if (price < band.min) {
      // Cheaper than the range is no problem, but it is not what was asked for.
      const near = price >= band.min * 0.5;
      return {
        score: near ? 0.8 : 0.55,
        good: near
          ? `Demo price ${formatPrice(price)} is a little below your range`
          : null,
        bad: null,
      };
    }
    return {
      score: 1,
      good: `Demo price ${formatPrice(price)} is within your budget`,
      bad: null,
    };
  };
}

/* ---------- 2. Use ---------- */

const USE_TABLES: Record<string, Record<CategorySlug, number>> = {
  daily: {
    supercars: 0.2,
    hypercars: 0.05,
    "sports-cars": 0.45,
    "grand-tourers": 0.65,
    "luxury-suvs": 1,
    "luxury-sedans": 1,
    "electric-performance": 0.95,
  },
  tours: {
    supercars: 0.3,
    hypercars: 0.1,
    "sports-cars": 0.45,
    "grand-tourers": 1,
    "luxury-suvs": 0.8,
    "luxury-sedans": 0.9,
    "electric-performance": 0.55,
  },
  track: {
    supercars: 1,
    hypercars: 0.85,
    "sports-cars": 0.95,
    "grand-tourers": 0.45,
    "luxury-suvs": 0.15,
    "luxury-sedans": 0.3,
    "electric-performance": 0.35,
  },
  driven: {
    supercars: 0.05,
    hypercars: 0.02,
    "sports-cars": 0.1,
    "grand-tourers": 0.4,
    "luxury-suvs": 0.9,
    "luxury-sedans": 1,
    "electric-performance": 0.45,
  },
};

/* ---------- 3. Who rides along ---------- */

/** What the listing tells us about seats behind the front two. */
export type RearSeats = "body" | "listing" | "none";

/**
 * The listings do not record how many seats a car has, so the finder reads
 * the two things that are there: the body type (every sedan and SUV has rear
 * seats) and the listing's own words ("2+2", "four-seat", "rear seats").
 * A coupe or convertible that says neither is treated as a two-seater.
 */
export function rearSeats(vehicle: Vehicle): RearSeats {
  if (vehicle.bodyType === "SUV" || vehicle.bodyType === "Sedan") return "body";
  const text = [
    vehicle.description,
    vehicle.tagline,
    ...vehicle.features,
    ...vehicle.highlights.design,
    ...vehicle.highlights.performance,
    ...vehicle.highlights.interior,
  ]
    .join(" ")
    .toLowerCase();
  return /2\+2|four[- ]seat|rear[- ]seat|four[- ]door/.test(text)
    ? "listing"
    : "none";
}

function peopleFit(needed: "two" | "four" | "five"): FinderOption["fit"] {
  return (vehicle) => {
    if (needed === "two") return { score: 1, good: null, bad: null };
    const rear = rearSeats(vehicle);
    if (rear === "body") {
      return {
        score: needed === "five" && vehicle.bodyType === "Sedan" ? 0.9 : 1,
        good: `${vehicle.bodyType} body type, so it has rear seats for your passengers`,
        bad: null,
      };
    }
    if (rear === "listing") {
      return needed === "four"
        ? {
            score: 0.8,
            good: "The listing mentions rear seating (2+2 or four-seat)",
            bad: null,
          }
        : {
            score: 0.1,
            good: null,
            bad: "Rear seating is limited (2+2 or four-seat), so not a car for five",
          };
    }
    return {
      score: needed === "four" ? 0.05 : 0,
      good: null,
      bad: "No rear seats are mentioned in the listing, so it is treated as a two-seater",
    };
  };
}

/* ---------- 4. Style ---------- */

const STYLE_TABLES: Record<string, Record<CategorySlug, number>> = {
  quiet: {
    supercars: 0.15,
    hypercars: 0.05,
    "sports-cars": 0.3,
    "grand-tourers": 0.8,
    "luxury-suvs": 0.75,
    "luxury-sedans": 1,
    "electric-performance": 0.5,
  },
  sporting: {
    supercars: 0.5,
    hypercars: 0.3,
    "sports-cars": 0.9,
    "grand-tourers": 1,
    "luxury-suvs": 0.35,
    "luxury-sedans": 0.5,
    "electric-performance": 0.55,
  },
  dramatic: {
    supercars: 1,
    hypercars: 1,
    "sports-cars": 0.7,
    "grand-tourers": 0.5,
    "luxury-suvs": 0.4,
    "luxury-sedans": 0.2,
    "electric-performance": 0.35,
  },
};

/** How much a fuel type counts as "modern and electric". */
const MODERN_BY_FUEL: Record<Vehicle["fuelType"], number> = {
  Electric: 1,
  "Plug-in Hybrid": 0.8,
  Hybrid: 0.7,
  "Mild Hybrid": 0.45,
  Petrol: 0.1,
};

function modernFit(): FinderOption["fit"] {
  return (vehicle) => {
    const score = MODERN_BY_FUEL[vehicle.fuelType];
    return {
      score,
      good: score >= 0.8 ? `${vehicle.fuelType} drivetrain` : null,
      bad:
        score <= 0.4
          ? vehicle.fuelType === "Petrol"
            ? "A petrol car, not electrified"
            : `${vehicle.fuelType} drivetrain, only lightly electrified`
          : null,
    };
  };
}

/* ---------- 5. Speed ---------- */

function paceFit(target: number | null): FinderOption["fit"] {
  return (vehicle) => {
    const time = vehicle.zeroToHundred;
    // A listing added in the admin pages may leave the figure empty.
    if (time == null) return { score: 0.4, good: null, bad: null };

    if (target == null) {
      // "Comfort first": a calm car is a better answer than a frantic one.
      return time >= 3.8
        ? {
            score: 1,
            good: `0–100 km/h in ${seconds(time)}: brisk without being extreme`,
            bad: null,
          }
        : { score: 0.6, good: null, bad: null };
    }
    if (time <= target) {
      return {
        score: 1,
        good: `0–100 km/h in ${seconds(time)}, inside your ${seconds(target)} target`,
        bad: null,
      };
    }
    if (time <= target + 0.5) {
      return { score: 0.6, good: null, bad: null };
    }
    return {
      score: 0.2,
      good: null,
      bad: `0–100 km/h takes ${seconds(time)}, slower than your ${seconds(target)} target`,
    };
  };
}

/* ---------- The questions ---------- */

export const FINDER_QUESTIONS: FinderQuestion[] = [
  {
    id: "budget",
    title: "What is your budget?",
    note: "Listing prices are demonstration prices, not offers. Nothing here is for sale.",
    weight: 3,
    options: [
      {
        id: "to-150k",
        label: "Up to $150,000",
        hint: "The entry to the collection",
        fit: budgetFit("to-150k"),
      },
      {
        id: "150k-300k",
        label: "$150,000 to $300,000",
        hint: "The middle of the collection",
        fit: budgetFit("150k-300k"),
      },
      {
        id: "300k-600k",
        label: "$300,000 to $600,000",
        hint: "Rare and special cars",
        fit: budgetFit("300k-600k"),
      },
      {
        id: "over-600k",
        label: "Over $600,000",
        hint: "Hypercars and collectors' cars",
        fit: budgetFit("over-600k"),
      },
      {
        id: "no-limit",
        label: "No limit",
        hint: "Price will not decide it",
        fit: budgetFit("no-limit"),
      },
    ],
  },
  {
    id: "use",
    title: "What will you mostly use it for?",
    note: "Pick the one that matters most.",
    weight: 2,
    options: [
      {
        id: "daily",
        label: "Every day",
        hint: "Commuting, errands, the school run",
        fit: byCategory(
          USE_TABLES.daily,
          (label) => `${label}: usually suits everyday driving`,
          (label) => `${label}: not usually chosen for everyday driving`,
        ),
      },
      {
        id: "tours",
        label: "Long journeys",
        hint: "Weekends away and grand tours",
        fit: byCategory(
          USE_TABLES.tours,
          (label) => `${label}: usually suits long journeys`,
          (label) => `${label}: not usually chosen for long journeys`,
        ),
      },
      {
        id: "track",
        label: "Track days and thrills",
        hint: "Driving for the sake of driving",
        fit: byCategory(
          USE_TABLES.track,
          (label) => `${label}: usually suits track days and thrills`,
          (label) => `${label}: not usually chosen for track days`,
        ),
      },
      {
        id: "driven",
        label: "Being driven in comfort",
        hint: "Arriving in style, rear seat first",
        fit: byCategory(
          USE_TABLES.driven,
          (label) => `${label}: usually suits being driven in comfort`,
          (label) => `${label}: not usually chosen for being driven`,
        ),
      },
    ],
  },
  {
    id: "people",
    title: "How many people will ride with you?",
    note: "The listings do not record seat counts, so the finder reads the body type and the listing text.",
    weight: 2.5,
    options: [
      {
        id: "two",
        label: "Just me, or one passenger",
        hint: "Two seats are enough",
        fit: peopleFit("two"),
      },
      {
        id: "four",
        label: "Three or four of us",
        hint: "Rear seats needed, often",
        fit: peopleFit("four"),
      },
      {
        id: "five",
        label: "Five of us",
        hint: "A full car, with luggage",
        fit: peopleFit("five"),
      },
    ],
  },
  {
    id: "style",
    title: "What character do you want?",
    note: "Judged by the kind of car, not by taste in design.",
    weight: 1.5,
    options: [
      {
        id: "quiet",
        label: "Understated and refined",
        hint: "Quiet luxury that does not shout",
        fit: byCategory(
          STYLE_TABLES.quiet,
          (label) => `${label}: usually understated and refined`,
          (label) => `${label}: not usually understated`,
        ),
      },
      {
        id: "sporting",
        label: "Sporting and elegant",
        hint: "Long bonnet, fast and graceful",
        fit: byCategory(
          STYLE_TABLES.sporting,
          (label) => `${label}: usually sporting and elegant`,
          (label) => `${label}: not usually sporting and elegant`,
        ),
      },
      {
        id: "dramatic",
        label: "Dramatic",
        hint: "Heads must turn",
        fit: byCategory(
          STYLE_TABLES.dramatic,
          (label) => `${label}: usually dramatic`,
          (label) => `${label}: not usually dramatic`,
        ),
      },
      {
        id: "modern",
        label: "Modern and electric",
        hint: "Electric or electrified power",
        fit: modernFit(),
      },
    ],
  },
  {
    id: "pace",
    title: "How fast should it be?",
    note: "Measured by the listing's 0 to 100 km/h time, which is demonstration data.",
    weight: 2,
    options: [
      {
        id: "comfort",
        label: "Comfort first",
        hint: "Speed is not the point",
        fit: paceFit(null),
      },
      {
        id: "quick",
        label: "Quick",
        hint: "100 km/h in 4 seconds or less",
        fit: paceFit(4.0),
      },
      {
        id: "very-quick",
        label: "Very quick",
        hint: "100 km/h in 3.3 seconds or less",
        fit: paceFit(3.3),
      },
      {
        id: "extreme",
        label: "As fast as it gets",
        hint: "100 km/h in 3 seconds or less",
        fit: paceFit(3.0),
      },
    ],
  },
];

/** A short name for each question, for the summary of a visitor's answers. */
export const SHORT_NAMES: Record<QuestionId, string> = {
  budget: "Budget",
  use: "Use",
  people: "Riders",
  style: "Character",
  pace: "Speed",
};

export const QUESTION_IDS = FINDER_QUESTIONS.map((question) => question.id);

export function getQuestion(id: QuestionId) {
  return FINDER_QUESTIONS.find((question) => question.id === id)!;
}

export function getOption(questionId: QuestionId, optionId: string) {
  return getQuestion(questionId).options.find(
    (option) => option.id === optionId,
  );
}

/* ---------- Answers in the web address ---------- */

/** The answers that are valid in a "?budget=...&use=..." address. */
export function readAnswers(search: string | null): Partial<Answers> {
  const params = new URLSearchParams(search ?? "");
  const answers: Partial<Answers> = {};
  for (const question of FINDER_QUESTIONS) {
    const value = params.get(question.id);
    if (value && question.options.some((option) => option.id === value)) {
      answers[question.id] = value;
    }
  }
  return answers;
}

export function isComplete(answers: Partial<Answers>): answers is Answers {
  return QUESTION_IDS.every((id) => answers[id] !== undefined);
}

/** "budget=...&use=..." for the address bar, in question order. */
export function answersToQuery(answers: Answers) {
  const params = new URLSearchParams();
  for (const id of QUESTION_IDS) params.set(id, answers[id]);
  return params.toString();
}
