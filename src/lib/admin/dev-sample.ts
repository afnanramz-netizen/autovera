import { vehicleName, vehicles as catalogue } from "@/lib/data/vehicles";
import { bucketStart } from "@/lib/admin/series";
import type { ProfileData } from "@/lib/account/dashboard-types";
import type {
  ActivityItem,
  AdminAccount,
  AdminVehicleDetail,
  AdminVehicleItem,
  AnalyticsData,
  BookingDetail,
  BookingItem,
  BrandOption,
  Counts,
  CustomerDetail,
  CustomerItem,
  EnquiryDetail,
  EnquiryItem,
  OverviewData,
  Paged,
  Preferences,
  SeriesPoint,
  VehicleLabel,
} from "@/lib/admin/types";

/*
  SAMPLE DATA FOR THE DEVELOPMENT PREVIEW ONLY (/dev/admin/<page>).

  Nothing here belongs to anyone, nothing is stored anywhere, and none of it
  can reach the published site: the preview page answers "Page not found"
  outside `npm run dev`. It exists so the Command Center's layout can be
  checked at every screen size without signing in as an administrator.

  The cars are real listings from the site's own vehicle list. The people,
  the numbers, the requests and the log entries are invented, and the
  preview says so in a banner on every page.
*/

const label = (index: number): VehicleLabel => {
  const vehicle = catalogue[index % catalogue.length];
  return {
    id: `sample-vehicle-${index}`,
    slug: vehicle.slug,
    name: vehicleName(vehicle),
    availability: vehicle.availability,
    cover: vehicle.images[0]?.src ?? null,
  };
};

/** The twelve weeks up to this week, with invented counts. */
function weeks(counts: number[]): SeriesPoint[] {
  const thisWeek = bucketStart(new Date(), "week");
  return counts.map((n, index) => {
    const day = new Date(thisWeek);
    day.setUTCDate(day.getUTCDate() - 7 * (counts.length - 1 - index));
    return { day: day.toISOString().slice(0, 10), n };
  });
}

export const sampleCounts: Counts = {
  vehicles: {
    total: 47,
    available: 33,
    reserved: 6,
    arriving: 5,
    sold: 3,
    featured: 8,
    brands: 15,
  },
  customers: 128,
  admins: 2,
  enquiries: { total: 61, new: 7, in_progress: 4, answered: 38, closed: 12 },
  bookings: {
    total: 29,
    pending: 5,
    confirmed: 6,
    completed: 14,
    cancelled: 4,
    upcoming: 9,
  },
  wishlistItems: 212,
  deletionRequestsPending: 1,
};

const hours = (n: number) => new Date(Date.now() - n * 3_600_000).toISOString();

export function sampleEnquiry(
  index: number,
  status: EnquiryItem["status"],
  ago: number,
): EnquiryItem {
  const names = [
    "Amelia Hart",
    "Rohan Mehta",
    "Clara Voss",
    "Idris Bello",
    "Marta Kowal",
    "Jonas Lindqvist",
    "Sofia Reyes",
  ];
  const name = names[index % names.length];
  return {
    id: `sample-enquiry-${index}`,
    userId: `sample-customer-${index}`,
    name,
    email: `${name.split(" ")[0].toLowerCase()}@example.com`,
    phone: index % 2 ? "+44 7700 900123" : null,
    message:
      "I would like to know more about this car: its history, whether a viewing is possible next month, and what the delivery options are.",
    response:
      status === "answered" || status === "closed"
        ? "Thank you for your interest. A specialist will contact you this week to arrange a private viewing."
        : null,
    status,
    createdAt: hours(ago),
    updatedAt: hours(ago - 1),
    vehicle: index % 4 === 3 ? null : label(index * 3),
    general: index % 4 === 3,
  };
}

