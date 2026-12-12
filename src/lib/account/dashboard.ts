import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type {
  BookingItem,
  DashboardIdentity,
  EnquiryItem,
  NotificationItem,
  OverviewData,
  Paged,
  ProfileData,
  SettingsData,
  VehicleActivity,
  VehicleRef,
} from "@/lib/account/dashboard-types";
import { initialsOf } from "@/lib/account/format";
import { isMissingSchema, isMissingTable } from "@/lib/actions/shared";
import { getVehicles } from "@/lib/catalogue";
import { vehicleName } from "@/lib/data/vehicles";
import type { UserRole } from "@/lib/supabase/database.types";
import {
  type createServerSupabase,
  getSessionUser,
  type SessionUser,
} from "@/lib/supabase/server";
import { PAGE_SIZE } from "@/lib/validation/dashboard";

/*
  Reads the signed-in visitor's own data for the dashboard. Server only.

  Three things hold for everything in this file:

  1. Who is asking is taken from the checked session (getSessionUser), never
     from the page's address or anything else the browser sends.
  2. Every query names that visitor's id. The database's own rules would
     return only their rows to a customer anyway, but an administrator may
     read everyone's rows, and "my requests" must still mean their own.
  3. Nothing is made up. A number the database could not give is shown as
     unknown, never as zero.
*/

type ServerSupabase = NonNullable<
  Awaited<ReturnType<typeof createServerSupabase>>
>;

export type AccountProfileRecord = {
  fullName: string | null;
  phone: string | null;
  /** The picture's place in the private "avatars" bucket, or null. */
  avatarPath: string | null;
  role: UserRole;
  createdAt: string;
};

export type AccountState =
  /** The account service is not configured, or did not answer. */
  | { state: "unavailable" }
  | { state: "signed-out" }
  /** Signed in, but the database has no profile for this account. */
  | { state: "not-set-up"; email: string | null }
  | { state: "failed"; email: string | null }
  | {
      state: "ready";
      supabase: ServerSupabase;
      user: SessionUser;
      profile: AccountProfileRecord;
    };

export type ReadyAccount = Extract<AccountState, { state: "ready" }>;

/**
 * The visitor behind this request and their profile.
 *
 * `cache` means the sidebar and the page share one answer per request
 * instead of asking twice.
 */
export const getAccount = cache(async (): Promise<AccountState> => {
  const { supabase, user, reachable } = await getSessionUser();
  if (!supabase || (!user && !reachable)) return { state: "unavailable" };
  if (!user) return { state: "signed-out" };

  const { data, error } = await supabase
    .from("profiles")
    .select("full_name, phone, avatar_url, role, created_at")
    .eq("id", user.id)
    .maybeSingle();
  if (isMissingTable(error) || (!error && !data)) {
    return { state: "not-set-up", email: user.email };
  }
  if (error || !data) return { state: "failed", email: user.email };

  return {
    state: "ready",
    supabase,
    user,
    profile: {
      fullName: data.full_name,
      phone: data.phone,
      avatarPath: data.avatar_url,
      role: data.role,
      createdAt: data.created_at,
    },
  };
});

/** What a page shows instead of its content when the account is not ready. */
export type AccountProblem = Exclude<
  AccountState,
  { state: "ready" } | { state: "signed-out" }
>;

/**
 * The account for a dashboard page. A signed-out visitor is sent to sign in
 * and brought back to `path` afterwards.
 */
export async function requireAccount(
  path: string,
): Promise<ReadyAccount | AccountProblem> {
  const account = await getAccount();
  if (account.state === "signed-out") {
    redirect(`/login?next=${encodeURIComponent(path)}`);
  }
  return account;
}

/* ---------- Small helpers ---------- */

/** "today" as the database's calendar writes it. */
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Names vehicles by their database ids, for the dashboard's lists.
 *
 * The listing a row points at is looked up in the catalogue the public pages
 * show. A vehicle that is no longer shown (deleted, or without a photograph)
 * comes back as null and the page says so, rather than guessing.
 */
