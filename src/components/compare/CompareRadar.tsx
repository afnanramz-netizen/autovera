import type { Radar } from "@/lib/compare/radar";

/*
  The radar chart of the comparison: one shape per car over the figures every
  car has (power, torque, top speed, quickness). See src/lib/compare/radar.ts
  for what each axis means and why size is not one of them.

  A chart is not enough on its own, so it comes with its numbers: the picture
  has a text description for screen readers, and "Show the figures behind the
  chart" opens a table. Cars differ by colour, by line style and by the shape
  of their corner marks, so the chart does not rely on colour alone.
*/

const WIDTH = 460;
const HEIGHT = 340;
const CENTRE = { x: 230, y: 168 };
const RADIUS = 122;
const RINGS = [0.25, 0.5, 0.75, 1];

/** Gold first, so a single car wears the site's colour. */
const STYLES = [
  { color: "#c6a66b", dash: undefined, mark: "circle" },
  { color: "#6fb1e6", dash: "7 4", mark: "square" },
  { color: "#e58f6f", dash: "2 4", mark: "triangle" },
] as const;

const point = (index: number, count: number, share: number) => {
  // Start at the top and go clockwise.
  const angle = -Math.PI / 2 + (index / count) * Math.PI * 2;
  return {
    x: CENTRE.x + Math.cos(angle) * RADIUS * share,
    y: CENTRE.y + Math.sin(angle) * RADIUS * share,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
  };
};

const path = (points: { x: number; y: number }[]) =>
  `${points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")}Z`;

function Mark({
  kind,
  x,
  y,
  color,
}: {
  kind: (typeof STYLES)[number]["mark"];
  x: number;
  y: number;
  color: string;
}) {
  const common = { fill: color, stroke: "#08090b", strokeWidth: 1.5 };
  if (kind === "circle") return <circle cx={x} cy={y} r={4.5} {...common} />;
  if (kind === "square") {
    return <rect x={x - 4} y={y - 4} width={8} height={8} {...common} />;
  }
  return (
    <path
      d={`M${x},${y - 5.5} L${x + 5},${y + 4} L${x - 5},${y + 4}Z`}
      {...common}
    />
  );
}

/** The corner mark as a small picture, for the legend. */
function LegendMark({ index }: { index: number }) {
  const style = STYLES[index % STYLES.length];
  return (
    <svg
      width="32"
      height="14"
      viewBox="0 0 32 14"
      aria-hidden
      className="shrink-0"
    >
      <line
        x1="0"
        x2="32"
        y1="7"
        y2="7"
        stroke={style.color}
        strokeWidth="2"
        strokeDasharray={style.dash}
      />
      <Mark kind={style.mark} x={16} y={7} color={style.color} />
    </svg>
  );
}