export function sampleBooking(
  index: number,
  status: BookingItem["status"],
  daysAhead: number,
): BookingItem {
  const names = [
    "Amelia Hart",
    "Rohan Mehta",
    "Clara Voss",
    "Idris Bello",
    "Marta Kowal",
    "Jonas Lindqvist",
  ];
  const name = names[index % names.length];
  const date = new Date(Date.now() + daysAhead * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return {
    id: `sample-booking-${index}`,
    userId: `sample-customer-${index}`,
    vehicle: label(index * 5 + 1),
    date,
    time: ["10:00", "11:30", "14:00", "16:30"][index % 4],
    contactName: name,
    contactPhone: "+44 7700 900456",
    email: `${name.split(" ")[0].toLowerCase()}@example.com`,
    status,
    createdAt: hours(30 + index * 9),
    updatedAt: hours(20 + index * 7),
  };
}

export function sampleActivityItems(): ActivityItem[] {
  const rows: Array<
    [
      ActivityItem["action"],
      string,
      string | null,
      number,
      ActivityItem["targetType"],
    ]
  > = [
    [
      "vehicle_updated",
      "Changed the price of Ferrari 488 GTB (sample)",
      "Sample Admin",
      2,
      "vehicle",
    ],
    [
      "enquiry_replied",
      "Replied to an enquiry about Porsche 911 GT3 RS (sample)",
      "Sample Admin",
      5,
      "enquiry",
    ],
    [
      "booking_status_changed",
      "Test-drive request: Pending → Confirmed (sample)",
      "Sample Admin",
      9,
      "booking",
    ],
    [
      "vehicle_images_changed",
      "Added a photograph to Aston Martin DB12 (sample)",
      "Sample Admin",
      26,
      "vehicle",
    ],
    [
      "vehicle_sold",
      "Marked Bentley Continental GT as sold (sample)",
      "Second Admin",
      49,
      "vehicle",
    ],
    [
      "enquiry_status_changed",
      "Enquiry status: New → In progress (sample)",
      "Second Admin",
      53,
      "enquiry",
    ],
    [
      "role_changed",
      "Role changed to administrator (made in the database console, sample)",
      null,
      120,
      "customer",
    ],
  ];
  return rows.map(
    ([action, description, adminName, ago, targetType], index) => ({
      id: `sample-activity-${index}`,
      action,
      description,
      adminId: adminName ? `sample-admin-${adminName.length}` : null,
      adminName,
      targetType,
      targetId: `sample-target-${index}`,
      details: {},
      createdAt: hours(ago),
    }),
  );
}

const BRAND_COUNTS: Array<[string, number, number]> = [
  ["Ferrari", 6, 4],
  ["Lamborghini", 5, 3],
  ["Porsche", 5, 4],
  ["Aston Martin", 4, 3],
  ["McLaren", 4, 2],
  ["Bentley", 3, 2],
  ["Rolls-Royce", 3, 2],
  ["Mercedes-AMG", 3, 3],
  ["BMW M", 2, 2],
  ["Bugatti", 2, 1],
];

export const sampleOverview = (): OverviewData => ({
  counts: sampleCounts,
  trends: {
    enquiries: weeks([2, 3, 1, 4, 6, 5, 8, 4, 9, 7, 6, 11]),
    bookings: weeks([0, 1, 1, 2, 1, 3, 2, 4, 2, 5, 3, 4]),
    signups: weeks([4, 6, 3, 8, 7, 12, 9, 14, 10, 18, 11, 16]),
  },
  saved: [3, 8, 12, 1, 20].map((index, rank) => {
    const vehicle = catalogue[index % catalogue.length];
    return {
      id: `sample-vehicle-${index}`,
      slug: vehicle.slug,
      brand: vehicle.brand,
      name: vehicle.model,
      n: 24 - rank * 4,
    };
  }),
  brands: BRAND_COUNTS.map(([name, vehicles, available]) => ({
    name,
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    vehicles,
    available,
  })),
  recentActivity: sampleActivityItems().slice(0, 6),
  openEnquiries: [
    sampleEnquiry(0, "new", 3),
    sampleEnquiry(1, "new", 7),
    sampleEnquiry(2, "in_progress", 22),
    sampleEnquiry(3, "new", 40),
    sampleEnquiry(4, "in_progress", 66),
  ],
  upcomingBookings: [
    sampleBooking(0, "pending", 1),
    sampleBooking(1, "confirmed", 2),
    sampleBooking(2, "pending", 4),
    sampleBooking(3, "confirmed", 6),
  ],
});

export const sampleEmptyOverview = (): OverviewData => ({
  counts: {
    vehicles: {
      total: 0,
      available: 0,
      reserved: 0,
      arriving: 0,
      sold: 0,
      featured: 0,
      brands: 0,
    },
    customers: 0,
    admins: 1,
    enquiries: { total: 0, new: 0, in_progress: 0, answered: 0, closed: 0 },
    bookings: {
      total: 0,
      pending: 0,
      confirmed: 0,
      completed: 0,
      cancelled: 0,
      upcoming: 0,
    },
    wishlistItems: 0,
    deletionRequestsPending: 0,
  },
  trends: {
    enquiries: weeks(Array(12).fill(0)),
    bookings: weeks(Array(12).fill(0)),
    signups: weeks(Array(12).fill(0)),
  },
  saved: [],
  brands: [],
  recentActivity: [],
  openEnquiries: [],
  upcomingBookings: [],
});

/* ---------- Vehicles ---------- */

export function sampleBrands(): BrandOption[] {
  const seen = new Map<string, BrandOption>();
  for (const vehicle of catalogue) {
    if (!seen.has(vehicle.brandSlug)) {
      seen.set(vehicle.brandSlug, {
        id: `sample-brand-${vehicle.brandSlug}`,
        name: vehicle.brand,
        slug: vehicle.brandSlug,
      });
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function vehicleItem(index: number): AdminVehicleItem {
  const vehicle = catalogue[index % catalogue.length];
  const availability =
    index === 4
      ? "Sold"
      : index === 2
        ? "Reserved"
        : index === 6
          ? "Arriving Soon"
          : "Available";
  return {
    id: `sample-vehicle-${index}`,
    slug: vehicle.slug,
    brandId: `sample-brand-${vehicle.brandSlug}`,
    brand: vehicle.brand,
    name: vehicle.model,
    year: vehicle.year,
    price: vehicle.price,
    category: vehicle.category,
    bodyType: vehicle.bodyType,
    fuelType: vehicle.fuelType,
    transmission: vehicle.transmission,
    availability,
    featured: vehicle.featured || index === 1,
    horsepower: vehicle.powerHp,
    builtIn: index !== 7,
    hasModel3d: vehicle.model3d !== null,
    cover: vehicle.images[0] ?? null,
    createdAt: hours(24 * (40 - index * 3)),
    updatedAt: hours(24 * (5 + index)),
  };
}

export function sampleVehicles(count = 8, pages = 1): Paged<AdminVehicleItem> {
  return {
    items: Array.from({ length: count }, (_, index) => vehicleItem(index)),
    page: 1,
    pages,
    total: pages > 1 ? count * pages : count,
  };
}

export function sampleVehicleDetail(): AdminVehicleDetail {
  const vehicle =
    catalogue.find((item) => item.model3d !== null && item.images.length > 2) ??
    catalogue[0];
  const base = vehicleItem(0);
  return {
    ...base,
    slug: vehicle.slug,
    brand: vehicle.brand,
    brandId: `sample-brand-${vehicle.brandSlug}`,
    name: vehicle.model,
    year: vehicle.year,
    price: vehicle.price,
    cover: vehicle.images[0] ?? null,
    description: vehicle.description,
    specsVerified: false,
    torque: vehicle.torqueNm ?? null,
    topSpeed: vehicle.topSpeedKmh,
    acceleration: vehicle.zeroToHundred,
    horsepower: vehicle.powerHp,
    specifications: {
      tagline: vehicle.tagline,
      engine: vehicle.engine,
      engineShort: vehicle.engineShort,
      drivetrain: vehicle.drivetrain,
      transmissionDetail: vehicle.transmissionDetail,
      exteriorColor: vehicle.exteriorColor,
      mileageKm: vehicle.mileageKm,
      features: vehicle.features,
      highlights: vehicle.highlights,
    },
    images: vehicle.images.slice(0, 4).map((image, order) => ({
      id: `sample-image-${order}`,
      src: image.src,
      alt: image.alt,
      order,
      uploaded: order === 3,
    })),
    model3d: vehicle.model3d
      ? {
          label: vehicle.model3d.name,
          status: vehicle.model3d.status,
          credit: "Sample credit (CC BY 4.0)",
        }
      : null,
    usage: { enquiries: 4, bookings: 2, wishlists: 11 },
  };
}

/* ---------- People, requests, analytics, log, settings ---------- */

const page = <T>(items: T[], pages = 1): Paged<T> => ({
  items,
  page: 1,
  pages,
  total: pages > 1 ? items.length * pages : items.length,
});

const PEOPLE = [
  "Amelia Hart",
  "Rohan Mehta",
  "Clara Voss",
  "Idris Bello",
  "Marta Kowal",
  "Jonas Lindqvist",
  "Sofia Reyes",
];

function sampleCustomer(index: number): CustomerItem {
  const name = PEOPLE[index % PEOPLE.length];
  return {
    id: `sample-customer-${index}`,
    name: index === 5 ? null : name,
    email: `${name.split(" ")[0].toLowerCase()}@example.com`,
    phone: index % 3 ? "+44 7700 900123" : null,
    role: "customer",
    createdAt: hours(24 * (3 + index * 11)),
    emailConfirmed: index !== 3,
    wishlistCount: (index * 3) % 7,
    enquiryCount: (index * 2) % 5,
    bookingCount: index % 3,
    deletionPending: index === 6,
  };
}

export const sampleCustomers = (pages = 1): Paged<CustomerItem> =>
  page(
    Array.from({ length: 7 }, (_, i) => sampleCustomer(i)),
    pages,
  );

export function sampleCustomerDetail(): CustomerDetail {
  return {
    customer: sampleCustomer(1),
    wishlist: [label(1), label(6), label(9), label(14)],
    enquiries: [sampleEnquiry(1, "answered", 90), sampleEnquiry(5, "new", 5)],
    bookings: [sampleBooking(1, "confirmed", 3)],
    deletion: null,
  };
}

export const sampleEnquiries = (pages = 1): Paged<EnquiryItem> =>
  page(
    [
      sampleEnquiry(0, "new", 3),
      sampleEnquiry(1, "new", 7),
      sampleEnquiry(2, "in_progress", 22),
      sampleEnquiry(3, "answered", 40),
      sampleEnquiry(4, "closed", 66),
      sampleEnquiry(5, "new", 90),
      sampleEnquiry(6, "answered", 140),
    ],
    pages,
  );

export const sampleEnquiryVehicles = (): VehicleLabel[] => [
  label(0),
  label(3),
  label(6),
  label(9),
];

export function sampleEnquiryDetail(): EnquiryDetail {
  const activity = sampleActivityItems();
  return {
    ...sampleEnquiry(1, "in_progress", 7),
    notes: [
      {
        id: "sample-note-1",
        note: "Called the customer, left a voicemail. Try again after 5 pm.",
        author: "Sample Admin",
        createdAt: hours(5),
      },
      {
        id: "sample-note-2",
        note: "Customer is also interested in the McLaren; mention the viewing day.",
        author: "Second Admin",
        createdAt: hours(3),
      },
    ],
    history: [activity[5], activity[1]],
  };
}

export const sampleBookings = (pages = 1): Paged<BookingItem> =>
  page(
    [
      sampleBooking(0, "pending", 1),
      sampleBooking(1, "confirmed", 2),
      sampleBooking(2, "pending", 4),
      sampleBooking(3, "completed", -5),
      sampleBooking(4, "cancelled", -2),
      sampleBooking(5, "confirmed", 9),
    ],
    pages,
  );

export const sampleBookingDetail = (): BookingDetail => ({
  ...sampleBooking(1, "confirmed", 2),
  history: [sampleActivityItems()[2]],
});

export const sampleActivity = (pages = 1): Paged<ActivityItem> =>
  page(sampleActivityItems(), pages);

export const sampleAdmins = (): AdminAccount[] => [
  {
    id: "sample-admin-1",
    name: "Sample Admin",
    email: "admin@example.com",
    createdAt: hours(24 * 90),
  },
  {
    id: "sample-admin-2",
    name: "Second Admin",
    email: "second@example.com",
    createdAt: hours(24 * 30),
  },
];

export const samplePreferences = (): Preferences => ({
  pageSize: 20,
  analyticsRange: "90d",
  vehicleView: "table",
});

export const sampleProfile = (): ProfileData => ({
  fullName: "Sample Admin",
  phone: "+44 7700 900000",
  email: "admin@example.com",
  avatarUrl: null,
  initials: "SA",
  memberSince: hours(24 * 90),
  emailConfirmedAt: hours(24 * 90),
  emailStatusKnown: true,
  isAdmin: true,
});

export function sampleAnalytics(
  range: AnalyticsData["range"] = "90d",
): AnalyticsData {
  const overview = sampleOverview();
  const long = [2, 3, 1, 4, 6, 5, 8, 4, 9, 7, 6, 11, 8];
  const series = (values: number[]) => {
    const start = bucketStart(
      new Date(),
      range === "12m" || range === "all"
        ? "month"
        : range === "30d"
          ? "day"
          : "week",
    );
    const unit =
      range === "12m" || range === "all"
        ? "month"
        : range === "30d"
          ? "day"
          : "week";
    const out: SeriesPoint[] = [];
    for (let i = values.length - 1; i >= 0; i -= 1) {
      const day = new Date(start);
      if (unit === "day") day.setUTCDate(day.getUTCDate() - i);
      else if (unit === "week") day.setUTCDate(day.getUTCDate() - 7 * i);
      else day.setUTCMonth(day.getUTCMonth() - i);
      out.push({
        day: day.toISOString().slice(0, 10),
        n: values[values.length - 1 - i],
      });
    }
    return out;
  };
  const count = range === "30d" ? 30 : range === "90d" ? 13 : 12;
  const pick = (offset: number) =>
    Array.from(
      { length: count },
      (_, i) => (long[(i + offset) % long.length] + (i % 3)) % 12,
    );
  return {
    range,
    bucket: range === "30d" ? "day" : range === "90d" ? "week" : "month",
    since: null,
    counts: sampleCounts,
    trends: {
      enquiries: series(pick(0)),
      bookings: series(pick(4).map((n) => Math.round(n / 2))),
      signups: series(pick(7).map((n) => n + 2)),
    },
    saved: overview.saved,
    enquired: overview.saved.map((row, i) => ({ ...row, n: 14 - i * 2 })),
    booked: overview.saved.map((row, i) => ({ ...row, n: 7 - i })).slice(0, 4),
    brands: overview.brands,
    categories: [
      { name: "supercars", n: 14 },
      { name: "sports-cars", n: 10 },
      { name: "grand-tourers", n: 8 },
      { name: "luxury-suvs", n: 6 },
      { name: "hypercars", n: 5 },
      { name: "luxury-sedans", n: 4 },
    ],
    bodyTypes: [
      { name: "Coupe", n: 27 },
      { name: "SUV", n: 9 },
      { name: "Convertible", n: 7 },
      { name: "Sedan", n: 4 },
    ],
    fuelTypes: [
      { name: "Petrol", n: 30 },
      { name: "Hybrid", n: 8 },
      { name: "Electric", n: 6 },
      { name: "Plug-in Hybrid", n: 3 },
    ],
  };
}
