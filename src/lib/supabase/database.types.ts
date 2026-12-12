/*
  The shape of the database, written by hand to match the files in
  supabase/migrations. It lets TypeScript check every query.

  Keep it in step with the migrations: when a table changes, change it here
  in the same commit. (Once the Supabase command-line tool is set up, the
  same file can be generated with `supabase gen types typescript`.)
*/

export type Json =
  string | number | boolean | null | { [key: string]: Json } | Json[];

export type UserRole = "customer" | "admin";
export type EnquiryStatus = "new" | "in_progress" | "answered" | "closed";
export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type NotificationKind =
  "booking_received" | "booking_status" | "enquiry_status" | "account";
export type DeletionRequestStatus = "pending" | "withdrawn" | "declined";
export type AvailabilityStatus =
  "Available" | "Reserved" | "Arriving Soon" | "Sold";
export type AdminAction =
  | "vehicle_created"
  | "vehicle_updated"
  | "vehicle_deleted"
  | "vehicle_sold"
  | "vehicle_images_changed"
  | "brand_created"
  | "enquiry_status_changed"
  | "enquiry_replied"
  | "enquiry_note_added"
  | "booking_status_changed"
  | "deletion_request_updated"
  | "role_changed"
  | "settings_updated";
export type AdminTargetType =
  | "vehicle"
  | "brand"
  | "enquiry"
  | "booking"
  | "customer"
  | "deletion_request"
  | "settings";
export type AnalyticsRange = "30d" | "90d" | "12m" | "all";
export type VehicleView = "table" | "grid";

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type ProfileRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  /** The file's place in the "avatars" storage bucket, not a web address. */
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
};

export type BrandRow = {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  description: string | null;
  created_at: string;
};

export type VehicleRow = {
  id: string;
  brand_id: string;
  name: string;
  slug: string;
  /** The id the site's code and the browser's storage use, e.g. "atv-001". */
  legacy_id: string | null;
  model_year: number;
  price: number;
  description: string;
  specifications: Json;
  category: string | null;
  fuel_type: string;
  transmission: string;
  body_type: string;
  horsepower: number | null;
  torque: number | null;
  top_speed: number | null;
  acceleration: number | null;
  model_3d_url: string | null;
  model_3d: Json | null;
  availability_status: string;
  featured: boolean;
  specs_verified: boolean;
  created_at: string;
  updated_at: string;
};

export type VehicleImageRow = {
  id: string;
  vehicle_id: string;
  image_url: string;
  alt_text: string;
  display_order: number;
  created_at: string;
};

export type ConfigOptionRow = {
  id: string;
  vehicle_id: string;
  category: string;
  option_name: string;
  option_value: string;
  price_adjustment: number;
  asset_url: string | null;
  is_available: boolean;
  metadata: Json;
  created_at: string;
};

export type SavedConfigurationRow = {
  id: string;
  user_id: string;
  vehicle_id: string;
  configuration_data: Json;
  configuration_name: string;
  created_at: string;
  updated_at: string;
};

export type WishlistRow = {
  id: string;
  user_id: string;
  vehicle_id: string;
  created_at: string;
};

export type EnquiryRow = {
  id: string;
  user_id: string;
  vehicle_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  /** AUTOVÉRA's reply, written by an administrator. Null until there is one. */
  response: string | null;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
};

export type TestDriveBookingRow = {
  id: string;
  user_id: string;
  vehicle_id: string;
  preferred_date: string;
  preferred_time: string;
  contact_name: string;
  contact_phone: string;
  status: BookingStatus;
  created_at: string;
  updated_at: string;
};

