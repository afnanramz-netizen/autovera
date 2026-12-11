/*
  Shared data shapes.
  These mirror the tables planned for Supabase in Phase 4,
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
  /** True once a 3D model exists for the Explorer and Configurator. */
  has3dModel: boolean;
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