export function CompareRadar({ radar }: { radar: Radar }) {
  const count = radar.axes.length;
  const summary = radar.series
    .map(
      (series) =>
        `${series.name}: ${radar.axes
          .map(
            (axis, index) =>
              `${axis.label} ${series.figures[index]} (${Math.round(series.values[index] * 100)}%)`,
          )
          .join(", ")}`,
    )
    .join(". ");

  return (
    <div>
      <ul
        className="flex flex-wrap gap-x-7 gap-y-3"
        aria-label="Key to the chart"
      >
        {radar.series.map((series, index) => (
          <li
            key={series.id}
            className="text-ivory flex items-center gap-3 text-sm"
          >
            <LegendMark index={index} />
            {series.name}
          </li>
        ))}
      </ul>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-labelledby="compare-radar-title compare-radar-desc"
        className="mx-auto mt-4 h-auto w-full max-w-2xl"
      >
        <title id="compare-radar-title">
          Radar chart of{" "}
          {radar.axes.map((axis) => axis.label.toLowerCase()).join(", ")}
        </title>
        <desc id="compare-radar-desc">
          Each corner is one figure, as a share of the best on AUTOVÉRA.{" "}
          {summary}.
        </desc>

        {/* Rings and spokes. */}
        {RINGS.map((share) => (
          <path
            key={share}
            d={path(radar.axes.map((_, index) => point(index, count, share)))}
            fill="none"
            stroke="#f5f5f2"
            strokeOpacity={share === 1 ? 0.28 : 0.12}
            strokeWidth={1}
          />
        ))}
        {radar.axes.map((axis, index) => {
          const end = point(index, count, 1);
          return (
            <line
              key={axis.id}
              x1={CENTRE.x}
              y1={CENTRE.y}
              x2={end.x}
              y2={end.y}
              stroke="#f5f5f2"
              strokeOpacity={0.12}
            />
          );
        })}
        {[0.5, 1].map((share) => (
          <text
            key={share}
            x={CENTRE.x + 5}
            y={CENTRE.y - RADIUS * share + 12}
            fill="#9299a3"
            fontSize="12"
          >
            {share * 100}%
          </text>
        ))}

        {/* One shape per car. The first is drawn last, on top. */}
        {[...radar.series].reverse().map((series) => {
          const index = radar.series.indexOf(series);
          const style = STYLES[index % STYLES.length];
          const corners = series.values.map((share, axis) =>
            point(axis, count, share),
          );
          return (
            <g key={series.id}>
              <path
                d={path(corners)}
                fill={style.color}
                fillOpacity={0.13}
                stroke={style.color}
                strokeWidth={2}
                strokeDasharray={style.dash}
                strokeLinejoin="round"
              />
              {corners.map((corner, axis) => (
                <Mark
                  key={axis}
                  kind={style.mark}
                  x={corner.x}
                  y={corner.y}
                  color={style.color}
                />
              ))}
            </g>
          );
        })}

        {/* Axis names, outside the outer ring. */}
        {radar.axes.map((axis, index) => {
          const spot = point(index, count, 1);
          const anchor =
            Math.abs(spot.cos) < 0.25
              ? "middle"
              : spot.cos > 0
                ? "start"
                : "end";
          return (
            <text
              key={axis.id}
              x={spot.x + spot.cos * 14}
              y={
                spot.y +
                spot.sin * 14 +
                (spot.sin > 0.5 ? 10 : spot.sin < -0.5 ? -2 : 4)
              }
              textAnchor={anchor}
              fill="#f5f5f2"
              fontSize="14"
            >
              {axis.label}
            </text>
          );
        })}
      </svg>

      <p className="text-muted mt-2 text-xs leading-relaxed">
        The outer ring is the best figure on AUTOVÉRA:{" "}
        {radar.axes.map((axis) => `${axis.label} ${axis.full}`).join(", ")}.
        Inner rings are 25, 50 and 75% of it. Quickness is the quickest 0–100
        km/h time on the site divided by the car&apos;s own time.
      </p>

      <details className="border-ivory/10 mt-5 border-t pt-4">
        <summary className="tracking-luxe text-silver hover:text-gold flex min-h-8 cursor-pointer items-center text-[0.65rem] font-semibold uppercase transition-colors duration-300">
          Show the figures behind the chart
        </summary>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[22rem] text-left text-sm">
            <caption className="sr-only">
              Each car&apos;s figures and their share of the best on AUTOVÉRA
            </caption>
            <thead>
              <tr className="text-muted border-ivory/10 border-b text-xs">
                <th scope="col" className="py-2 pr-4 font-normal">
                  Figure
                </th>
                {radar.series.map((series) => (
                  <th
                    key={series.id}
                    scope="col"
                    className="py-2 pr-4 font-normal"
                  >
                    {series.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {radar.axes.map((axis, index) => (
                <tr key={axis.id} className="border-ivory/10 border-b">
                  <th
                    scope="row"
                    className="text-ivory py-2.5 pr-4 font-normal"
                  >
                    {axis.label}
                  </th>
                  {radar.series.map((series) => (
                    <td key={series.id} className="text-silver py-2.5 pr-4">
                      {series.figures[index]}{" "}
                      <span className="text-muted">
                        · {Math.round(series.values[index] * 100)}%
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {radar.left.length > 0 && (
        <p className="text-muted mt-4 text-xs leading-relaxed">
          Not on the chart:{" "}
          {radar.left.map((item) => `${item.label} (${item.why})`).join("; ")}.
          A missing figure is left out, never drawn as zero.
        </p>
      )}
      <p className="text-muted mt-4 text-xs leading-relaxed">
        Size is not on the chart: the listings do not record how big a car is.
        The 3D view below draws the cars that have a model at one scale instead.
      </p>
    </div>
  );
}
