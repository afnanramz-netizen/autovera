import type { SeriesPoint } from "@/lib/admin/types";

/*
  Charts of "how many per week" need a point for every week, including the
  quiet ones. The database only returns the weeks in which something
  happened; these helpers add the rest as zero. Pure arithmetic on dates,
  all in UTC, so the server and the browser agree.
*/

export type Bucket = "day" | "week" | "month";

const DAY = 24 * 60 * 60 * 1000;

const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const asDay = (date: Date) => date.toISOString().slice(0, 10);

/** The first day of the bucket that contains `date` (Monday for a week). */
export function bucketStart(date: Date, bucket: Bucket) {
  const start = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  if (bucket === "week") {
    const sinceMonday = (start.getUTCDay() + 6) % 7;
    start.setUTCDate(start.getUTCDate() - sinceMonday);
  } else if (bucket === "month") {
    start.setUTCDate(1);
  }
  return start;
}

function nextBucket(date: Date, bucket: Bucket) {
  const next = new Date(date);
  if (bucket === "day") next.setUTCDate(next.getUTCDate() + 1);
  else if (bucket === "week") next.setUTCDate(next.getUTCDate() + 7);
  else next.setUTCMonth(next.getUTCMonth() + 1);
  return next;
}

/** The day to start counting from for a range, and how to group it. */
export function rangeWindow(
  range: "30d" | "90d" | "12m" | "all",
  now = new Date(),
): { since: Date | null; bucket: Bucket } {
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  if (range === "30d")
    return { since: new Date(+today - 29 * DAY), bucket: "day" };
  if (range === "90d")
    return { since: new Date(+today - 89 * DAY), bucket: "week" };
  if (range === "12m") {
    const since = new Date(today);
    since.setUTCFullYear(since.getUTCFullYear() - 1);
    since.setUTCDate(since.getUTCDate() + 1);
    return { since, bucket: "month" };
  }
  return { since: null, bucket: "month" };
}

/**
 * Every bucket from `since` to now, with the counts the database gave and
 * zero for the rest. With no `since` (all time) the series starts at its
 * first point and runs to the current bucket.
 */
export function fillSeries(
  points: SeriesPoint[],
  since: Date | null,
  bucket: Bucket,
  now = new Date(),
): SeriesPoint[] {
  const counts = new Map<string, number>();
  for (const point of points) {
    counts.set(point.day, (counts.get(point.day) ?? 0) + point.n);
  }

  const last = bucketStart(now, bucket);
  let cursor: Date;
  if (since) {
    cursor = bucketStart(since, bucket);
  } else if (points.length > 0) {
    cursor = asDate(points.map((point) => point.day).sort()[0]);
  } else {
    cursor = last;
  }

  const filled: SeriesPoint[] = [];
  // A hard stop, in case of a bad date.
  for (let guard = 0; cursor <= last && guard < 800; guard += 1) {
    const day = asDay(cursor);
    filled.push({ day, n: counts.get(day) ?? 0 });
    cursor = nextBucket(cursor, bucket);
  }
  return filled;
}

export const sum = (points: SeriesPoint[]) =>
  points.reduce((total, point) => total + point.n, 0);

/*
  Month and weekday names are written out here rather than taken from the
  browser's Intl: different versions of its locale data spell "Sep" as
  "Sept" and so on, and a difference between the server's page and the
  browser's would be a hydration error.
*/
export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
export const WEEKDAYS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

/** "3 Mar", or "Mar 26" for a month, from a bucket's first day. */
export function bucketLabel(day: string, bucket: Bucket) {
  const date = asDate(day);
  if (Number.isNaN(date.getTime())) return day;
  const month = MONTHS[date.getUTCMonth()];
  return bucket === "month"
    ? `${month} ${String(date.getUTCFullYear()).slice(2)}`
    : `${date.getUTCDate()} ${month}`;
}
