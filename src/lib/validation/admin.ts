import { z } from "zod";
import { pageNumber } from "@/lib/validation/dashboard";

/*
  The rules for everything an administrator sends: the vehicle form, the
  buttons on an enquiry or a request, the preferences, and the filters in
  the address bar of every list.

  As everywhere else they run twice, in the browser for a quick answer and
  again on the server, which is the check that counts. They match the
  database's own constraints (supabase/migrations), so a value that passes
  here is one the database accepts.

  Numbers are typed into boxes, so the form keeps them as text and the
  server turns them into numbers after they have been checked
  (src/lib/admin/vehicle-form.ts).
*/

/* ---------- The words the database knows ---------- */

export const CATEGORIES = [
  { value: "supercars", label: "Supercars" },
  { value: "hypercars", label: "Hypercars" },
  { value: "sports-cars", label: "Sports cars" },
  { value: "grand-tourers", label: "Grand tourers" },
  { value: "luxury-suvs", label: "Luxury SUVs" },
  { value: "luxury-sedans", label: "Luxury sedans" },
  { value: "electric-performance", label: "Electric performance" },
] as const;
export const CATEGORY_VALUES = CATEGORIES.map((item) => item.value) as [
  (typeof CATEGORIES)[number]["value"],
  ...(typeof CATEGORIES)[number]["value"][],
];

export const BODY_TYPES = ["Coupe", "Convertible", "Sedan", "SUV"] as const;
export const FUEL_TYPES = [
  "Petrol",
  "Mild Hybrid",
  "Hybrid",
  "Plug-in Hybrid",
  "Electric",
] as const;
export const TRANSMISSIONS = [
  "Dual-Clutch",
  "Automatic",
  "Automated Manual",
] as const;
export const AVAILABILITIES = [
  "Available",
  "Reserved",
  "Arriving Soon",
  "Sold",
] as const;

export const ENQUIRY_STATUSES = [
  "new",
  "in_progress",
  "answered",
  "closed",
] as const;
export const BOOKING_STATUSES = [
  "pending",
  "confirmed",
  "completed",
  "cancelled",
] as const;
export const ADMIN_ACTIONS = [
  "vehicle_created",
  "vehicle_updated",
  "vehicle_deleted",
  "vehicle_sold",
  "vehicle_images_changed",
  "brand_created",
  "enquiry_status_changed",
  "enquiry_replied",
  "enquiry_note_added",
  "booking_status_changed",
  "deletion_request_updated",
  "role_changed",
  "settings_updated",
] as const;

export const PAGE_SIZES = [10, 20, 50] as const;
export const RANGES = ["30d", "90d", "12m", "all"] as const;
export const VEHICLE_VIEWS = ["table", "grid"] as const;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "Porsche 911 GT3 RS" -> "porsche-911-gt3-rs" */
export function slugify(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");
}

/* ---------- Pieces of the vehicle form ---------- */

/** Digits only, without the thousands commas and spaces people type. */
const digits = (value: string) => value.replace(/[,\s]/g, "");

function wholeNumber(
  label: string,
  min: number,
  max: number,
  optional: boolean,
) {
  return z
    .string()
    .trim()
    .refine(
      (value) => {
        const text = digits(value);
        if (text === "") return optional;
        return (
          /^[0-9]{1,9}$/.test(text) &&
          Number(text) >= min &&
          Number(text) <= max
        );
      },
      `${label}: use a whole number from ${min.toLocaleString("en-GB")} to ${max.toLocaleString("en-GB")}${optional ? ", or leave it empty" : ""}.`,
    );
}

/** A list typed one item per line. Empty lines are ignored. */
function lines(label: string, maxLines: number, maxLength: number) {
  return z
    .string()
    .max(maxLines * (maxLength + 2), `${label} is too long.`)
    .refine((value) => {
      const items = value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      return (
        items.length <= maxLines &&
        items.every((line) => line.length <= maxLength)
      );
    }, `${label}: at most ${maxLines} lines of ${maxLength} characters each.`);
}

const tidyText = (label: string, max: number) =>
  z.string().trim().max(max, `${label}: at most ${max} characters.`);

