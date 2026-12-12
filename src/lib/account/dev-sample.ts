import type {
  BookingItem,
  DashboardIdentity,
  EnquiryItem,
  NotificationItem,
  OverviewData,
  ProfileData,
  SettingsData,
  VehicleActivity,
  VehicleRef,
} from "@/lib/account/dashboard-types";
import { getVehicleBySlug, vehicleName } from "@/lib/data/vehicles";

/*
  SAMPLE DATA FOR THE DEVELOPMENT PREVIEW ONLY (/dev/account/<page>).

  Nothing here belongs to anyone, nothing here is stored anywhere, and none
  of it can reach the published site: the preview page answers "Page not
  found" outside `npm run dev`. It exists so the dashboard's layout can be
  tested at every screen size without signing in to a real account.

  The cars are real listings from the site's own vehicle list. The person,
  the requests, the enquiries and the notifications are invented, and the
  preview says so in a banner on every page.
*/

function car(slug: string): VehicleRef | null {
  const vehicle = getVehicleBySlug(slug);
  if (!vehicle) return null;
  return {
    slug: vehicle.slug,
    name: vehicleName(vehicle),
    year: vehicle.year,
    image: vehicle.images[0],
    availability: vehicle.availability,
  };
}

export const sampleIdentity: DashboardIdentity = {
  name: "Sample Customer",
  email: "sample.customer@example.invalid",
  avatarUrl: null,
  initials: "SC",
  unread: 2,
  isAdmin: false,
};

export const sampleBookings: BookingItem[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    vehicle: car("porsche-911-gt3-rs"),
    date: "2027-01-14",
    time: "10:00",
    contactName: "Sample Customer",
    contactPhone: "+00 000 000 0000",
    status: "pending",
    createdAt: "2026-12-10T09:30:00Z",
    updatedAt: "2026-12-10T09:30:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    vehicle: car("ferrari-488-gtb"),
    date: "2027-01-21",
    time: "14:00",
    contactName: "Sample Customer",
    contactPhone: "+00 000 000 0000",
    status: "confirmed",
    createdAt: "2026-12-05T15:10:00Z",
    updatedAt: "2026-12-07T11:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    vehicle: car("lamborghini-urus"),
    date: "2026-11-20",
    time: "11:00",
    contactName: "Sample Customer",
    contactPhone: "+00 000 000 0000",
    status: "completed",
    createdAt: "2026-11-02T08:00:00Z",
    updatedAt: "2026-11-20T16:45:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    vehicle: car("mercedes-amg-gt-r"),
    date: "2026-12-18",
    time: "09:00",
    contactName: "Sample Customer",
    contactPhone: "+00 000 000 0000",
    status: "cancelled",
    createdAt: "2026-11-28T13:20:00Z",
    updatedAt: "2026-11-30T10:05:00Z",
  },
];

export const sampleEnquiries: EnquiryItem[] = [
  {
    id: "00000000-0000-4000-8000-000000000011",
    general: false,
    vehicle: car("ferrari-488-gtb"),
    message:
      "Sample message. Is the service history of this car available to view, and has it had any paintwork?",
    response:
      "Sample reply. Thank you for your enquiry. The full history is on file and can be shown at a viewing.",
    status: "answered",
    createdAt: "2026-12-04T10:00:00Z",
    updatedAt: "2026-12-06T09:15:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000012",
    general: true,
    vehicle: null,
    message:
      "Sample message. Do you take part-exchange, and how does the process work?",
    response: null,
    status: "in_progress",
    createdAt: "2026-12-08T17:40:00Z",
    updatedAt: "2026-12-09T08:30:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000013",
    general: false,
    vehicle: car("range-rover-autobiography"),
    message: "Sample message. Could this car be seen on a Saturday?",
    response: null,
    status: "new",
    createdAt: "2026-12-11T12:00:00Z",
    updatedAt: "2026-12-11T12:00:00Z",
  },
];

export const sampleNotifications: NotificationItem[] = [
  {
    id: "00000000-0000-4000-8000-000000000021",
    kind: "booking_received",
    title: "Test-drive request received",
    body: "Your request for the Porsche 911 GT3 RS on 14 Jan 2027 at 10:00 has been stored and is waiting for a reply. It is a request, not a confirmed appointment.",
    href: "/account/bookings",
    readAt: null,
    createdAt: "2026-12-10T09:30:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000022",
    kind: "enquiry_status",
    title: "Your enquiry is being looked at",
    body: "AUTOVÉRA has started work on your general enquiry.",
    href: "/account/enquiries",
    readAt: null,
    createdAt: "2026-12-09T08:30:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000023",
    kind: "booking_status",
    title: "Test drive confirmed",
    body: "Your test drive of the Ferrari 488 GTB on 21 Jan 2027 at 14:00 has been confirmed.",
    href: "/account/bookings",
    readAt: "2026-12-07T18:00:00Z",
    createdAt: "2026-12-07T11:00:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000024",
    kind: "enquiry_status",
    title: "AUTOVÉRA replied to your enquiry",
    body: "There is a reply to your enquiry about the Ferrari 488 GTB.",
    href: "/account/enquiries",
    readAt: "2026-12-06T20:00:00Z",
    createdAt: "2026-12-06T09:15:00Z",
  },
  {
    id: "00000000-0000-4000-8000-000000000025",
    kind: "account",
    title: "Your password was changed",
    body: "The password for your AUTOVÉRA account was changed. If that was not you, reset your password straight away.",
    href: "/account/settings",
    readAt: "2026-11-15T09:00:00Z",
    createdAt: "2026-11-15T08:55:00Z",
  },
];

export const sampleOverview: OverviewData = {
  name: sampleIdentity.name,
  email: sampleIdentity.email,
  memberSince: "2026-10-02T00:00:00Z",
  counts: {
    wishlist: 3,
    configurations: 2,
    upcomingTestDrives: 2,
    activeEnquiries: 2,
    unread: 2,
  },
  upcoming: sampleBookings.slice(0, 2),
  recentlySaved: [
    car("ferrari-488-gtb"),
    car("porsche-911-gt3-rs"),
    car("lamborghini-urus"),
  ].filter((vehicle) => vehicle !== null),
};

/** The same account with nothing in it, to test the empty states. */
export const sampleEmptyOverview: OverviewData = {
  ...sampleOverview,
  counts: {
    wishlist: 0,
    configurations: 0,
    upcomingTestDrives: 0,
    activeEnquiries: 0,
    unread: 0,
  },
  upcoming: [],
  recentlySaved: [],
};

export const sampleProfile: ProfileData = {
  fullName: "Sample Customer",
  phone: "+00 000 000 0000",
  email: sampleIdentity.email,
  avatarUrl: null,
  initials: "SC",
  memberSince: "2026-10-02T00:00:00Z",
  emailConfirmedAt: "2026-10-02T00:05:00Z",
  emailStatusKnown: true,
  isAdmin: false,
};

export const sampleSettings: SettingsData = {
  email: sampleIdentity.email,
  memberSince: "2026-10-02T00:00:00Z",
  emailConfirmedAt: "2026-10-02T00:05:00Z",
  emailStatusKnown: true,
  lastSignInAt: "2026-12-11T19:00:00Z",
  deletion: { state: "none" },
};

export const sampleActivity: VehicleActivity = {
  "porsche-911-gt3-rs": { testDrives: 1, enquiries: 0 },
  "ferrari-488-gtb": { testDrives: 1, enquiries: 1 },
  "range-rover-autobiography": { testDrives: 0, enquiries: 1 },
};
