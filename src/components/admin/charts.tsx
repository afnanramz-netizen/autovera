import { bucketLabel, type Bucket } from "@/lib/admin/series";
import type { SeriesPoint } from "@/lib/admin/types";
import { formatNumber } from "@/lib/admin/format";
import { cn } from "@/lib/utils";

/*
  The administrator's charts, drawn by hand as SVG.

  They are plain server components: no chart library, no JavaScript sent to
  the browser. They draw only the numbers they are given, which come from
  the database. Hovering a point or a bar shows its value (a native tooltip),
  and every chart carries a text description for screen readers.
*/

export const PALETTE = {
  gold: "#c6a66b",
  goldSoft: "#d9c08f",
  silver: "#c5cbd3",
  steel: "#7d8590",
  wine: "#a35f5f",
  grid: "rgba(245,245,242,0.07)",
  axis: "#9299a3",
} as const;

/** A round number at or above the largest value, for the top of an axis. */
export function niceMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (value <= step * magnitude) return step * magnitude;
  }
  return 10 * magnitude;
}

/* ---------- Lines and areas ---------- */

export type Line = {
  name: string;
  color: string;
  points: SeriesPoint[];
};

/**
 * One or more series over the same days, as lines with a soft fill.
 * `id` keeps the gradients of two charts on one page apart.
 */