/** Everything the vehicle form holds, as the form holds it. */
export const vehicleFormSchema = z.object({
  brandId: z.uuid("Please choose a brand."),
  name: z
    .string()
    .trim()
    .min(1, "Please enter the model's name.")
    .max(120, "Use at most 120 characters."),
  slug: z
    .string()
    .trim()
    .min(1, "Please enter the listing's web address.")
    .max(120, "Use at most 120 characters.")
    .regex(SLUG, "Use lowercase letters, numbers and single dashes."),
  year: wholeNumber("Model year", 1886, 2100, false),
  price: z
    .string()
    .trim()
    .refine((value) => {
      const text = digits(value);
      return (
        /^[0-9]{1,10}(\.[0-9]{1,2})?$/.test(text) &&
        Number(text) <= 9999999999.99
      );
    }, "Price: digits only, with at most two decimals, e.g. 241300."),
  category: z.enum(CATEGORY_VALUES, "Please choose a category."),
  bodyType: z.enum(BODY_TYPES, "Please choose a body type."),
  fuelType: z.enum(FUEL_TYPES, "Please choose a fuel type."),
  transmission: z.enum(TRANSMISSIONS, "Please choose a transmission."),
  availability: z.enum(AVAILABILITIES, "Please choose an availability."),
  featured: z.boolean(),
  specsVerified: z.boolean(),
  horsepower: wholeNumber("Power", 1, 5000, true),
  torque: wholeNumber("Torque", 1, 5000, true),
  topSpeed: wholeNumber("Top speed", 1, 600, true),
  acceleration: z
    .string()
    .trim()
    .refine((value) => {
      if (value === "") return true;
      return (
        /^[0-9]{1,2}(\.[0-9]{1,2})?$/.test(value) &&
        Number(value) > 0 &&
        Number(value) < 100
      );
    }, "0-100 km/h time: seconds, e.g. 3.2, or leave it empty."),
  description: tidyText("Description", 5000),
  tagline: tidyText("Tagline", 160),
  engine: tidyText("Engine", 120),
  engineShort: tidyText("Short engine label", 40),
  drivetrain: tidyText("Drivetrain", 60),
  transmissionDetail: tidyText("Transmission detail", 80),
  mileageKm: wholeNumber("Mileage", 0, 5000000, true),
  exteriorColor: tidyText("Colour", 40),
  features: lines("Features", 20, 100),
  highlightsDesign: lines("Design highlights", 8, 160),
  highlightsPerformance: lines("Performance highlights", 8, 160),
  highlightsInterior: lines("Interior highlights", 8, 160),
});
export type VehicleFormValues = z.infer<typeof vehicleFormSchema>;

export const updateVehicleSchema = vehicleFormSchema
  .omit({ slug: true })
  .extend({ id: z.uuid() });

export const idSchema = z.object({ id: z.uuid() });

export const availabilitySchema = z.object({
  id: z.uuid(),
  availability: z.enum(AVAILABILITIES),
});

export const featuredSchema = z.object({
  id: z.uuid(),
  featured: z.boolean(),
});

export const brandSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please enter the brand's name.")
    .max(80, "Use at most 80 characters.")
    .refine(
      (value) => slugify(value).length > 0,
      "Use at least one letter or number.",
    ),
});

/* ---------- Photographs ---------- */

export const VEHICLE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const VEHICLE_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
export const VEHICLE_IMAGE_LIMIT = 24;

/** "<listing id>/<picture id>.<jpg|png|webp>" inside the vehicle-images bucket. */
export const imagePathPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export const addImageSchema = z
  .object({
    vehicleId: z.uuid(),
    path: z.string().regex(imagePathPattern, "That is not a valid file path."),
    alt: tidyText("Description", 300),
  })
  .refine((value) => value.path.startsWith(`${value.vehicleId}/`), {
    path: ["path"],
    message: "That file does not belong to this listing.",
  });

export const imageIdSchema = z.object({ id: z.uuid() });

export const imageAltSchema = z.object({
  id: z.uuid(),
  alt: tidyText("Description", 300),
});

export const imageOrderSchema = z.object({
  vehicleId: z.uuid(),
  ids: z.array(z.uuid()).min(1).max(VEHICLE_IMAGE_LIMIT),
});

/* ---------- Enquiries, requests, preferences ---------- */

export const enquiryStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(ENQUIRY_STATUSES),
});

export const enquiryReplySchema = z.object({
  id: z.uuid(),
  response: z
    .string()
    .trim()
    .min(1, "Please write the reply.")
    .max(4000, "Please keep the reply under 4,000 characters."),
});

export const enquiryNoteSchema = z.object({
  id: z.uuid(),
  note: z
    .string()
    .trim()
    .min(1, "Please write the note.")
    .max(2000, "Please keep the note under 2,000 characters."),
});

export const bookingStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(BOOKING_STATUSES),
});

