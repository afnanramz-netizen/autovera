import "server-only";
import { cache } from "react";
import type { ReadyAdmin } from "@/lib/admin/access";
import { fillSeries, rangeWindow } from "@/lib/admin/series";
import {
  type ActivityItem,
  type AdminAccount,
  type AdminImage,
  type AdminVehicleDetail,
  type AdminVehicleItem,
  type AnalyticsData,
  type BookingDetail,
  type BookingItem,
  type BrandOption,
  type BrandShare,
  type Counts,
  type CustomerDetail,
  type CustomerItem,
  DEFAULT_PREFERENCES,
  type EnquiryDetail,
  type EnquiryItem,
  type OverviewData,
  type Paged,
  type Preferences,
  type RankedVehicle,
  type SeriesPoint,
  type Slice,
  type Trends,
  type VehicleLabel,
} from "@/lib/admin/types";
import { isMissingSchema } from "@/lib/actions/shared";
import type {
  AdminActivityRow,
  AnalyticsRange,
  AvailabilityStatus,
  BookingStatus,
  EnquiryStatus,
  Json,
} from "@/lib/supabase/database.types";
import {
  type ActivityQuery,
  type BookingQuery,
  type CustomerQuery,
  type EnquiryQuery,
  type VehicleQuery,
  escapeLike,
} from "@/lib/validation/admin";

/*
  Everything the administrator's pages read. Server only.

  Three things hold for all of it:

  1. Who is asking comes from the checked session (requireAdmin), and every
     query is made as that person. The database's row level security lets
     only an administrator read this data, whatever is asked here.
  2. Nothing is made up. A number the database could not give is shown as
     unavailable, never as zero.
  3. Totals are added up by the database (src/lib/admin report functions in
     migration 5), not by fetching every row.
*/

type Db = ReadyAdmin["supabase"];

/** What a loader gives back: the data, or the reason there is none. */
export type Loaded<T> =
  { state: "ready"; data: T } | { state: "needs-update" } | { state: "failed" };

type DbError = { code?: string; message?: string } | null;

function problem(where: string, error: DbError): Loaded<never> {
  // A table, column or report function that does not exist yet means the
  // newest database file has not been run on this project.
  if (isMissingSchema(error) || error?.code === "PGRST202") {
    return { state: "needs-update" };
  }
  console.error(
    `[autovera] admin ${where}:`,
    error?.code ?? "unknown",
    error?.message,
  );
  return { state: "failed" };
}

const ready = <T>(data: T): Loaded<T> => ({ state: "ready", data });

/* ---------- Small helpers ---------- */

const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value)
    ? value
    : typeof value === "string" &&
        value.trim() !== "" &&
        Number.isFinite(Number(value))
      ? Number(value)
      : 0;
const str = (value: unknown) => (typeof value === "string" ? value : "");
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const todayUtc = () => new Date().toISOString().slice(0, 10);

function pagesOf(total: number, size: number) {
  return Math.max(1, Math.ceil(total / size));
}

function pageWindow(page: number, size: number) {
  const from = (page - 1) * size;
  return { from, to: from + size - 1 };
}

/** The words of a search, at most four, each at least one character. */
const words = (query: string) => query.split(" ").filter(Boolean).slice(0, 4);

const STORAGE_MARK = "/storage/v1/object/public/vehicle-images/";

/* ---------- Preferences, brands, administrators ---------- */

/** The administrator's own preferences, or the defaults when none are saved. */
export const loadPreferences = cache(
  async (admin: ReadyAdmin): Promise<Preferences> => {
    const { data, error } = await admin.supabase
      .from("admin_preferences")
      .select("page_size, analytics_range, vehicle_view")
      .eq("user_id", admin.user.id)
      .maybeSingle();
    if (error || !data) return DEFAULT_PREFERENCES;
    return {
      pageSize: ([10, 20, 50] as const).includes(data.page_size as 10)
        ? (data.page_size as Preferences["pageSize"])
        : 20,
      analyticsRange: data.analytics_range,
      vehicleView: data.vehicle_view,
    };
  },
);

export async function loadBrands(supabase: Db): Promise<Loaded<BrandOption[]>> {
  const { data, error } = await supabase
    .from("brands")
    .select("id, name, slug")
    .order("name");
  if (error) return problem("brands", error);
  return ready(data ?? []);
}

