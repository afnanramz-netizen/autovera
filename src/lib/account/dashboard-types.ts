import type {
  BookingStatus,
  DeletionRequestStatus,
  EnquiryStatus,
  NotificationKind,
} from "@/lib/supabase/database.types";
import type { Availability, VehicleImage } from "@/types";

/*
  What the dashboard's pages are drawn from.

  These are plain values with no database client in them, so they can be
  handed from the server to the browser. Every one of them is filled in from
  the signed-in visitor's own rows (src/lib/account/dashboard.ts).
*/

/** Who the dashboard belongs to, for the sidebar. */
export type DashboardIdentity = {
  name: string | null;
  email: string | null;
  /** A short-lived link to the private profile picture, or null. */
  avatarUrl: string | null;
  initials: string;
  /** Unread notifications; null when that could not be counted. */
  unread: number | null;
  isAdmin: boolean;
};

/** A listing, reduced to what a row in the dashboard shows. */
export type VehicleRef = {
  slug: string;
  name: string;
  year: number;
  image: VehicleImage;
  availability: Availability;
};

export type BookingItem = {
  id: string;
  /** Null when the car is no longer listed. */
  vehicle: VehicleRef | null;
  /** "2027-03-09" */
  date: string;
  /** "10:00" */
  time: string;
  contactName: string;
  contactPhone: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
};

export type EnquiryItem = {
  id: string;
  /** True for an enquiry that is not about one car. */
  general: boolean;
  /** Null for a general enquiry, or when the car is no longer listed. */
  vehicle: VehicleRef | null;
  message: string;
  /** AUTOVÉRA's reply, or null when there is none. */
  response: string | null;
  status: EnquiryStatus;
  createdAt: string;
  updatedAt: string;
};

export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  /** The dashboard page it is about. */
  href: string;
  readAt: string | null;
  createdAt: string;
};

/** One page of a longer list. */
export type Paged<T> = {
  items: T[];
  page: number;
  pages: number;
  total: number;
};

export type OverviewData = {
  name: string | null;
  email: string | null;
  memberSince: string;
  counts: {
    wishlist: number;
    configurations: number;
    upcomingTestDrives: number;
    activeEnquiries: number;
    /** Null when notifications are not available yet. */
    unread: number | null;
  };
  /** The next open test-drive requests, soonest first. */
  upcoming: BookingItem[];
  /** The vehicles saved most recently. */
  recentlySaved: VehicleRef[];
};

export type ProfileData = {
  fullName: string;
  phone: string;
  email: string | null;
  avatarUrl: string | null;
  initials: string;
  memberSince: string;
  /** When the email address was confirmed; null if not, or not known. */
  emailConfirmedAt: string | null;
  /** False when the sign-in service could not be asked just now. */
  emailStatusKnown: boolean;
  isAdmin: boolean;
};

export type SettingsData = {
  email: string | null;
  memberSince: string;
  emailConfirmedAt: string | null;
  emailStatusKnown: boolean;
  lastSignInAt: string | null;
  /** The open request to delete the account, if there is one. */
  deletion:
    | { state: "none" }
    | { state: "unavailable" }
    | {
        state: "open";
        status: DeletionRequestStatus;
        reason: string | null;
        createdAt: string;
      };
};

/** How often each listing appears in the visitor's requests and enquiries. */
export type VehicleActivity = Record<
  string,
  { testDrives: number; enquiries: number }
>;