export const preferencesSchema = z.object({
  pageSize: z.union([z.literal(10), z.literal(20), z.literal(50)]),
  analyticsRange: z.enum(RANGES),
  vehicleView: z.enum(VEHICLE_VIEWS),
});
export type PreferencesValues = z.infer<typeof preferencesSchema>;

/* ---------- The address bar ---------- */

type Raw = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * Words typed into a search box, reduced to letters, numbers, spaces and
 * the few marks a car's name uses. Whatever else was typed is dropped, so
 * the text can be placed in a database filter without any special meaning.
 */
export function searchTerm(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N} .'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/** The text with the characters LIKE treats as wildcards made literal. */
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

function oneOf<T extends readonly string[]>(
  value: string | string[] | undefined,
  allowed: T,
  fallback: T[number] | "" = "",
) {
  const text = first(value);
  return typeof text === "string" &&
    (allowed as readonly string[]).includes(text)
    ? (text as T[number])
    : fallback;
}

const uuidOrEmpty = (value: string | string[] | undefined) => {
  const text = first(value);
  return typeof text === "string" && z.uuid().safeParse(text).success
    ? text
    : "";
};

const priceOrEmpty = (value: string | string[] | undefined) => {
  const text = digits(first(value) ?? "");
  return /^[0-9]{1,10}$/.test(text) ? text : "";
};

export const VEHICLE_SORTS = [
  "newest",
  "oldest",
  "price_desc",
  "price_asc",
  "name_asc",
  "name_desc",
] as const;

export function parseVehicleQuery(raw: Raw) {
  return {
    q: searchTerm(first(raw.q)),
    brand: uuidOrEmpty(raw.brand),
    category: oneOf(raw.category, CATEGORY_VALUES),
    availability: oneOf(raw.availability, AVAILABILITIES),
    minPrice: priceOrEmpty(raw.min),
    maxPrice: priceOrEmpty(raw.max),
    featured: first(raw.featured) === "1",
    sort: oneOf(
      raw.sort,
      VEHICLE_SORTS,
      "newest",
    ) as (typeof VEHICLE_SORTS)[number],
    page: pageNumber(raw.page),
  };
}
export type VehicleQuery = ReturnType<typeof parseVehicleQuery>;

export const ENQUIRY_SORTS = ["newest", "oldest"] as const;

export function parseEnquiryQuery(raw: Raw) {
  return {
    q: searchTerm(first(raw.q)),
    status: oneOf(raw.status, ENQUIRY_STATUSES),
    vehicle: uuidOrEmpty(raw.vehicle),
    sort: oneOf(
      raw.sort,
      ENQUIRY_SORTS,
      "newest",
    ) as (typeof ENQUIRY_SORTS)[number],
    page: pageNumber(raw.page),
  };
}
export type EnquiryQuery = ReturnType<typeof parseEnquiryQuery>;

export const BOOKING_WHEN = ["upcoming", "past"] as const;

export function parseBookingQuery(raw: Raw) {
  return {
    q: searchTerm(first(raw.q)),
    status: oneOf(raw.status, BOOKING_STATUSES),
    when: oneOf(raw.when, BOOKING_WHEN),
    vehicle: uuidOrEmpty(raw.vehicle),
    page: pageNumber(raw.page),
  };
}
export type BookingQuery = ReturnType<typeof parseBookingQuery>;

export const CUSTOMER_SORTS = ["newest", "oldest", "name"] as const;
export const CUSTOMER_ROLES = ["customer", "admin"] as const;

export function parseCustomerQuery(raw: Raw) {
  return {
    q: searchTerm(first(raw.q)),
    role: oneOf(raw.role, CUSTOMER_ROLES, "customer"),
    sort: oneOf(
      raw.sort,
      CUSTOMER_SORTS,
      "newest",
    ) as (typeof CUSTOMER_SORTS)[number],
    page: pageNumber(raw.page),
  };
}
export type CustomerQuery = ReturnType<typeof parseCustomerQuery>;

export function parseActivityQuery(raw: Raw) {
  return {
    action: oneOf(raw.action, ADMIN_ACTIONS),
    admin: uuidOrEmpty(raw.admin),
    page: pageNumber(raw.page),
  };
}
export type ActivityQuery = ReturnType<typeof parseActivityQuery>;

/** The analytics range in "?range=", or the administrator's own default. */
export function parseRange(
  raw: Raw,
  fallback: (typeof RANGES)[number] = "90d",
) {
  return oneOf(raw.range, RANGES, fallback) as (typeof RANGES)[number];
}
