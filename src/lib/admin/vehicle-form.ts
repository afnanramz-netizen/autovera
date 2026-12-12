import type { AdminVehicleDetail } from "@/lib/admin/types";
import type { AvailabilityStatus, Json } from "@/lib/supabase/database.types";
import { type VehicleFormValues, slugify } from "@/lib/validation/admin";

/*
  Turning a listing into the vehicle form and back.

  The form holds everything as text. The database holds numbers, and keeps
  the facts without a column of their own (tagline, engine, features ...) in
  one "specifications" record. This file is the only place that knows both.
*/

const text = (value: unknown) => (typeof value === "string" ? value : "");
const numberText = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? String(value) : "";
const list = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** One item per line, without empty lines. */
export function parseLines(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** A blank form for a new listing. */
export function emptyVehicleForm(brandId = ""): VehicleFormValues {
  return {
    brandId,
    name: "",
    slug: "",
    year: String(new Date().getUTCFullYear()),
    price: "",
    category: "supercars",
    bodyType: "Coupe",
    fuelType: "Petrol",
    transmission: "Dual-Clutch",
    availability: "Available",
    featured: false,
    specsVerified: false,
    horsepower: "",
    torque: "",
    topSpeed: "",
    acceleration: "",
    description: "",
    tagline: "",
    engine: "",
    engineShort: "",
    drivetrain: "",
    transmissionDetail: "",
    mileageKm: "",
    exteriorColor: "",
    features: "",
    highlightsDesign: "",
    highlightsPerformance: "",
    highlightsInterior: "",
  };
}

/** A stored listing, as the form shows it. */
export function vehicleToForm(vehicle: AdminVehicleDetail): VehicleFormValues {
  const specs = vehicle.specifications;
  const highlights = record(specs.highlights);
  const categories = [
    "supercars",
    "hypercars",
    "sports-cars",
    "grand-tourers",
    "luxury-suvs",
    "luxury-sedans",
    "electric-performance",
  ];
  return {
    brandId: vehicle.brandId,
    name: vehicle.name,
    slug: vehicle.slug,
    year: String(vehicle.year),
    price: String(vehicle.price),
    category: (categories.includes(vehicle.category ?? "")
      ? vehicle.category
      : "supercars") as VehicleFormValues["category"],
    bodyType: vehicle.bodyType as VehicleFormValues["bodyType"],
    fuelType: vehicle.fuelType as VehicleFormValues["fuelType"],
    transmission: vehicle.transmission as VehicleFormValues["transmission"],
    availability: vehicle.availability,
    featured: vehicle.featured,
    specsVerified: vehicle.specsVerified,
    horsepower: numberText(vehicle.horsepower),
    torque: numberText(vehicle.torque),
    topSpeed: numberText(vehicle.topSpeed),
    acceleration: numberText(vehicle.acceleration),
    description: vehicle.description,
    tagline: text(specs.tagline),
    engine: text(specs.engine),
    engineShort: text(specs.engineShort),
    drivetrain: text(specs.drivetrain),
    transmissionDetail: text(specs.transmissionDetail),
    mileageKm: numberText(specs.mileageKm),
    exteriorColor: text(specs.exteriorColor),
    features: list(specs.features).join("\n"),
    highlightsDesign: list(highlights.design).join("\n"),
    highlightsPerformance: list(highlights.performance).join("\n"),
    highlightsInterior: list(highlights.interior).join("\n"),
  };
}

const clean = (value: string) => value.replace(/[,\s]/g, "");
const optionalInt = (value: string) =>
  clean(value) === "" ? null : Number(clean(value));

/** The listing's own columns, as numbers, from a checked form. */
export function formToColumns(values: VehicleFormValues) {
  return {
    brand_id: values.brandId,
    name: values.name,
    model_year: Number(clean(values.year)),
    price: Number(clean(values.price)),
    description: values.description,
    category: values.category,
    fuel_type: values.fuelType,
    transmission: values.transmission,
    body_type: values.bodyType,
    horsepower: optionalInt(values.horsepower),
    torque: optionalInt(values.torque),
    top_speed: optionalInt(values.topSpeed),
    acceleration:
      values.acceleration === "" ? null : Number(values.acceleration),
    availability_status: values.availability as AvailabilityStatus,
    featured: values.featured,
    specs_verified: values.specsVerified,
  };
}

/**
 * The "specifications" record after the form's changes. Anything the form
 * does not show is kept exactly as it was.
 */
export function mergeSpecifications(
  existing: Json | Record<string, unknown> | null | undefined,
  values: VehicleFormValues,
) {
  const current = record(existing);
  const highlights = record(current.highlights);
  const merged: Record<string, Json> = {
    ...(current as Record<string, Json>),
    tagline: values.tagline,
    engine: values.engine,
    engineShort: values.engineShort,
    drivetrain: values.drivetrain,
    transmissionDetail: values.transmissionDetail,
    exteriorColor: values.exteriorColor,
    features: parseLines(values.features),
    highlights: {
      ...(highlights as Record<string, Json>),
      design: parseLines(values.highlightsDesign),
      performance: parseLines(values.highlightsPerformance),
      interior: parseLines(values.highlightsInterior),
    },
  };
  const mileage = optionalInt(values.mileageKm);
  if (mileage === null) delete merged.mileageKm;
  else merged.mileageKm = mileage;
  return merged;
}

/** A suggested web address for a new listing: brand and model. */
export function suggestSlug(brandName: string, model: string) {
  return slugify(`${brandName} ${model}`);
}
