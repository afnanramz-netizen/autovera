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
export type Availability = "Available" | "Reserved" | "Arriving Soon" | "Sold";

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
  /**
   * Something the visitor should know while choosing, shown beside the
   * option in the Configurator. Leave out when there is nothing to add.
   */
  visitorNote?: string;
};

/** The options the 3D Configurator may offer for one model. */
export type ModelCustomization = {
  /** Changing the colour of the body paint. */
  paintColor: CustomizationOption;
  /** Switching the paint between gloss, metallic and matte. */
  paintFinish: CustomizationOption;
  /**
   * Changing the wheels: their colour, and swapping the wheel design.
   * `materials` lists only the parts that are safe to recolour.
   */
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
  /**
   * True for "share-alike" licences (CC BY-SA). Our changed version of the
   * model must then be offered under the same licence, and the site has to
   * say so and let visitors get the changed file.
   */
  shareAlike: boolean;
  /** What we changed, in one or two sentences. The licence asks us to say. */
  changes: string;
  /** Public address of the full credits file that sits next to the model. */
  creditsPath: string;
};

/** Size of a 3D model in metres, measured from the file itself. */
export type ModelDimensions = {
  length: number;
  width: number;
  height: number;
};

/* ---------- 3D Configurator (built in Phase 6) ---------- */

export type PaintFinishId = "gloss" | "metallic" | "matte";

/** A colour exactly as the model file has it, with a name for visitors. */
export type OriginalColour = {
  label: string;
  /** "#rrggbb". Checked against the model file by `npm run models:check`. */
  hex: string;
};

/**
 * How the model looks as it comes out of its file. The Configurator starts
 * from this, and "Reset" returns to it.
 */
export type ModelOriginals = {
  /** `finish` says which of the three paint finishes the model's own paint is. */
  paint: OriginalColour & { finish: PaintFinishId };
  wheels: OriginalColour;
  /** Null when the model has no brake calipers. */
  calipers: OriginalColour | null;
  /** Null when the model has no interior. */
  interior: {
    /** The seats. Their material is named in `customization.interiorColor`. */
    seats: OriginalColour;
    /** Dashboard, centre console, steering wheel and door panels. */
    cabin: OriginalColour & { material: string };
  } | null;
};

/**
 * What a visitor chose in the Configurator: option name → choice name, for
 * example { paint: "midnight-blue", finish: "matte" }. Options left as the
 * model came are not listed.
 */
export type ConfigSelection = Record<string, string>;

/**
 * A configuration the visitor saved. For now these live in the browser only
 * (see src/stores/configurator.ts). The shape mirrors the table planned for
 * Supabase, which will add the owner's user id.
 */
export type SavedConfiguration = {
  id: string;
  vehicleSlug: string;
  name: string;
  selection: ConfigSelection;
  /** When it was saved, as an ISO date-time. */
  savedAt: string;
};

type Point3 = [x: number, y: number, z: number];

/**
 * A place inside the cabin the 3D Explorer can put the visitor's eye.
 * Positions are in metres in the model's own space: the car stands on y = 0,
 * its nose points to +z and its left side is +x.
 */
export type InteriorView = {
  id: string;
  label: string;
  /** What the visitor will actually see from here, honestly described. */
  description: string;
  /** Where the eye is. */
  position: Point3;
  /** The point the eye looks at to begin with. */
  lookAt: Point3;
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
  /**
   * The full name of what the model shows, with the make, as the 3D Explorer
   * prints it: "Porsche 911 Carrera 4S", not the listing's "911 GT3 RS".
   */
  name: string;
  /** False when the model is a different version of the car than the listing. */
  matchesListing: boolean;
  /**
   * One or two sentences for visitors saying how the model differs from the
   * listed car. Null only when the model matches the listing.
   */
  differenceFromListing: string | null;
  /** Measured from the file by `npm run models:inspect`. Not manufacturer data. */
  dimensions: ModelDimensions;
  status: ModelLoadStatus;
  /** Date of the last browser test (YYYY-MM-DD), or null if never tested. */
  testedOn: string | null;
  /** True when the tested model is suitable for the 3D Explorer. */
  explorerAvailable: boolean;
  /** True when the tested model has at least one option the Configurator can change. */
  configuratorAvailable: boolean;
  /** False for exterior-only models: never offer an interior view for those. */
  hasInterior: boolean;
  /**
   * True only when the interior is good enough to be looked at from inside
   * the cabin. A model can have an interior that is fine through the windows
   * but shows defects up close.
   */
  interiorViewAvailable: boolean;
  /**
   * The places inside the cabin the Explorer offers. Empty unless
   * `interiorViewAvailable` is true: never invent a view for a model that has
   * no interior.
   */
  interiorViews: InteriorView[];
  customization: ModelCustomization;
  /** The model's own colours: where the Configurator starts and resets to. */
  originals: ModelOriginals;
  /** The licence requires this credit wherever the model is shown. */
  credit: ModelCredit;
  /** Honest limits of this model, in plain language, for the people who build the site. */
  notes: string[];
  /** The same limits written for visitors. Shown beside the 3D view. */
  visitorNotes: string[];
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
  /**
   * The key figures are null when a listing added in the Admin Command Center
   * leaves them empty. Every built-in listing has all of them. A page shows
   * "—" for a missing figure; it never shows 0 in its place.
   */
  powerHp: number | null;
  torqueNm?: number;
  /** Seconds from 0 to 100 km/h. */
  zeroToHundred: number | null;
  topSpeedKmh: number | null;
  /** Illustrative demo mileage in kilometres. */
  mileageKm: number | null;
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
