/*
  Shared data shapes.
  These mirror the tables planned for Supabase in a later phase,
  so moving from the demo file to the database is a small step.
*/

export type CategorySlug =
  | "supercars"
  | "hypercars"
  | "sports-cars"
  | "grand-tourers"
  | "luxury-suvs"
  | "luxury-sedans"
  | "electric-performance";

export type FuelType =
  "Petrol" | "Mild Hybrid" | "Hybrid" | "Plug-in Hybrid" | "Electric";
export type TransmissionType = "Dual-Clutch" | "Automatic" | "Automated Manual";
export type BodyType = "Coupe" | "Convertible" | "Sedan" | "SUV";
export type Availability = "Available" | "Reserved" | "Arriving Soon";

export type VehicleImage = {
  src: string;
  alt: string;
};

/* ---------- 3D models (prepared in Phase 4) ---------- */

/**
 * How far a 3D model has got.
 * - "untested": the file is in the project but has not been loaded and checked.
 * - "tested":   it loaded in the browser and every check passed.
 * - "failed":   it did not load, or a check failed. Never shown to visitors.
 */
export type ModelLoadStatus = "untested" | "tested" | "failed";

/**
 * - "supported":   works on this model, and was tried in the browser.
 * - "partial":     works in a limited way; the note says what the limit is.
 * - "unsupported": the model does not have the parts this would need.
 */
export type CustomizationSupport = "supported" | "partial" | "unsupported";

export type CustomizationOption = {
  support: CustomizationSupport;
  /** Names of the materials inside the model file that this option changes. */
  materials: string[];
  /** Plain-language reason or limit. */
  note: string;
};

/** The options a future configurator may offer for one model. */
export type ModelCustomization = {
  /** Changing the colour of the body paint. */
  paintColor: CustomizationOption;
  /** Switching the paint between gloss, metallic and matte. */
  paintFinish: CustomizationOption;
  /** Changing the wheels: their colour, and swapping the wheel design. */
  wheels: CustomizationOption;
  caliperColor: CustomizationOption;
  interiorColor: CustomizationOption;
  /** Changing what the interior is trimmed in, e.g. leather or suede. */
  interiorMaterial: CustomizationOption;
};

export type ModelCredit = {
  /** Title the author gave the original model. */
  title: string;
  author: string;
  authorUrl: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
};

export type VehicleModel3d = {
  /** Public address of the web-ready file, e.g. "/models/cars/x/x.glb". */
  path: string;
  format: "glb" | "gltf";
  /** File size in bytes, checked against the real file by `npm run models:check`. */
  fileBytes: number;
  triangles: number;
  /**
   * What the model really shows. It can differ from the listing: the 3D view
   * must use this label, never the listing's name.
   */
  label: string;
  /** False when the model is a different version of the car than the listing. */
  matchesListing: boolean;
  status: ModelLoadStatus;
  /** Date of the last browser test (YYYY-MM-DD), or null if never tested. */
  testedOn: string | null;
  /**
   * True when the tested model is suitable for the 3D Explorer.
   * The Explorer itself is built in a later phase; until then the site still
   * says "Coming soon".
   */
  explorerAvailable: boolean;
  /** True when the tested model has at least one option a configurator can change. */
  configuratorAvailable: boolean;
  /** False for exterior-only models: never offer an interior view for those. */
  hasInterior: boolean;
  /**
   * True only when the interior is good enough to be looked at from inside
   * the cabin. A model can have an interior that is fine through the windows
   * but shows defects up close.
   */
  interiorViewAvailable: boolean;
  customization: ModelCustomization;
  /** The licence requires this credit wherever the model is shown. */
  credit: ModelCredit;
  /** Honest limits of this model, in plain language. */
  notes: string[];
};

export type Vehicle = {
  id: string;
  slug: string;
  brand: string;
  brandSlug: string;
  model: string;
  year: number;
  /** Illustrative demo price in US dollars. Not an offer of sale. */
  price: number;
  category: CategorySlug;
  bodyType: BodyType;
  fuelType: FuelType;
  /** Broad type, used by the filters. */
  transmission: TransmissionType;
  /** Full name, shown on the detail page. */
  transmissionDetail: string;
  drivetrain: string;
  engine: string;
  /** Short engine label for cards, e.g. "4.0L Flat-6". */
  engineShort: string;
  powerHp: number;
  torqueNm?: number;
  /** Seconds from 0 to 100 km/h. */
  zeroToHundred: number;
  topSpeedKmh: number;
  /** Illustrative demo mileage in kilometres. */
  mileageKm: number;
  exteriorColor: string;
  tagline: string;
  description: string;
  highlights: {
    design: string[];
    performance: string[];
    interior: string[];
  };
  features: string[];
  /** The first image is the cover shown on cards. */
  images: VehicleImage[];
  featured: boolean;
  availability: Availability;
  /**
   * The 3D model for this vehicle, or null when there is none.
   * Having an entry here does not mean the model may be shown: check
   * `model3d.status` (or use `hasTested3dModel`) first.
   */
  model3d: VehicleModel3d | null;
  /**
   * True only when the specifications were checked against the manufacturer's
   * own published data. Every demo listing is false, and the site labels
   * those figures as unverified.
   */
  specsVerified: boolean;
};

export type Category = {
  slug: CategorySlug;
  /** Plural name for headings, e.g. "Supercars". */
  name: string;
  /** Singular label for badges, e.g. "Supercar". */
  label: string;
  description: string;
  image: string;
  imageAlt: string;
  /** Shown as a card on the homepage. */
  onHomepage: boolean;
};

export type Brand = {
  slug: string;
  name: string;
  origin: string;
  founded: number;
};
