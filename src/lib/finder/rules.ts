import { getCategory } from "@/lib/data/demo";
import {
  FINDER_QUESTIONS,
  getOption,
  type Answers,
  type QuestionId,
} from "@/lib/finder/questions";
import type { Vehicle } from "@/types";

/*
  How the Car Finder ranks the cars.

  For each car, each of the five answers gives a fit from 0 to 1 (see
  questions.ts). The car's total is the weighted average of the five. That is
  all: no AI, no hidden ranking, and the same answers always give the same
  list.

  Two answers are must-haves: the budget and the seats. A car that is far
  over the budget, or that has no rear seats for a passenger who needs one,
  is held below "Good match" however well it does on the other three.
*/

export type MatchLabel = "Strong match" | "Good match" | "Partial match";

export type Criterion = {
  id: QuestionId;
  weight: number;
  score: number;
  good: string | null;
  bad: string | null;
};

export type Match = {
  vehicle: Vehicle;
  /** 0 to 1. Used for the order, not shown as a percentage. */
  total: number;
  label: MatchLabel;
  /** What speaks for the car, strongest first. */
  reasons: string[];
  /** What speaks against it, strongest first. */
  cautions: string[];
  criteria: Criterion[];
};

/** A total at or above this is a "Strong match". */
export const STRONG_FROM = 0.82;
/** A total at or above this is a "Good match". */
export const GOOD_FROM = 0.68;
/** The most a car can score when it misses a must-have. */
export const MUST_HAVE_CAP = 0.55;

const MAX_REASONS = 4;
const MAX_CAUTIONS = 3;

export function matchLabel(total: number): MatchLabel {
  if (total >= STRONG_FROM) return "Strong match";
  if (total >= GOOD_FROM) return "Good match";
  return "Partial match";
}

/** Rates one car against all five answers. */
export function scoreVehicle(vehicle: Vehicle, answers: Answers): Match {
  const categoryLabel = getCategory(vehicle.category).label;

  const criteria: Criterion[] = FINDER_QUESTIONS.map((question) => {
    const option = getOption(question.id, answers[question.id]);
    const fit = option
      ? option.fit(vehicle, categoryLabel)
      : { score: 0.5, good: null, bad: null };
    return { id: question.id, weight: question.weight, ...fit };
  });

  const weights = criteria.reduce((sum, item) => sum + item.weight, 0);
  let total =
    criteria.reduce((sum, item) => sum + item.weight * item.score, 0) / weights;

  const budget = criteria.find((item) => item.id === "budget");
  const people = criteria.find((item) => item.id === "people");
  if ((budget && budget.score === 0) || (people && people.score <= 0.05)) {
    total = Math.min(total, MUST_HAVE_CAP);
  }

  const byWeight = (a: Criterion, b: Criterion) => b.weight - a.weight;
  const reasons = criteria
    .filter((item) => item.score >= 0.8 && item.good)
    .sort(byWeight)
    .map((item) => item.good!)
    .slice(0, MAX_REASONS);
  const cautions = criteria
    .filter((item) => item.score <= 0.4 && item.bad)
    .sort(byWeight)
    .map((item) => item.bad!)
    .slice(0, MAX_CAUTIONS);

  return {
    vehicle,
    total,
    label: matchLabel(total),
    reasons,
    cautions,
    criteria,
  };
}

/** How many cars the finder suggests. */
export const SHORTLIST_SIZE = 5;

/**
 * The best cars for these answers, best first. Cars already sold are left
 * out. Equal totals are ordered by price (lowest first) and then by name, so
 * the order never changes between visits.
 */
export function rankVehicles(
  vehicles: Vehicle[],
  answers: Answers,
  limit = SHORTLIST_SIZE,
): Match[] {
  return vehicles
    .filter((vehicle) => vehicle.availability !== "Sold")
    .map((vehicle) => scoreVehicle(vehicle, answers))
    .sort(
      (a, b) =>
        b.total - a.total ||
        a.vehicle.price - b.vehicle.price ||
        a.vehicle.slug.localeCompare(b.vehicle.slug),
    )
    .slice(0, limit);
}