/** Written only by the database, when something real happens. */
export type NotificationRow = {
  id: string;
  user_id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  booking_id: string | null;
  enquiry_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type AccountDeletionRequestRow = {
  id: string;
  user_id: string;
  reason: string | null;
  status: DeletionRequestStatus;
  created_at: string;
  updated_at: string;
};

/** What administrators did. Written only by database triggers. */
export type AdminActivityRow = {
  id: string;
  admin_id: string | null;
  action: AdminAction;
  description: string;
  target_type: AdminTargetType | null;
  target_id: string | null;
  details: Json;
  created_at: string;
};

/** An internal note on an enquiry. Administrators only; never edited. */
export type EnquiryNoteRow = {
  id: string;
  enquiry_id: string;
  admin_id: string | null;
  note: string;
  created_at: string;
};

export type AdminPreferencesRow = {
  user_id: string;
  page_size: number;
  analytics_range: AnalyticsRange;
  vehicle_view: VehicleView;
  updated_at: string;
};

/** One row of the customer list (public.admin_customers). */
export type AdminCustomerRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: UserRole;
  created_at: string;
  email_confirmed: boolean;
  wishlist_count: number;
  enquiry_count: number;
  booking_count: number;
  deletion_pending: boolean;
  total_count: number;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        // Profiles are created by the database when someone signs up.
        never,
        Partial<Pick<ProfileRow, "full_name" | "phone" | "avatar_url">>
      >;
      brands: Table<
        BrandRow,
        Pick<BrandRow, "name" | "slug"> &
          Partial<Pick<BrandRow, "logo_url" | "description">>
      >;
      vehicles: Table<
        VehicleRow,
        Omit<VehicleRow, "id" | "created_at" | "updated_at"> & { id?: string }
      >;
      vehicle_images: Table<
        VehicleImageRow,
        Omit<VehicleImageRow, "id" | "created_at">
      >;
      config_options: Table<
        ConfigOptionRow,
        Omit<ConfigOptionRow, "id" | "created_at">
      >;
      saved_configurations: Table<
        SavedConfigurationRow,
        Pick<
          SavedConfigurationRow,
          "vehicle_id" | "configuration_name" | "configuration_data"
        >,
        Partial<
          Pick<
            SavedConfigurationRow,
            "configuration_name" | "configuration_data"
          >
        >
      >;
      wishlists: Table<WishlistRow, Pick<WishlistRow, "vehicle_id">, never>;
      enquiries: Table<
        EnquiryRow,
        Pick<EnquiryRow, "name" | "email" | "message"> &
          Partial<Pick<EnquiryRow, "vehicle_id" | "phone">>,
        Partial<Pick<EnquiryRow, "status" | "response">>
      >;
      test_drive_bookings: Table<
        TestDriveBookingRow,
        Pick<
          TestDriveBookingRow,
          | "vehicle_id"
          | "preferred_date"
          | "preferred_time"
          | "contact_name"
          | "contact_phone"
        >,
        Partial<Pick<TestDriveBookingRow, "status">>
      >;
      notifications: Table<
        NotificationRow,
        // Nobody writes a notification through the web API.
        never,
        Partial<Pick<NotificationRow, "read_at">>
      >;
      account_deletion_requests: Table<
        AccountDeletionRequestRow,
        Partial<Pick<AccountDeletionRequestRow, "reason">>,
        Partial<Pick<AccountDeletionRequestRow, "status">>
      >;
      admin_activity: Table<
        AdminActivityRow,
        // Nobody writes a line of the log through the web API.
        never,
        never
      >;
      enquiry_notes: Table<
        EnquiryNoteRow,
        Pick<EnquiryNoteRow, "enquiry_id" | "note">,
        never
      >;
      admin_preferences: Table<
        AdminPreferencesRow,
        Partial<
          Pick<
            AdminPreferencesRow,
            "page_size" | "analytics_range" | "vehicle_view"
          >
        >,
        Partial<
          Pick<
            AdminPreferencesRow,
            "page_size" | "analytics_range" | "vehicle_view"
          >
        >
      >;
    };
    Views: Record<never, never>;
    Functions: {
      admin_overview: { Args: Record<never, never>; Returns: Json };
      admin_trends: {
        Args: { p_since?: string | null; p_bucket?: string };
        Returns: Json;
      };
      admin_rankings: { Args: { p_limit?: number }; Returns: Json };
      admin_customers: {
        Args: {
          p_search?: string | null;
          p_role?: string | null;
          p_sort?: string;
          p_limit?: number;
          p_offset?: number;
          p_id?: string | null;
        };
        Returns: AdminCustomerRow[];
      };
      admin_reorder_vehicle_images: {
        Args: { p_vehicle: string; p_ids: string[] };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