export function AreaChart({
  id,
  lines,
  bucket,
  height = 240,
  description,
}: {
  id: string;
  lines: Line[];
  bucket: Bucket;
  height?: number;
  description: string;
}) {
  const width = 640;
  const pad = { left: 34, right: 10, top: 14, bottom: 26 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const length = Math.max(1, ...lines.map((line) => line.points.length));
  const top = niceMax(
    Math.max(0, ...lines.flatMap((line) => line.points.map((p) => p.n))),
  );
  const x = (index: number) =>
    pad.left + (length === 1 ? innerW / 2 : (index / (length - 1)) * innerW);
  const y = (value: number) => pad.top + innerH - (value / top) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(
    (share) => Math.round(top * share * 100) / 100,
  );
  const everyLabel = Math.max(1, Math.ceil(length / 6));
  const labelled = lines[0]?.points ?? [];

  return (
    <figure>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={description}
        className="h-auto w-full"
      >
        <defs>
          {lines.map((line, index) => (
            <linearGradient
              key={line.name}
              id={`${id}-fill-${index}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={line.color} stopOpacity={0.32} />
              <stop offset="100%" stopColor={line.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke={PALETTE.grid}
              strokeDasharray={tick === 0 ? undefined : "2 4"}
            />
            <text
              x={pad.left - 8}
              y={y(tick) + 3.5}
              textAnchor="end"
              fontSize="10"
              fill={PALETTE.axis}
            >
              {formatNumber(tick)}
            </text>
          </g>
        ))}

        {labelled.map((point, index) =>
          index % everyLabel === 0 || index === length - 1 ? (
            <text
              key={point.day}
              x={x(index)}
              y={height - 7}
              textAnchor={
                index === 0 ? "start" : index === length - 1 ? "end" : "middle"
              }
              fontSize="10"
              fill={PALETTE.axis}
            >
              {bucketLabel(point.day, bucket)}
            </text>
          ) : null,
        )}

        {lines.map((line, lineIndex) => {
          if (line.points.length === 0) return null;
          const path = line.points
            .map(
              (point, index) =>
                `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(point.n).toFixed(1)}`,
            )
            .join(" ");
          const area = `${path} L${x(line.points.length - 1).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z`;
          return (
            <g key={line.name}>
              <path d={area} fill={`url(#${id}-fill-${lineIndex})`} />
              <path
                d={path}
                fill="none"
                stroke={line.color}
                strokeWidth={1.8}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Hover columns: each shows the day's values. */}
        {labelled.map((point, index) => {
          const step = length === 1 ? innerW : innerW / (length - 1);
          return (
            <g key={point.day} className="group">
              <rect
                x={x(index) - step / 2}
                y={pad.top}
                width={step}
                height={innerH}
                className="fill-transparent transition-colors group-hover:fill-[rgba(198,166,107,0.07)]"
              />
              {lines.map((line) => (
                <circle
                  key={line.name}
                  cx={x(index)}
                  cy={y(line.points[index]?.n ?? 0)}
                  r={3.2}
                  fill={line.color}
                  stroke="#111317"
                  strokeWidth={1.5}
                  className="opacity-0 transition-opacity group-hover:opacity-100"
                />
              ))}
              <title>
                {`${bucketLabel(point.day, bucket)}${lines
                  .map(
                    (line) =>
                      ` · ${line.name}: ${formatNumber(line.points[index]?.n ?? 0)}`,
                  )
                  .join("")}`}
              </title>
            </g>
          );
        })}
      </svg>
      {lines.length > 1 && (
        <figcaption className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {lines.map((line) => (
            <span
              key={line.name}
              className="text-silver flex items-center gap-2 text-xs"
            >
              <span
                aria-hidden
                className="h-0.5 w-5"
                style={{ background: line.color }}
              />
              {line.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

/* ---------- Bars ---------- */

/** One series as bars, the highest in gold. */
export function BarChart({
  points,
  bucket,
  noun,
  height = 220,
  description,
}: {
  points: SeriesPoint[];
  bucket: Bucket;
  /** "enquiries" — used in the tooltips. */
  noun: string;
  height?: number;
  description: string;
}) {
  const width = 640;
  const pad = { left: 34, right: 10, top: 22, bottom: 26 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const top = niceMax(Math.max(0, ...points.map((point) => point.n)));
  const slot = innerW / Math.max(1, points.length);
  const barW = Math.min(36, slot * 0.58);
  const peak = points.reduce(
    (best, point, index) => (point.n > (points[best]?.n ?? 0) ? index : best),
    0,
  );
  const peakValue = points[peak]?.n ?? 0;
  const y = (value: number) => pad.top + innerH - (value / top) * innerH;
  const everyLabel = Math.max(1, Math.ceil(points.length / 8));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={description}
      className="h-auto w-full"
    >
      <defs>
        <linearGradient id="bar-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e3cd9f" />
          <stop offset="100%" stopColor="#a8884f" />
        </linearGradient>
        <linearGradient id="bar-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(197,203,211,0.30)" />
          <stop offset="100%" stopColor="rgba(197,203,211,0.04)" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((share) => (
        <g key={share}>
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={y(top * share)}
            y2={y(top * share)}
            stroke={PALETTE.grid}
            strokeDasharray={share === 0 ? undefined : "2 4"}
          />
          <text
            x={pad.left - 8}
            y={y(top * share) + 3.5}
            textAnchor="end"
            fontSize="10"
            fill={PALETTE.axis}
          >
            {formatNumber(Math.round(top * share * 100) / 100)}
          </text>
        </g>
      ))}
      {points.map((point, index) => {
        const cx = pad.left + slot * index + slot / 2;
        const isPeak = index === peak && peakValue > 0;
        const barH = Math.max(
          point.n > 0 ? 2 : 0,
          innerH - (y(point.n) - pad.top),
        );
        return (
          <g key={point.day} className="group">
            <rect
              x={cx - slot / 2}
              y={pad.top}
              width={slot}
              height={innerH}
              className="fill-transparent group-hover:fill-[rgba(198,166,107,0.06)]"
            />
            <rect
              x={cx - barW / 2}
              y={pad.top + innerH - barH}
              width={barW}
              height={barH}
              rx={1}
              fill={isPeak ? "url(#bar-gold)" : "url(#bar-steel)"}
              className={cn(!isPeak && "group-hover:brightness-150")}
            />
            {isPeak && (
              <text
                x={cx}
                y={pad.top + innerH - barH - 7}
                textAnchor="middle"
                fontSize="11"
                fontWeight={600}
                fill={PALETTE.goldSoft}
              >
                {formatNumber(point.n)}
              </text>
            )}
            {index % everyLabel === 0 && (
              <text
                x={cx}
                y={height - 7}
                textAnchor="middle"
                fontSize="10"
                fill={PALETTE.axis}
              >
                {bucketLabel(point.day, bucket)}
              </text>
            )}
            <title>{`${bucketLabel(point.day, bucket)} · ${formatNumber(point.n)} ${noun}`}</title>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Ring ---------- */

export type RingSlice = { label: string; value: number; color: string };

/** Parts of a whole as a ring, with the total in the middle. */
export function Ring({
  slices,
  centre,
  caption,
  description,
}: {
  slices: RingSlice[];
  centre: string;
  caption: string;
  description: string;
}) {
  const size = 180;
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={description}
        className="size-44 shrink-0"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={PALETTE.grid}
          strokeWidth={16}
        />
        {total > 0 &&
          slices.map((slice) => {
            if (slice.value === 0) return null;
            const length = (slice.value / total) * circumference;
            const gap = slices.filter((s) => s.value > 0).length > 1 ? 2 : 0;
            const node = (
              <circle
                key={slice.label}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth={16}
                strokeDasharray={`${Math.max(0, length - gap)} ${circumference - Math.max(0, length - gap)}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              >
                <title>{`${slice.label}: ${formatNumber(slice.value)}`}</title>
              </circle>
            );
            offset += length;
            return node;
          })}
        <text
          x={size / 2}
          y={size / 2 + 4}
          textAnchor="middle"
          fontSize="34"
          fontFamily="var(--font-cormorant), serif"
          fill="#f5f5f2"
        >
          {centre}
        </text>
        <text
          x={size / 2}
          y={size / 2 + 24}
          textAnchor="middle"
          fontSize="8.5"
          letterSpacing="1.6"
          fill={PALETTE.axis}
        >
          {caption.toUpperCase()}
        </text>
      </svg>
      <ul className="w-full space-y-2.5 text-sm">
        {slices.map((slice) => (
          <li
            key={slice.label}
            className="flex items-center justify-between gap-6"
          >
            <span className="text-silver flex items-center gap-3">
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: slice.color }}
              />
              {slice.label}
            </span>
            <span className="text-ivory tabular-nums">
              {formatNumber(slice.value)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- Ranked bars ---------- */

export type Ranked = {
  label: string;
  note?: string;
  value: number;
  href?: string;
};

/** A short ranking: a name, a bar and a number. Plain HTML, fully readable. */
export function RankedBars({
  rows,
  noun,
  empty,
}: {
  rows: Ranked[];
  noun: string;
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="text-muted py-6 text-sm leading-relaxed">{empty}</p>;
  }
  const max = Math.max(...rows.map((row) => row.value));
  return (
    <ol className="space-y-4">
      {rows.map((row, index) => (
        <li key={`${row.label}-${index}`}>
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-ivory min-w-0 truncate text-sm">
              <span className="text-gold mr-3 font-serif text-base tabular-nums">
                {index + 1}
              </span>
              {row.label}
              {row.note && (
                <span className="text-muted ml-2 text-xs">{row.note}</span>
              )}
            </p>
            <p className="text-silver shrink-0 text-xs tabular-nums">
              {formatNumber(row.value)} {noun}
            </p>
          </div>
          <div
            role="presentation"
            className="bg-ivory/[0.06] mt-2 h-1 w-full overflow-hidden"
          >
            <div
              className="h-full bg-gradient-to-r from-[#a8884f] to-[#e3cd9f]"
              style={{ width: `${Math.max(3, (row.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ---------- Bubbles ---------- */

type Circle = { label: string; value: number; r: number; x: number; y: number };

/** Places circles of different sizes close together, without overlap. */
function pack(
  items: { label: string; value: number }[],
  width: number,
  height: number,
) {
  const biggest = Math.max(...items.map((item) => item.value));
  const reach = Math.min(width, height) * 0.34;
  const circles: Circle[] = items
    .map((item) => ({
      ...item,
      r: Math.max(16, reach * Math.sqrt(item.value / biggest)),
      x: 0,
      y: 0,
    }))
    .sort((a, b) => b.r - a.r || a.label.localeCompare(b.label));

  const placed: Circle[] = [];
  for (const circle of circles) {
    if (placed.length > 0) {
      for (let step = 1; step < 6000; step += 1) {
        const angle = step * 0.5;
        const distance = 3 + step * 0.55;
        circle.x = Math.cos(angle) * distance * 1.25;
        circle.y = Math.sin(angle) * distance;
        if (
          placed.every(
            (other) =>
              Math.hypot(other.x - circle.x, other.y - circle.y) >=
              other.r + circle.r + 3,
          )
        ) {
          break;
        }
      }
    }
    placed.push(circle);
  }

  const minX = Math.min(...placed.map((c) => c.x - c.r));
  const maxX = Math.max(...placed.map((c) => c.x + c.r));
  const minY = Math.min(...placed.map((c) => c.y - c.r));
  const maxY = Math.max(...placed.map((c) => c.y + c.r));
  const scale =
    Math.min(width / (maxX - minX), height / (maxY - minY), 1.6) * 0.96;
  const shiftX = width / 2 - ((minX + maxX) / 2) * scale;
  const shiftY = height / 2 - ((minY + maxY) / 2) * scale;
  return placed.map((c) => ({
    ...c,
    x: c.x * scale + shiftX,
    y: c.y * scale + shiftY,
    r: c.r * scale,
  }));
}

const BUBBLE_FILLS = [
  "#c6a66b",
  "#d9c08f",
  "#8e7a52",
  "#c5cbd3",
  "#7d8590",
  "#a8884f",
];

/** How many listings each brand has, as bubbles whose area is the count. */
export function Bubbles({
  items,
  noun,
  description,
}: {
  items: { label: string; value: number }[];
  noun: string;
  description: string;
}) {
  const shown = items.filter((item) => item.value > 0);
  if (shown.length === 0) return null;
  const width = 520;
  const height = 300;
  const circles = pack(shown, width, height);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={description}
      className="h-auto w-full"
    >
      {circles.map((circle, index) => {
        const fill = BUBBLE_FILLS[index % BUBBLE_FILLS.length];
        const dark =
          fill === "#c5cbd3" || fill === "#d9c08f" || fill === "#c6a66b";
        return (
          <g key={circle.label} className="group">
            <circle
              cx={circle.x}
              cy={circle.y}
              r={circle.r}
              fill={fill}
              fillOpacity={0.88}
              stroke="rgba(8,9,11,0.5)"
              strokeWidth={1.5}
              className="group-hover:fill-opacity-100 transition-[fill-opacity]"
            />
            {circle.r > 26 && (
              <>
                <text
                  x={circle.x}
                  y={circle.y - (circle.r > 38 ? 2 : -3)}
                  textAnchor="middle"
                  fontSize={Math.min(13, circle.r / 3.4)}
                  fontWeight={600}
                  fill={dark ? "#08090b" : "#f5f5f2"}
                >
                  {circle.label.length > 11 && circle.r < 44
                    ? `${circle.label.slice(0, 10)}…`
                    : circle.label}
                </text>
                {circle.r > 38 && (
                  <text
                    x={circle.x}
                    y={circle.y + 14}
                    textAnchor="middle"
                    fontSize="11"
                    fill={dark ? "rgba(8,9,11,0.7)" : "rgba(245,245,242,0.75)"}
                  >
                    {formatNumber(circle.value)}
                  </text>
                )}
              </>
            )}
            <title>{`${circle.label}: ${formatNumber(circle.value)} ${noun}`}</title>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- Sparkline ---------- */

/** A tiny trend line for a card. */
export function Sparkline({
  id,
  points,
  label,
}: {
  id: string;
  points: number[];
  label: string;
}) {
  const width = 120;
  const height = 38;
  if (points.length < 2) return null;
  const max = Math.max(1, ...points);
  const x = (index: number) => (index / (points.length - 1)) * width;
  const y = (value: number) => height - 3 - (value / max) * (height - 8);
  const path = points
    .map(
      (value, index) =>
        `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className="h-9 w-28"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={PALETTE.gold} stopOpacity={0.4} />
          <stop offset="100%" stopColor={PALETTE.gold} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path
        d={`${path} L${width} ${height} L0 ${height} Z`}
        fill={`url(#${id})`}
      />
      <path
        d={path}
        fill="none"
        stroke={PALETTE.gold}
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
