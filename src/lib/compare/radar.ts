import type { Vehicle } from "@/types";

/*
  The numbers behind the comparison's radar chart. Plain functions, no React.

  What the chart shows, and why only that:
  - It draws figures every listing can have: power, torque, top speed and how
    quickly the car reaches 100 km/h. They are the listings' demonstration
    figures, not verified ones, and the page says so.
  - Each axis is a share of the best figure among all the cars on AUTOVÉRA, so
    "100%" always means "the best on the site" and a car's shape does not
    change when you swap the car beside it.
  - An axis is drawn only when EVERY compared car has that figure. A listing
    added in the admin pages may leave one empty, and an empty figure is never
    drawn as zero. The chart names what it left out.
  - Size is not here. The listings do not record how big a car is, and only
    four cars have a 3D model with measured dimensions. The 3D view shows
    those at one scale instead.
*/

export type RadarAxisId = "power" | "torque" | "top-speed" | "quickness";

export type RadarAxis = {
  id: RadarAxisId;
  label: string;
  /** What "100%" on this axis means, ready to print. */
  full: string;
  /** How the share is worked out, in one plain sentence. */
  how: string;
};

export type RadarSeries = {
  id: string;
  name: string;
  /** One share between 0 and 1 for each drawn axis, in the order of `axes`. */
  values: number[];
  /** The listing's own figure for each drawn axis, e.g. "640 hp". */
  figures: string[];
};

export type Radar = {
  axes: RadarAxis[];
  series: RadarSeries[];
  /** Axes that were not drawn, and why. */
  left: { label: string; why: string }[];
  /** True when there are enough axes (three) to draw a shape. */
  drawable: boolean;
};

/** Reads a figure; missing, zero or negative figures are "not listed". */
const positive = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

const grouped = (value: number) => Math.round(value).toLocaleString("en-US");

type AxisRule = {
  axis: (best: number) => RadarAxis;
  read: (vehicle: Vehicle) => number | null;
  /** The best figure in a list of figures. */
  best: (values: number[]) => number;
  /** The share (0 to 1) of a figure, given the best one. */
  share: (value: number, best: number) => number;
  text: (value: number) => string;
};

const RULES: AxisRule[] = [
  {
    axis: (best) => ({
      id: "power",
      label: "Power",
      full: `${grouped(best)} hp`,
      how: "The car's power as a share of the most powerful car on AUTOVÉRA.",
    }),
    read: (vehicle) => positive(vehicle.powerHp),
    best: (values) => Math.max(...values),
    share: (value, best) => value / best,
    text: (value) => `${grouped(value)} hp`,
  },
  {
    axis: (best) => ({
      id: "torque",
      label: "Torque",
      full: `${grouped(best)} Nm`,
      how: "The car's torque as a share of the highest torque on AUTOVÉRA.",
    }),
    read: (vehicle) => positive(vehicle.torqueNm),
    best: (values) => Math.max(...values),
    share: (value, best) => value / best,
    text: (value) => `${grouped(value)} Nm`,
  },
  {
    axis: (best) => ({
      id: "top-speed",
      label: "Top speed",
      full: `${grouped(best)} km/h`,
      how: "The car's top speed as a share of the highest top speed on AUTOVÉRA.",
    }),
    read: (vehicle) => positive(vehicle.topSpeedKmh),
    best: (values) => Math.max(...values),
    share: (value, best) => value / best,
    text: (value) => `${grouped(value)} km/h`,
  },
  {
    axis: (best) => ({
      id: "quickness",
      label: "Quickness",
      full: `0–100 km/h in ${best.toFixed(1)} s`,
      how: "The quickest 0–100 km/h time on AUTOVÉRA divided by the car's own time, so a car twice as slow scores half.",
    }),
    read: (vehicle) => positive(vehicle.zeroToHundred),
    // For a time, the best is the smallest.
    best: (values) => Math.min(...values),
    share: (value, best) => best / value,
    text: (value) => `${value.toFixed(1)} s`,
  },
];

/**
 * The radar for the chosen cars. `catalogue` is every car on the site: it
 * fixes what "the best" is, so a car's shape does not depend on its neighbours.
 */
export function buildRadar(
  chosen: readonly Vehicle[],
  catalogue: readonly Vehicle[],
): Radar {
  const everyone = [...catalogue];
  // A chosen car is always part of the catalogue it is measured against.
  for (const vehicle of chosen) {
    if (!everyone.some((other) => other.id === vehicle.id)) {
      everyone.push(vehicle);
    }
  }

  const axes: RadarAxis[] = [];
  const left: Radar["left"] = [];
  const columns: { share: number; text: string }[][] = chosen.map(() => []);

  for (const rule of RULES) {
    const all = everyone
      .map(rule.read)
      .filter((value): value is number => value !== null);
    const readings = chosen.map(rule.read);
    const probe = rule.axis(all.length ? rule.best(all) : 1);

    if (all.length === 0) {
      left.push({ label: probe.label, why: "no car on AUTOVÉRA lists it" });
      continue;
    }
    const missing = chosen.filter((_, index) => readings[index] === null);
    if (missing.length > 0) {
      left.push({
        label: probe.label,
        why: `${missing.map((v) => `${v.brand} ${v.model}`).join(" and ")} ${missing.length === 1 ? "has" : "have"} no figure listed`,
      });
      continue;
    }

    const best = rule.best(all);
    axes.push(rule.axis(best));
    readings.forEach((value, index) => {
      // `value` is never null here: every missing figure skipped the axis.
      const figure = value as number;
      columns[index].push({
        share: Math.min(1, Math.max(0, rule.share(figure, best))),
        text: rule.text(figure),
      });
    });
  }

  return {
    axes,
    series: chosen.map((vehicle, index) => ({
      id: vehicle.id,
      name: `${vehicle.brand} ${vehicle.model}`,
      values: columns[index].map((column) => column.share),
      figures: columns[index].map((column) => column.text),
    })),
    left,
    drawable: axes.length >= 3 && chosen.length >= 2,
  };
}