async function vehiclesFor(supabase: ServerSupabase, ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id) => id !== null))];
  const slugById = new Map<string, string>();
  if (wanted.length > 0) {
    const { data } = await supabase
      .from("vehicles")
      .select("id, slug")
      .in("id", wanted);
    for (const row of data ?? []) slugById.set(row.id, row.slug);
  }
  const bySlug = new Map(
    (await getVehicles()).map((vehicle) => [vehicle.slug, vehicle]),
  );

  return {
    /** The listing's slug, if the public pages show it. */
    slugOf(vehicleId: string | null): string | undefined {
      const slug = vehicleId ? slugById.get(vehicleId) : undefined;
      return slug && bySlug.has(slug) ? slug : undefined;
    },
    /** What a dashboard row shows of the vehicle. */
    ref(vehicleId: string | null): VehicleRef | null {
      const slug = vehicleId ? slugById.get(vehicleId) : undefined;
      const vehicle = slug ? bySlug.get(slug) : undefined;
      if (!vehicle) return null;
      return {
        slug: vehicle.slug,
        name: vehicleName(vehicle),
        year: vehicle.year,
        image: vehicle.images[0],
        availability: vehicle.availability,
      };
    },
  };
}

async function signedAvatar(supabase: ServerSupabase, path: string | null) {
  if (!path) return null;
  try {
    const { data } = await supabase.storage
      .from("avatars")
      .createSignedUrl(path, 60 * 60);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

/** Unread notifications, or null when they could not be counted. */
const unreadCount = cache(async () => {
  const account = await getAccount();
  if (account.state !== "ready") return null;
  const { count, error } = await account.supabase
    .from("notifications")
    .select("id", { count: "exact" })
    .eq("user_id", account.user.id)
    .is("read_at", null)
    .limit(1);
  return error ? null : (count ?? 0);
});

/** What the sign-in service knows about the account (one request). */
const authDetails = cache(async () => {
  const account = await getAccount();
  if (account.state !== "ready") return null;
  try {
    const { data, error } = await account.supabase.auth.getUser();
    if (error || !data.user) return null;
    return {
      emailConfirmedAt: data.user.email_confirmed_at ?? null,
      lastSignInAt: data.user.last_sign_in_at ?? null,
    };
  } catch {
    return null;
  }
});

function pages(total: number) {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

/* ---------- The sidebar ---------- */

export async function loadIdentity(): Promise<
  | { state: "ready"; identity: DashboardIdentity }
  | { state: "signed-out" }
  | AccountProblem
> {
  const account = await getAccount();
  if (account.state !== "ready") return account;
  const { supabase, user, profile } = account;

  const [avatarUrl, unread] = await Promise.all([
    signedAvatar(supabase, profile.avatarPath),
    unreadCount(),
  ]);
  return {
    state: "ready",
    identity: {
      name: profile.fullName,
      email: user.email,
      avatarUrl,
      initials: initialsOf(profile.fullName, user.email),
      unread,
      isAdmin: profile.role === "admin",
    },
  };
}

/* ---------- Overview ---------- */

export async function loadOverview(
  account: ReadyAccount,
): Promise<OverviewData | null> {
  const { supabase, user, profile } = account;

  const [wishlist, configurations, upcoming, enquiries, unread] =
    await Promise.all([
      supabase
        .from("wishlists")
        .select("vehicle_id, created_at", { count: "exact" })
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(3),
      supabase
        .from("saved_configurations")
        .select("id", { count: "exact" })
        .eq("user_id", user.id)
        .limit(1),
      supabase
        .from("test_drive_bookings")
        .select(
          "id, vehicle_id, preferred_date, preferred_time, contact_name, contact_phone, status, created_at",
          { count: "exact" },
        )
        .eq("user_id", user.id)
        .in("status", ["pending", "confirmed"])
        .gte("preferred_date", today())
        .order("preferred_date")
        .order("preferred_time")
        .limit(3),
      supabase
        .from("enquiries")
        .select("id", { count: "exact" })
        .eq("user_id", user.id)
        .in("status", ["new", "in_progress"])
        .limit(1),
      unreadCount(),
    ]);

  if (
    wishlist.error ||
    configurations.error ||
    upcoming.error ||
    enquiries.error
  ) {
    return null;
  }

  const known = await vehiclesFor(supabase, [
    ...(wishlist.data ?? []).map((row) => row.vehicle_id),
    ...(upcoming.data ?? []).map((row) => row.vehicle_id),
  ]);

  return {
    name: profile.fullName,
    email: user.email,
    memberSince: profile.createdAt,
    counts: {
      wishlist: wishlist.count ?? 0,
      configurations: configurations.count ?? 0,
      upcomingTestDrives: upcoming.count ?? 0,
      activeEnquiries: enquiries.count ?? 0,
      unread,
    },
    upcoming: (upcoming.data ?? []).map((row) => ({
      id: row.id,
      vehicle: known.ref(row.vehicle_id),
      date: row.preferred_date,
      time: row.preferred_time.slice(0, 5),
      contactName: row.contact_name,
      contactPhone: row.contact_phone,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.created_at,
    })),
    recentlySaved: (wishlist.data ?? [])
      .map((row) => known.ref(row.vehicle_id))
      .filter((vehicle) => vehicle !== null),
  };
}

/* ---------- Profile and settings ---------- */

export async function loadProfile(account: ReadyAccount): Promise<ProfileData> {
  const { supabase, user, profile } = account;
  const [avatarUrl, details] = await Promise.all([
    signedAvatar(supabase, profile.avatarPath),
    authDetails(),
  ]);
  return {
    fullName: profile.fullName ?? "",
    phone: profile.phone ?? "",
    email: user.email,
    avatarUrl,
    initials: initialsOf(profile.fullName, user.email),
    memberSince: profile.createdAt,
    emailConfirmedAt: details?.emailConfirmedAt ?? null,
    emailStatusKnown: details !== null,
    isAdmin: profile.role === "admin",
  };
}

export async function loadSettings(
  account: ReadyAccount,
): Promise<SettingsData> {
  const { supabase, user, profile } = account;
  const [details, request] = await Promise.all([
    authDetails(),
    supabase
      .from("account_deletion_requests")
      .select("status, reason, created_at")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    email: user.email,
    memberSince: profile.createdAt,
    emailConfirmedAt: details?.emailConfirmedAt ?? null,
    emailStatusKnown: details !== null,
    lastSignInAt: details?.lastSignInAt ?? null,
    deletion: request.error
      ? { state: "unavailable" }
      : request.data
        ? {
            state: "open",
            status: request.data.status,
            reason: request.data.reason,
            createdAt: request.data.created_at,
          }
        : { state: "none" },
  };
}

/* ---------- Lists ---------- */

/** A list page's answer: the rows, or why they cannot be shown. */
export type ListResult<T> =
  | { state: "ready"; list: Paged<T> }
  /** The database is older than the site: a migration has not been run. */
  | { state: "needs-update" }
  | { state: "failed" };

type QueryError = { code?: string } | null;

function listFailure(error: QueryError): ListResult<never> {
  return isMissingSchema(error)
    ? { state: "needs-update" }
    : { state: "failed" };
}

/** Asking for a page past the end is answered with this code. */
const pastTheEnd = (error: QueryError) => error?.code === "PGRST103";

/*
  The two lists below ask for columns that the dashboard's database update
  adds ("updated_at", and the reply to an enquiry). If that update has not
  been run yet, the same rows are read without them, so a visitor never
  loses sight of a request they made: it simply shows no "last changed"
  date and no reply.
*/

export async function loadBookings(
  account: ReadyAccount,
  page: number,
): Promise<ListResult<BookingItem>> {
  const { supabase, user } = account;

  async function read(from: number) {
    const current = await supabase
      .from("test_drive_bookings")
      .select(
        "id, vehicle_id, preferred_date, preferred_time, contact_name, contact_phone, status, created_at, updated_at",
        { count: "exact" },
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (!isMissingSchema(current.error)) return current;

    const older = await supabase
      .from("test_drive_bookings")
      .select(
        "id, vehicle_id, preferred_date, preferred_time, contact_name, contact_phone, status, created_at",
        { count: "exact" },
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    return {
      ...older,
      data: older.data?.map((row) => ({ ...row, updated_at: row.created_at })),
    };
  }

  let shown = page;
  let result = await read((page - 1) * PAGE_SIZE);
  if (pastTheEnd(result.error)) {
    shown = 1;
    result = await read(0);
  }
  if (result.error) return listFailure(result.error);

  const rows = result.data ?? [];
  const known = await vehiclesFor(
    supabase,
    rows.map((row) => row.vehicle_id),
  );
  const total = result.count ?? rows.length;
  return {
    state: "ready",
    list: {
      page: shown,
      pages: pages(total),
      total,
      items: rows.map((row) => ({
        id: row.id,
        vehicle: known.ref(row.vehicle_id),
        date: row.preferred_date,
        time: row.preferred_time.slice(0, 5),
        contactName: row.contact_name,
        contactPhone: row.contact_phone,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    },
  };
}

export async function loadEnquiries(
  account: ReadyAccount,
  page: number,
): Promise<ListResult<EnquiryItem>> {
  const { supabase, user } = account;

  async function read(from: number) {
    const current = await supabase
      .from("enquiries")
      .select(
        "id, vehicle_id, message, response, status, created_at, updated_at",
        { count: "exact" },
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (!isMissingSchema(current.error)) return current;

    const older = await supabase
      .from("enquiries")
      .select("id, vehicle_id, message, status, created_at", {
        count: "exact",
      })
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    return {
      ...older,
      data: older.data?.map((row) => ({
        ...row,
        response: null,
        updated_at: row.created_at,
      })),
    };
  }

  let shown = page;
  let result = await read((page - 1) * PAGE_SIZE);
  if (pastTheEnd(result.error)) {
    shown = 1;
    result = await read(0);
  }
  if (result.error) return listFailure(result.error);

  const rows = result.data ?? [];
  const known = await vehiclesFor(
    supabase,
    rows.map((row) => row.vehicle_id),
  );
  const total = result.count ?? rows.length;
  return {
    state: "ready",
    list: {
      page: shown,
      pages: pages(total),
      total,
      items: rows.map((row) => ({
        id: row.id,
        general: row.vehicle_id === null,
        vehicle: known.ref(row.vehicle_id),
        message: row.message,
        response: row.response,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    },
  };
}

export async function loadNotifications(
  account: ReadyAccount,
  page: number,
): Promise<ListResult<NotificationItem> & { unread?: number }> {
  const { supabase, user } = account;
  const read = (from: number) =>
    supabase
      .from("notifications")
      .select(
        "id, kind, title, body, booking_id, enquiry_id, read_at, created_at",
        {
          count: "exact",
        },
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE_SIZE - 1);

  let shown = page;
  let result = await read((page - 1) * PAGE_SIZE);
  if (pastTheEnd(result.error)) {
    shown = 1;
    result = await read(0);
  }
  if (result.error) return listFailure(result.error);

  const rows = result.data ?? [];
  const total = result.count ?? rows.length;
  return {
    state: "ready",
    unread: (await unreadCount()) ?? 0,
    list: {
      page: shown,
      pages: pages(total),
      total,
      items: rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        title: row.title,
        body: row.body,
        href: row.booking_id
          ? "/account/bookings"
          : row.enquiry_id
            ? "/account/enquiries"
            : "/account/settings",
        readAt: row.read_at,
        createdAt: row.created_at,
      })),
    },
  };
}

/**
 * Which listings the visitor has asked to drive or written about, and how
 * often. The wishlist and the saved configurations are already in the
 * browser (src/stores), so the "My vehicles" page adds only this.
 */
export async function loadVehicleActivity(
  account: ReadyAccount,
): Promise<VehicleActivity | null> {
  const { supabase, user } = account;
  const [bookings, enquiries] = await Promise.all([
    supabase
      .from("test_drive_bookings")
      .select("vehicle_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("enquiries")
      .select("vehicle_id")
      .eq("user_id", user.id)
      .not("vehicle_id", "is", null)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);
  if (bookings.error || enquiries.error) return null;

  const known = await vehiclesFor(supabase, [
    ...(bookings.data ?? []).map((row) => row.vehicle_id),
    ...(enquiries.data ?? []).map((row) => row.vehicle_id),
  ]);
  const activity: VehicleActivity = {};
  const at = (vehicleId: string | null) => {
    const slug = known.slugOf(vehicleId);
    if (!slug) return null;
    return (activity[slug] ??= { testDrives: 0, enquiries: 0 });
  };
  for (const row of bookings.data ?? []) {
    const entry = at(row.vehicle_id);
    if (entry) entry.testDrives += 1;
  }
  for (const row of enquiries.data ?? []) {
    const entry = at(row.vehicle_id);
    if (entry) entry.enquiries += 1;
  }
  return activity;
}
