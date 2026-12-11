import { z } from "zod";
import {
  emailField,
  nameField,
  optionalPhoneField,
  phoneField,
} from "@/lib/validation/fields";

/* ---------- Enquiries ---------- */

export const enquirySchema = z.object({
  /** A listing's slug, or "" for a general enquiry. */
  vehicle: z.string().max(120),
  name: nameField,
  email: emailField,
  phone: optionalPhoneField,
  message: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters.")
    .max(2000, "Please keep the message under 2,000 characters."),
});
export type EnquiryValues = z.infer<typeof enquirySchema>;

/* ---------- Test drives ---------- */

/** Times offered for a test drive, as the database stores them. */
export const TEST_DRIVE_TIMES = [
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
] as const;

/** "2027-03-09" for a date, in the calendar the date object was made in. */
export function isoDay(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The first and last day a visitor may ask for.
 *
 * The form starts two days ahead, the server one day ahead: the extra day
 * means a visitor on the far side of the world is never refused for
 * choosing what is, for them, a perfectly good date.
 */
export function testDriveWindow(now = new Date(), leadDays = 2) {
  const first = new Date(now);
  first.setDate(first.getDate() + leadDays);
  const last = new Date(now);
  last.setDate(last.getDate() + 364);
  return { first: isoDay(first), last: isoDay(last) };
}

function isRealDay(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export const testDriveSchema = z.object({
  vehicle: z.string().min(1, "Please choose a vehicle.").max(120),
  date: z
    .string()
    .min(1, "Please choose a date.")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date.")
    .refine(isRealDay, "That date does not exist."),
  time: z.enum(TEST_DRIVE_TIMES, "Please choose a time."),
  name: nameField,
  phone: phoneField,
});
export type TestDriveValues = z.infer<typeof testDriveSchema>;
