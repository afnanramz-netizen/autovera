import type { Paged } from "@/lib/account/dashboard-types";
import type {
  AdminAction,
  AdminTargetType,
  AnalyticsRange,
  AvailabilityStatus,
  BookingStatus,
  EnquiryStatus,
  VehicleView,
} from "@/lib/supabase/database.types";

/*
  What the administrator's pages are drawn from.

  Plain values with no database client in them, so they can be handed from
  the server to the browser. Every one is filled in by src/lib/admin/data.ts
  from the real database, and nothing here is invented.
*/

export type { Paged };

export type AdminIdentity = {
  name: string | null;
  email: string | null;
  initials: string;
};

export type Preferences = {
  pageSize: 10 | 20 | 50;
  analyticsRange: AnalyticsRange;
  vehicleView: VehicleView;
};

export const DEFAULT_PREFERENCES: Preferences = {
  pageSize: 20,
  analyticsRange: "90d",
  vehicleView: "table",
};

/* ---------- Vehicles ---------- */

export type BrandOption = { id: string; name: string; slug: string };

export type AdminImage = {
  id: string;
  src: string;
  alt: string;
  order: number;
  /** True for a picture this site uploaded, which can be removed from storage too. */
  uploaded: boolean;
};

/** A listing as a row of the list or a card of the grid. */
export type AdminVehicleItem = {
  id: string;
  slug: string;
  brandId: string;
  brand: string;
  name: string;
  year: number;
  price: number;
  category: string | null;
  bodyType: string;
  fuelType: string;
  transmission: string;
  availability: AvailabilityStatus;
  featured: boolean;
  horsepower: number | null;
  /** Part of the site's built-in catalogue (cannot be deleted from here). */
  builtIn: boolean;
  /** Has a 3D model record. Never edited from here. */
  hasModel3d: boolean;
  cover: { src: string; alt: string } | null;
  createdAt: string;
  updatedAt: string;
};

export type AdminVehicleDetail = AdminVehicleItem & {
  description: string;
  specsVerified: boolean;
  torque: number | null;
  topSpeed: number | null;
  acceleration: number | null;
  specifications: Record<string, unknown>;
  images: AdminImage[];
  /** What the 3D model really shows, as its own record says. Read only. */
  model3d: { label: string; status: string; credit: string | null } | null;
  /** How many enquiries, requests and wishlists point at this listing. */
  usage: { enquiries: number; bookings: number; wishlists: number };
};

/* ---------- People and requests ---------- */

export type VehicleLabel = {
  id: string;
  slug: string;
  /** "Porsche 911 GT3 RS" */
  name: string;
  availability: AvailabilityStatus;
  cover: string | null;
};

export type CustomerItem = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: "customer" | "admin";
  createdAt: string;
  emailConfirmed: boolean;
  wishlistCount: number;
  enquiryCount: number;
  bookingCount: number;
  deletionPending: boolean;
};

export type EnquiryItem = {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  response: string | null;
  status: EnquiryStatus;
  createdAt: string;
  updatedAt: string;
  vehicle: VehicleLabel | null;
  /** True for an enquiry that is not about one car. */
  general: boolean;
};

export type EnquiryNote = {
  id: string;
  note: string;
  author: string | null;
  createdAt: string;
};

export type ActivityItem = {
  id: string;
  action: AdminAction;
  description: string;
  /** Null when it was done in the SQL Editor, or the account is gone. */
  adminId: string | null;
  adminName: string | null;
  targetType: AdminTargetType | null;
  targetId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
};

export type EnquiryDetail = EnquiryItem & {
  notes: EnquiryNote[];
  history: ActivityItem[];
};

export type BookingItem = {
  id: string;
  userId: string;
  vehicle: VehicleLabel | null;
  /** "2027-03-09" */
  date: string;
  /** "10:00" */
  time: string;
  contactName: string;
  contactPhone: string;
  email: string | null;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
};

export type BookingDetail = BookingItem & {
  /** Every change to its status, newest first. */
  history: ActivityItem[];
};

export type DeletionRequestItem = {
  status: "pending" | "withdrawn" | "declined";
  reason: string | null;
  createdAt: string;
};

export type CustomerDetail = {
  customer: CustomerItem;
  wishlist: VehicleLabel[];
  enquiries: EnquiryItem[];
  bookings: BookingItem[];
  deletion: DeletionRequestItem | null;
};

/* ---------- Numbers ---------- */

/** One point of a chart: a day (the first day of its week or month) and a count. */
export type SeriesPoint = { day: string; n: number };

export type RankedVehicle = {
  id: string;
  slug: string;
  brand: string;
  name: string;
  n: number;
};

export type BrandShare = {
  name: string;
  slug: string;
  vehicles: number;
  available: number;
};

export type Slice = { name: string; n: number };

export type Counts = {
  vehicles: {
    total: number;
    available: number;
    reserved: number;
    arriving: number;
    sold: number;
    featured: number;
    brands: number;
  };
  customers: number;
  admins: number;
  enquiries: {
    total: number;
    new: number;
    in_progress: number;
    answered: number;
    closed: number;
  };
  bookings: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    upcoming: number;
  };
  wishlistItems: number;
  deletionRequestsPending: number;
};

export type Trends = {
  enquiries: SeriesPoint[];
  bookings: SeriesPoint[];
  signups: SeriesPoint[];
};

export type OverviewData = {
  counts: Counts;
  /** The last twelve weeks, a point for every week, empty weeks as zero. */
  trends: Trends;
  saved: RankedVehicle[];
  brands: BrandShare[];
  recentActivity: ActivityItem[];
  /** Enquiries still waiting for a reply, newest first. */
  openEnquiries: EnquiryItem[];
  /** Pending and confirmed requests, soonest first. */
  upcomingBookings: BookingItem[];
};

export type AnalyticsData = {
  range: AnalyticsRange;
  bucket: "day" | "week" | "month";
  /** The first day of the range, or null for "all time". */
  since: string | null;
  counts: Counts;
  trends: Trends;
  saved: RankedVehicle[];
  enquired: RankedVehicle[];
  booked: RankedVehicle[];
  brands: BrandShare[];
  categories: Slice[];
  bodyTypes: Slice[];
  fuelTypes: Slice[];
};

export type AdminAccount = {
  id: string;
  name: string | null;
  email: string | null;
  createdAt: string;
};
