import { MONTHS, WEEKDAYS } from "@/lib/admin/series";

/*
  Numbers and dates as the administrator's pages show them.

  Numbers use one fixed locale; dates are written out by hand, in UTC, from
  fixed month and weekday names. The server and the browser therefore always
  print the same thing (a difference would be a hydration error).
*/

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const plain = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
/** "$241,300" — an illustrative demo price, never an offer of sale. */
export const formatPrice = (value: number) => money.format(value);
export const formatNumber = (value: number) => plain.format(value);
export const formatCompact = (value: number) => compact.format(value);

const two = (n: number) => String(n).padStart(2, "0");

/** "12 Dec 2026, 14:05 UTC" */
export function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}, ${two(date.getUTCHours())}:${two(date.getUTCMinutes())} UTC`;
}

/** "12 Dec 2026" */
export function formatDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "Tue 9 Mar 2027", from a calendar date such as "2027-03-09". */
export function formatCalendar(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "3 enquiries", "1 enquiry". */
export const count = (n: number, one: string, many = `${one}s`) =>
  `${formatNumber(n)} ${n === 1 ? one : many}`;