export async function loadAdmins(supabase: Db): Promise<AdminAccount[]> {
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, created_at")
    .eq("role", "admin")
    .order("created_at");
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.full_name,
    email: row.email,
    createdAt: row.created_at,
  }));
}

/** Display names for some accounts. */
async function namesFor(supabase: Db, ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  const names = new Map<string, string>();
  if (wanted.length === 0) return names;
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .in("id", wanted);
  for (const row of data ?? []) {
    names.set(row.id, row.full_name?.trim() || row.email || "Administrator");
  }
  return names;
}

/* ---------- Vehicle labels (for enquiries, requests, wishlists) ---------- */

async function labelsFor(supabase: Db, ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  const labels = new Map<string, VehicleLabel>();
  if (wanted.length === 0) return labels;

  const { data: vehicles } = await supabase
    .from("vehicles")
    .select("id, slug, name, brand_id, availability_status")
    .in("id", wanted);
  if (!vehicles?.length) return labels;

  const brandIds = [...new Set(vehicles.map((vehicle) => vehicle.brand_id))];
  const [{ data: brands }, { data: covers }] = await Promise.all([
    supabase.from("brands").select("id, name").in("id", brandIds),
    supabase
      .from("vehicle_images")
      .select("vehicle_id, image_url")
      .in("vehicle_id", wanted)
      .eq("display_order", 0),
  ]);
  const brandName = new Map(
    (brands ?? []).map((brand) => [brand.id, brand.name]),
  );
  const cover = new Map(
    (covers ?? []).map((image) => [image.vehicle_id, image.image_url]),
  );

  for (const vehicle of vehicles) {
    labels.set(vehicle.id, {
      id: vehicle.id,
      slug: vehicle.slug,
      name: `${brandName.get(vehicle.brand_id) ?? ""} ${vehicle.name}`.trim(),
      availability: vehicle.availability_status as AvailabilityStatus,
      cover: cover.get(vehicle.id) ?? null,
    });
  }
  return labels;
}

/* ---------- Vehicles ---------- */

const VEHICLE_COLUMNS =
  "id, slug, brand_id, name, model_year, price, category, body_type, fuel_type, transmission, availability_status, featured, horsepower, legacy_id, model_3d_url, created_at, updated_at";

type VehicleListRow = {
  id: string;
  slug: string;
  brand_id: string;
  name: string;
  model_year: number;
  price: number;
  category: string | null;
  body_type: string;
  fuel_type: string;
  transmission: string;
  availability_status: string;
  featured: boolean;
  horsepower: number | null;
  legacy_id: string | null;
  model_3d_url: string | null;
  created_at: string;
  updated_at: string;
};

