/*
  Dates as the dashboard shows them.

  Everything is shown to the day, in UTC, so the server and the browser
  always print the same thing.
*/

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const weekdayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "12 Dec 2026", from a date-time such as a row's created_at. */
export function formatDay(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : dayFormat.format(date);
}

/** "Wednesday 9 March 2027", from a calendar date such as "2027-03-09". */
export function formatCalendarDay(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : weekdayFormat.format(date);
}

/** "AR" for "Afnan Ramz"; the first letters of an email when there is no name. */
export function initialsOf(name: string | null, email: string | null) {
  const source = name?.trim() || email || "";
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  const letters = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`;
  return letters.toUpperCase() || "A";
}
