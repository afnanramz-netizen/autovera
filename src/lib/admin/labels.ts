import type {
  AdminAction,
  AvailabilityStatus,
  BookingStatus,
  EnquiryStatus,
} from "@/lib/supabase/database.types";

/* The words the administrator's pages use for what the database stores. */

export const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = {
  new: "New",
  in_progress: "In progress",
  answered: "Responded",
  closed: "Closed",
};

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const AVAILABILITY_LABEL: Record<AvailabilityStatus, string> = {
  Available: "Available",
  Reserved: "Reserved",
  "Arriving Soon": "Arriving soon",
  Sold: "Sold",
};

export const ACTION_LABEL: Record<AdminAction, string> = {
  vehicle_created: "Listing added",
  vehicle_updated: "Listing changed",
  vehicle_deleted: "Listing deleted",
  vehicle_sold: "Marked as sold",
  vehicle_images_changed: "Photographs changed",
  brand_created: "Brand added",
  enquiry_status_changed: "Enquiry status",
  enquiry_replied: "Enquiry reply",
  enquiry_note_added: "Enquiry note",
  booking_status_changed: "Request status",
  deletion_request_updated: "Deletion request",
  role_changed: "Role changed",
  settings_updated: "Settings",
};

export const CATEGORY_LABEL: Record<string, string> = {
  supercars: "Supercars",
  hypercars: "Hypercars",
  "sports-cars": "Sports cars",
  "grand-tourers": "Grand tourers",
  "luxury-suvs": "Luxury SUVs",
  "luxury-sedans": "Luxury sedans",
  "electric-performance": "Electric performance",
  uncategorised: "Uncategorised",
};

export const RANGE_LABEL = {
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
  all: "All time",
} as const;