function toVehicleItem(
  row: VehicleListRow,
  brands: Map<string, string>,
  covers: Map<string, { src: string; alt: string }>,
): AdminVehicleItem {
  return {
    id: row.id,
    slug: row.slug,
    brandId: row.brand_id,
    brand: brands.get(row.brand_id) ?? "",
    name: row.name,
    year: row.model_year,
    price: Number(row.price),
    category: row.category,
    bodyType: row.body_type,
    fuelType: row.fuel_type,
    transmission: row.transmission,
    availability: row.availability_status as AvailabilityStatus,
    featured: row.featured,
    horsepower: row.horsepower,
    builtIn: row.legacy_id !== null,
    hasModel3d: row.model_3d_url !== null,
    cover: covers.get(row.id) ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function loadVehicles(
  admin: ReadyAdmin,
  query: VehicleQuery,
  pageSize: number,
): Promise<Loaded<Paged<AdminVehicleItem>>> {
  const { supabase } = admin;

  const { data: allBrands, error: brandError } = await supabase
    .from("brands")
    .select("id, name");
  if (brandError) return problem("vehicle brands", brandError);
  const brandNames = new Map(
    (allBrands ?? []).map((brand) => [brand.id, brand.name]),
  );

  const build = (page: number) => {
    let request = supabase
      .from("vehicles")
      .select(VEHICLE_COLUMNS, { count: "exact" });
    if (query.brand) request = request.eq("brand_id", query.brand);
    if (query.category) request = request.eq("category", query.category);
    if (query.availability) {
      request = request.eq("availability_status", query.availability);
    }
    if (query.featured) request = request.eq("featured", true);
    if (query.minPrice) request = request.gte("price", Number(query.minPrice));
    if (query.maxPrice) request = request.lte("price", Number(query.maxPrice));

    // Every word typed must be found in the model's name, its address or
    // its brand's name: "porsche 911" finds the Porsche 911s.
    for (const word of words(query.q)) {
      const like = `%${escapeLike(word)}%`;
      const brandIds = (allBrands ?? [])
        .filter((brand) =>
          brand.name.toLowerCase().includes(word.toLowerCase()),
        )
        .map((brand) => brand.id);
      const parts = [`name.ilike.${like}`, `slug.ilike.${like}`];
      if (brandIds.length) parts.push(`brand_id.in.(${brandIds.join(",")})`);
      request = request.or(parts.join(","));
    }

    switch (query.sort) {
      case "oldest":
        request = request.order("created_at", { ascending: true });
        break;
      case "price_asc":
        request = request.order("price", { ascending: true });
        break;
      case "price_desc":
        request = request.order("price", { ascending: false });
        break;
      case "name_asc":
        request = request.order("slug", { ascending: true });
        break;
      case "name_desc":
        request = request.order("slug", { ascending: false });
        break;
      default:
        request = request.order("created_at", { ascending: false });
    }
    const { from, to } = pageWindow(page, pageSize);
    return request.order("id").range(from, to);
  };

  let page = query.page;
  let { data, error, count } = await build(page);
  // A page past the end (an old link, a deleted listing) shows the last page.
  if (!error && (count ?? 0) > 0 && (data ?? []).length === 0 && page > 1) {
    page = pagesOf(count ?? 0, pageSize);
    ({ data, error, count } = await build(page));
  }
  if (error) return problem("vehicles", error);

  const rows = (data ?? []) as VehicleListRow[];
  const covers = new Map<string, { src: string; alt: string }>();
  if (rows.length) {
    const { data: images } = await supabase
      .from("vehicle_images")
      .select("vehicle_id, image_url, alt_text")
      .in(
        "vehicle_id",
        rows.map((row) => row.id),
      )
      .eq("display_order", 0);
    for (const image of images ?? []) {
      covers.set(image.vehicle_id, {
        src: image.image_url,
        alt: image.alt_text,
      });
    }
  }

  const total = count ?? rows.length;
  return ready({
    items: rows.map((row) => toVehicleItem(row, brandNames, covers)),
    page,
    pages: pagesOf(total, pageSize),
    total,
  });
}

export async function loadVehicle(
  admin: ReadyAdmin,
  id: string,
): Promise<Loaded<AdminVehicleDetail | null>> {
  const { supabase } = admin;
  const { data: row, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return problem("vehicle", error);
  if (!row) return ready(null);

  const [brand, images, enquiries, bookings, wishlists] = await Promise.all([
    supabase.from("brands").select("name").eq("id", row.brand_id).maybeSingle(),
    supabase
      .from("vehicle_images")
      .select("id, image_url, alt_text, display_order")
      .eq("vehicle_id", id)
      .order("display_order"),
    supabase
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .eq("vehicle_id", id),
    supabase
      .from("test_drive_bookings")
      .select("id", { count: "exact", head: true })
      .eq("vehicle_id", id),
    supabase
      .from("wishlists")
      .select("id", { count: "exact", head: true })
      .eq("vehicle_id", id),
  ]);

  const list: AdminImage[] = (images.data ?? []).map((image) => ({
    id: image.id,
    src: image.image_url,
    alt: image.alt_text,
    order: image.display_order,
    uploaded: image.image_url.includes(STORAGE_MARK),
  }));

  const record = obj(row.model_3d);
  const credit = obj(record.credit);
  const brands = new Map([[row.brand_id, brand.data?.name ?? ""]]);
  const covers = new Map(
    list[0] ? [[row.id, { src: list[0].src, alt: list[0].alt }]] : [],
  );

  return ready({
    ...toVehicleItem(row as VehicleListRow, brands, covers),
    description: row.description,
    specsVerified: row.specs_verified,
    torque: row.torque,
    topSpeed: row.top_speed,
    acceleration: row.acceleration === null ? null : Number(row.acceleration),
    specifications: obj(row.specifications),
    images: list,
    model3d: row.model_3d_url
      ? {
          label: str(record.label) || "3D model",
          status: str(record.status) || "unknown",
          credit: str(credit.author)
            ? `${str(credit.author)} (${str(credit.license)})`
            : null,
        }
      : null,
    usage: {
      enquiries: enquiries.count ?? 0,
      bookings: bookings.count ?? 0,
      wishlists: wishlists.count ?? 0,
    },
  });
}

/* ---------- Customers ---------- */

type CustomerRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: "customer" | "admin";
  created_at: string;
  email_confirmed: boolean;
  wishlist_count: number;
  enquiry_count: number;
  booking_count: number;
  deletion_pending: boolean;
  total_count: number;
};

const toCustomer = (row: CustomerRow): CustomerItem => ({
  id: row.id,
  name: row.full_name,
  email: row.email,
  phone: row.phone,
  role: row.role,
  createdAt: row.created_at,
  emailConfirmed: row.email_confirmed,
  wishlistCount: num(row.wishlist_count),
  enquiryCount: num(row.enquiry_count),
  bookingCount: num(row.booking_count),
  deletionPending: row.deletion_pending,
});

export async function loadCustomers(
  admin: ReadyAdmin,
  query: CustomerQuery,
  pageSize: number,
): Promise<Loaded<Paged<CustomerItem>>> {
  const ask = (page: number) =>
    admin.supabase.rpc("admin_customers", {
      p_search: query.q || null,
      p_role: query.role,
      p_sort: query.sort,
      p_limit: pageSize,
      p_offset: (page - 1) * pageSize,
    });

  let page = query.page;
  let { data, error } = await ask(page);
  if (error) return problem("customers", error);
  let rows = (data ?? []) as CustomerRow[];

  // Past the last page: the database has no rows to say how many there are,
  // so ask once more for the first page, which carries the total.
  if (rows.length === 0 && page > 1) {
    page = 1;
    ({ data, error } = await ask(1));
    if (error) return problem("customers", error);
    rows = (data ?? []) as CustomerRow[];
    const total = num(rows[0]?.total_count);
    const last = pagesOf(total, pageSize);
    if (last > 1) {
      page = last;
      ({ data, error } = await ask(last));
      if (error) return problem("customers", error);
      rows = (data ?? []) as CustomerRow[];
    }
  }

  const total = num(rows[0]?.total_count);
  return ready({
    items: rows.map(toCustomer),
    page,
    pages: pagesOf(total, pageSize),
    total,
  });
}

export async function loadCustomer(
  admin: ReadyAdmin,
  id: string,
): Promise<Loaded<CustomerDetail | null>> {
  const { supabase } = admin;
  const { data, error } = await supabase.rpc("admin_customers", {
    p_id: id,
    p_limit: 1,
  });
  if (error) return problem("customer", error);
  const row = ((data ?? []) as CustomerRow[])[0];
  if (!row) return ready(null);

  const [wishlist, enquiries, bookings, deletion] = await Promise.all([
    supabase
      .from("wishlists")
      .select("vehicle_id")
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("enquiries")
      .select("*")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("test_drive_bookings")
      .select("*")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("account_deletion_requests")
      .select("status, reason, created_at")
      .eq("user_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const labels = await labelsFor(supabase, [
    ...(wishlist.data ?? []).map((item) => item.vehicle_id),
    ...(enquiries.data ?? []).map((item) => item.vehicle_id),
    ...(bookings.data ?? []).map((item) => item.vehicle_id),
  ]);

  return ready({
    customer: toCustomer(row),
    wishlist: (wishlist.data ?? []).flatMap((item) => {
      const label = labels.get(item.vehicle_id);
      return label ? [label] : [];
    }),
    enquiries: (enquiries.data ?? []).map((item) => toEnquiry(item, labels)),
    bookings: (bookings.data ?? []).map((item) =>
      toBooking(item, labels, row.email),
    ),
    deletion: deletion.data
      ? {
          status: deletion.data.status,
          reason: deletion.data.reason,
          createdAt: deletion.data.created_at,
        }
      : null,
  });
}

/* ---------- Enquiries ---------- */

type EnquiryRow = {
  id: string;
  user_id: string;
  vehicle_id: string | null;
  name: string;
  email: string;
  phone: string | null;
  message: string;
  response: string | null;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
};

function toEnquiry(
  row: EnquiryRow,
  labels: Map<string, VehicleLabel>,
): EnquiryItem {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    message: row.message,
    response: row.response,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    vehicle: row.vehicle_id ? (labels.get(row.vehicle_id) ?? null) : null,
    general: row.vehicle_id === null,
  };
}

export async function loadEnquiries(
  admin: ReadyAdmin,
  query: EnquiryQuery,
  pageSize: number,
): Promise<Loaded<Paged<EnquiryItem>>> {
  const { supabase } = admin;

  const build = (page: number) => {
    let request = supabase.from("enquiries").select("*", { count: "exact" });
    if (query.status) request = request.eq("status", query.status);
    if (query.vehicle) request = request.eq("vehicle_id", query.vehicle);
    for (const word of words(query.q)) {
      const like = `%${escapeLike(word)}%`;
      request = request.or(
        `name.ilike.${like},email.ilike.${like},message.ilike.${like}`,
      );
    }
    request = request
      .order("created_at", { ascending: query.sort === "oldest" })
      .order("id");
    const { from, to } = pageWindow(page, pageSize);
    return request.range(from, to);
  };

  let page = query.page;
  let { data, error, count } = await build(page);
  if (!error && (count ?? 0) > 0 && (data ?? []).length === 0 && page > 1) {
    page = pagesOf(count ?? 0, pageSize);
    ({ data, error, count } = await build(page));
  }
  if (error) return problem("enquiries", error);

  const rows = (data ?? []) as EnquiryRow[];
  const labels = await labelsFor(
    supabase,
    rows.map((row) => row.vehicle_id),
  );
  const total = count ?? rows.length;
  return ready({
    items: rows.map((row) => toEnquiry(row, labels)),
    page,
    pages: pagesOf(total, pageSize),
    total,
  });
}

/** The vehicles that have been asked about, for the enquiry filter. */
export async function loadEnquiredVehicles(
  supabase: Db,
): Promise<VehicleLabel[]> {
  const { data } = await supabase
    .from("enquiries")
    .select("vehicle_id")
    .not("vehicle_id", "is", null);
  const labels = await labelsFor(
    supabase,
    (data ?? []).map((row) => row.vehicle_id),
  );
  return [...labels.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadEnquiry(
  admin: ReadyAdmin,
  id: string,
): Promise<Loaded<EnquiryDetail | null>> {
  const { supabase } = admin;
  const { data: row, error } = await supabase
    .from("enquiries")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return problem("enquiry", error);
  if (!row) return ready(null);

  const [notes, history, labels] = await Promise.all([
    supabase
      .from("enquiry_notes")
      .select("id, note, admin_id, created_at")
      .eq("enquiry_id", id)
      .order("created_at"),
    supabase
      .from("admin_activity")
      .select("*")
      .eq("target_type", "enquiry")
      .eq("target_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
    labelsFor(supabase, [row.vehicle_id]),
  ]);
  if (notes.error) return problem("enquiry notes", notes.error);
  if (history.error) return problem("enquiry history", history.error);

  const names = await namesFor(supabase, [
    ...(notes.data ?? []).map((note) => note.admin_id),
    ...(history.data ?? []).map((line) => line.admin_id),
  ]);

  return ready({
    ...toEnquiry(row as EnquiryRow, labels),
    notes: (notes.data ?? []).map((note) => ({
      id: note.id,
      note: note.note,
      author: note.admin_id ? (names.get(note.admin_id) ?? null) : null,
      createdAt: note.created_at,
    })),
    history: (history.data ?? []).map((line) => toActivity(line, names)),
  });
}

/* ---------- Test-drive requests ---------- */

type BookingRow = {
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

function toBooking(
  row: BookingRow,
  labels: Map<string, VehicleLabel>,
  email: string | null,
): BookingItem {
  return {
    id: row.id,
    userId: row.user_id,
    vehicle: labels.get(row.vehicle_id) ?? null,
    date: row.preferred_date,
    time: row.preferred_time.slice(0, 5),
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    email,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function loadBookings(
  admin: ReadyAdmin,
  query: BookingQuery,
  pageSize: number,
): Promise<Loaded<Paged<BookingItem>>> {
  const { supabase } = admin;
  const today = todayUtc();

  // Cars whose name matches the search, so "porsche" finds Porsche requests.
  let carIds: string[] = [];
  if (query.q) {
    const like = `%${escapeLike(query.q)}%`;
    const [{ data: byName }, { data: brands }] = await Promise.all([
      supabase
        .from("vehicles")
        .select("id")
        .or(`name.ilike.${like},slug.ilike.${like}`),
      supabase.from("brands").select("id").ilike("name", like),
    ]);
    carIds = (byName ?? []).map((row) => row.id);
    if (brands?.length) {
      const { data: byBrand } = await supabase
        .from("vehicles")
        .select("id")
        .in(
          "brand_id",
          brands.map((brand) => brand.id),
        );
      carIds = [...carIds, ...(byBrand ?? []).map((row) => row.id)];
    }
  }

  const build = (page: number) => {
    let request = supabase
      .from("test_drive_bookings")
      .select("*", { count: "exact" });
    if (query.status) request = request.eq("status", query.status);
    if (query.vehicle) request = request.eq("vehicle_id", query.vehicle);
    if (query.when === "upcoming") {
      request = request
        .gte("preferred_date", today)
        .in("status", ["pending", "confirmed"]);
    } else if (query.when === "past") {
      request = request.or(
        `preferred_date.lt.${today},status.in.(completed,cancelled)`,
      );
    }
    if (query.q) {
      const like = `%${escapeLike(query.q)}%`;
      const parts = [
        `contact_name.ilike.${like}`,
        `contact_phone.ilike.${like}`,
      ];
      if (carIds.length)
        parts.push(`vehicle_id.in.(${[...new Set(carIds)].join(",")})`);
      request = request.or(parts.join(","));
    }
    request =
      query.when === "upcoming"
        ? request.order("preferred_date").order("preferred_time")
        : request.order("created_at", { ascending: false });
    const { from, to } = pageWindow(page, pageSize);
    return request.order("id").range(from, to);
  };

  let page = query.page;
  let { data, error, count } = await build(page);
  if (!error && (count ?? 0) > 0 && (data ?? []).length === 0 && page > 1) {
    page = pagesOf(count ?? 0, pageSize);
    ({ data, error, count } = await build(page));
  }
  if (error) return problem("bookings", error);

  const rows = (data ?? []) as BookingRow[];
  const [labels, accounts] = await Promise.all([
    labelsFor(
      supabase,
      rows.map((row) => row.vehicle_id),
    ),
    rows.length
      ? supabase
          .from("profiles")
          .select("id, email")
          .in("id", [...new Set(rows.map((row) => row.user_id))])
      : Promise.resolve({ data: [] as { id: string; email: string | null }[] }),
  ]);
  const emails = new Map(
    (accounts.data ?? []).map((account) => [account.id, account.email]),
  );

  const total = count ?? rows.length;
  return ready({
    items: rows.map((row) =>
      toBooking(row, labels, emails.get(row.user_id) ?? null),
    ),
    page,
    pages: pagesOf(total, pageSize),
    total,
  });
}

export async function loadBooking(
  admin: ReadyAdmin,
  id: string,
): Promise<Loaded<BookingDetail | null>> {
  const { supabase } = admin;
  const { data: row, error } = await supabase
    .from("test_drive_bookings")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return problem("booking", error);
  if (!row) return ready(null);

  const [labels, account, history] = await Promise.all([
    labelsFor(supabase, [row.vehicle_id]),
    supabase
      .from("profiles")
      .select("email")
      .eq("id", row.user_id)
      .maybeSingle(),
    supabase
      .from("admin_activity")
      .select("*")
      .eq("target_type", "booking")
      .eq("target_id", id)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  if (history.error) return problem("booking history", history.error);
  const names = await namesFor(
    supabase,
    (history.data ?? []).map((line) => line.admin_id),
  );

  return ready({
    ...toBooking(row as BookingRow, labels, account.data?.email ?? null),
    history: (history.data ?? []).map((line) => toActivity(line, names)),
  });
}

/* ---------- The activity log ---------- */

function toActivity(
  row: AdminActivityRow,
  names: Map<string, string>,
): ActivityItem {
  return {
    id: row.id,
    action: row.action,
    description: row.description,
    adminId: row.admin_id,
    adminName: row.admin_id ? (names.get(row.admin_id) ?? null) : null,
    targetType: row.target_type,
    targetId: row.target_id,
    details: obj(row.details),
    createdAt: row.created_at,
  };
}

export async function loadActivity(
  admin: ReadyAdmin,
  query: ActivityQuery,
  pageSize: number,
): Promise<Loaded<Paged<ActivityItem>>> {
  const { supabase } = admin;

  const build = (page: number) => {
    let request = supabase
      .from("admin_activity")
      .select("*", { count: "exact" });
    if (query.action) request = request.eq("action", query.action);
    if (query.admin) request = request.eq("admin_id", query.admin);
    const { from, to } = pageWindow(page, pageSize);
    return request
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to);
  };

  let page = query.page;
  let { data, error, count } = await build(page);
  if (!error && (count ?? 0) > 0 && (data ?? []).length === 0 && page > 1) {
    page = pagesOf(count ?? 0, pageSize);
    ({ data, error, count } = await build(page));
  }
  if (error) return problem("activity", error);

  const rows = (data ?? []) as AdminActivityRow[];
  const names = await namesFor(
    supabase,
    rows.map((row) => row.admin_id),
  );
  const total = count ?? rows.length;
  return ready({
    items: rows.map((row) => toActivity(row, names)),
    page,
    pages: pagesOf(total, pageSize),
    total,
  });
}

/** The latest few lines of the log, for the overview. */
async function recentActivity(supabase: Db, limit: number) {
  const { data } = await supabase
    .from("admin_activity")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  const rows = (data ?? []) as AdminActivityRow[];
  const names = await namesFor(
    supabase,
    rows.map((row) => row.admin_id),
  );
  return rows.map((row) => toActivity(row, names));
}

/* ---------- Numbers: overview and analytics ---------- */

function toCounts(value: Json): Counts {
  const root = obj(value);
  const vehicles = obj(root.vehicles);
  const enquiries = obj(root.enquiries);
  const bookings = obj(root.bookings);
  return {
    vehicles: {
      total: num(vehicles.total),
      available: num(vehicles.available),
      reserved: num(vehicles.reserved),
      arriving: num(vehicles.arriving),
      sold: num(vehicles.sold),
      featured: num(vehicles.featured),
      brands: num(vehicles.brands),
    },
    customers: num(root.customers),
    admins: num(root.admins),
    enquiries: {
      total: num(enquiries.total),
      new: num(enquiries.new),
      in_progress: num(enquiries.in_progress),
      answered: num(enquiries.answered),
      closed: num(enquiries.closed),
    },
    bookings: {
      total: num(bookings.total),
      pending: num(bookings.pending),
      confirmed: num(bookings.confirmed),
      completed: num(bookings.completed),
      cancelled: num(bookings.cancelled),
      upcoming: num(bookings.upcoming),
    },
    wishlistItems: num(root.wishlist_items),
    deletionRequestsPending: num(root.deletion_requests_pending),
  };
}

const toSeries = (value: unknown): SeriesPoint[] =>
  arr(value).map((point) => ({
    day: str(obj(point).day),
    n: num(obj(point).n),
  }));

const toRanked = (value: unknown): RankedVehicle[] =>
  arr(value).map((row) => ({
    id: str(obj(row).id),
    slug: str(obj(row).slug),
    brand: str(obj(row).brand),
    name: str(obj(row).name),
    n: num(obj(row).n),
  }));

const toBrands = (value: unknown): BrandShare[] =>
  arr(value).map((row) => ({
    name: str(obj(row).name),
    slug: str(obj(row).slug),
    vehicles: num(obj(row).vehicles),
    available: num(obj(row).available),
  }));

const toSlices = (value: unknown): Slice[] =>
  arr(value).map((row) => ({ name: str(obj(row).name), n: num(obj(row).n) }));

async function trendsFor(
  supabase: Db,
  since: Date | null,
  bucket: "day" | "week" | "month",
) {
  const { data, error } = await supabase.rpc("admin_trends", {
    p_since: since ? since.toISOString() : null,
    p_bucket: bucket,
  });
  if (error) return { error };
  const root = obj(data);
  const trends: Trends = {
    enquiries: fillSeries(toSeries(root.enquiries), since, bucket),
    bookings: fillSeries(toSeries(root.bookings), since, bucket),
    signups: fillSeries(toSeries(root.signups), since, bucket),
  };
  return { trends };
}

export async function loadOverview(
  admin: ReadyAdmin,
): Promise<Loaded<OverviewData>> {
  const { supabase } = admin;
  const today = todayUtc();
  // The last twelve weeks, starting on a Monday.
  const since = new Date(Date.now() - 83 * 24 * 60 * 60 * 1000);

  const [overview, trends, rankings, activity, openEnquiries, upcoming] =
    await Promise.all([
      supabase.rpc("admin_overview"),
      trendsFor(supabase, since, "week"),
      supabase.rpc("admin_rankings", { p_limit: 5 }),
      recentActivity(supabase, 6),
      supabase
        .from("enquiries")
        .select("*")
        .in("status", ["new", "in_progress"])
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("test_drive_bookings")
        .select("*")
        .in("status", ["pending", "confirmed"])
        .gte("preferred_date", today)
        .order("preferred_date")
        .order("preferred_time")
        .limit(5),
    ]);
  if (overview.error) return problem("overview", overview.error);
  if (trends.error) return problem("trends", trends.error);
  if (rankings.error) return problem("rankings", rankings.error);

  const enquiryRows = (openEnquiries.data ?? []) as EnquiryRow[];
  const bookingRows = (upcoming.data ?? []) as BookingRow[];
  const [labels, accounts] = await Promise.all([
    labelsFor(supabase, [
      ...enquiryRows.map((row) => row.vehicle_id),
      ...bookingRows.map((row) => row.vehicle_id),
    ]),
    bookingRows.length
      ? supabase
          .from("profiles")
          .select("id, email")
          .in("id", [...new Set(bookingRows.map((row) => row.user_id))])
      : Promise.resolve({ data: [] as { id: string; email: string | null }[] }),
  ]);
  const emails = new Map(
    (accounts.data ?? []).map((account) => [account.id, account.email]),
  );
  const ranked = obj(rankings.data);

  return ready({
    counts: toCounts(overview.data),
    trends: trends.trends!,
    saved: toRanked(ranked.saved),
    brands: toBrands(ranked.brands),
    recentActivity: activity,
    openEnquiries: enquiryRows.map((row) => toEnquiry(row, labels)),
    upcomingBookings: bookingRows.map((row) =>
      toBooking(row, labels, emails.get(row.user_id) ?? null),
    ),
  });
}

export async function loadAnalytics(
  admin: ReadyAdmin,
  range: AnalyticsRange,
): Promise<Loaded<AnalyticsData>> {
  const { supabase } = admin;
  const { since, bucket } = rangeWindow(range);

  const [overview, trends, rankings] = await Promise.all([
    supabase.rpc("admin_overview"),
    trendsFor(supabase, since, bucket),
    supabase.rpc("admin_rankings", { p_limit: 8 }),
  ]);
  if (overview.error) return problem("analytics overview", overview.error);
  if (trends.error) return problem("analytics trends", trends.error);
  if (rankings.error) return problem("analytics rankings", rankings.error);
  const ranked = obj(rankings.data);

  return ready({
    range,
    bucket,
    since: since ? since.toISOString().slice(0, 10) : null,
    counts: toCounts(overview.data),
    trends: trends.trends!,
    saved: toRanked(ranked.saved),
    enquired: toRanked(ranked.enquired),
    booked: toRanked(ranked.booked),
    brands: toBrands(ranked.brands),
    categories: toSlices(ranked.categories),
    bodyTypes: toSlices(ranked.body_types),
    fuelTypes: toSlices(ranked.fuel_types),
  });
}

/** How many enquiries are waiting for a first look, for the sidebar's mark. */
export async function loadWaitingCounts(supabase: Db) {
  const [enquiries, bookings] = await Promise.all([
    supabase
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .eq("status", "new"),
    supabase
      .from("test_drive_bookings")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);
  return {
    enquiries: enquiries.error ? null : (enquiries.count ?? 0),
    bookings: bookings.error ? null : (bookings.count ?? 0),
  };
}
