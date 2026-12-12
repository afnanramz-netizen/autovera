import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AdminShell, AdminWho } from "@/components/admin/AdminShell";
import { ADMIN_PAGES } from "@/components/admin/nav";
import { ConnectionNotice } from "@/components/admin/notice";
import { ActivityView } from "@/components/admin/views/ActivityView";
import { AnalyticsView } from "@/components/admin/views/AnalyticsView";
import {
  BookingDetailView,
  BookingsView,
} from "@/components/admin/views/BookingsView";
import {
  CustomerDetailView,
  CustomersView,
} from "@/components/admin/views/CustomersView";
import {
  EnquiriesView,
  EnquiryDetailView,
} from "@/components/admin/views/EnquiriesView";
import { OverviewView } from "@/components/admin/views/OverviewView";
import { SettingsView } from "@/components/admin/views/SettingsView";
import {
  VehicleEditView,
  VehicleNewView,
} from "@/components/admin/views/VehicleEditView";
import { VehiclesView } from "@/components/admin/views/VehiclesView";
import {
  sampleActivity,
  sampleAdmins,
  sampleAnalytics,
  sampleBookingDetail,
  sampleBookings,
  sampleBrands,
  sampleCustomerDetail,
  sampleCustomers,
  sampleEmptyOverview,
  sampleEnquiries,
  sampleEnquiryDetail,
  sampleEnquiryVehicles,
  sampleOverview,
  samplePreferences,
  sampleProfile,
  sampleVehicleDetail,
  sampleVehicles,
} from "@/lib/admin/dev-sample";
import {
  parseActivityQuery,
  parseBookingQuery,
  parseCustomerQuery,
  parseEnquiryQuery,
  parseRange,
  parseVehicleQuery,
} from "@/lib/validation/admin";

const isDevelopment = process.env.NODE_ENV === "development";

export const metadata: Metadata = {
  title: isDevelopment
    ? "Command Center preview (sample data)"
    : "Page not found",
  robots: { index: false, follow: false },
};

/*
  Internal page for testing the Command Center's layout without signing in:
  /dev/admin/<page>, and /dev/admin/<page>?state=empty or ?state=problem for
  the other states.

  It draws the real components with SAMPLE data (src/lib/admin/dev-sample.ts)
  and says so in a banner. It reads nothing from the database and belongs to
  no account. Its buttons call the real server actions, which refuse them,
  because nobody is signed in as an administrator: that is how the error
  messages are tested.

  It only exists while developing (npm run dev). On the published site this
  address answers "Page not found", and nothing links to it.
*/

export function generateStaticParams() {
  return [
    ...ADMIN_PAGES.map((page) => ({ view: [page.key] })),
    { view: ["vehicles", "new"] },
    { view: ["vehicles", "sample"] },
    { view: ["customers", "sample"] },
    { view: ["enquiries", "sample"] },
    { view: ["bookings", "sample"] },
  ];
}

type Params = Promise<{ view: string[] }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function Banner() {
  return (
    <p
      role="note"
      className="border-gold/40 bg-gold/[0.07] text-gold mb-8 border px-4 py-3 text-xs leading-relaxed"
    >
      <strong className="tracking-luxe mr-2 font-semibold uppercase">
        Development preview.
      </strong>
      Everything on this page is sample data made up for testing the layout. It
      is not read from the database.
    </p>
  );
}

function render(
  segments: string[],
  query: Record<string, string | string[] | undefined>,
): ReactNode | null {
  const [page, detail] = segments;
  const state = typeof query.state === "string" ? query.state : "full";
  if (state === "problem") return <ConnectionNotice problem="failed" />;

  switch (page) {
    case "overview":
      return segments.length === 1 ? (
        <OverviewView
          preview
          data={state === "empty" ? sampleEmptyOverview() : sampleOverview()}
        />
      ) : null;
    case "vehicles": {
      if (segments.length === 1) {
        const data =
          state === "empty"
            ? { items: [], page: 1, pages: 1, total: 0 }
            : sampleVehicles(8, state === "pages" ? 4 : 1);
        const asked = typeof query.view === "string" ? query.view : "table";
        return (
          <VehiclesView
            preview
            data={data}
            brands={sampleBrands()}
            query={parseVehicleQuery(query)}
            view={asked === "grid" ? "grid" : "table"}
          />
        );
      }
      if (segments.length === 2 && detail === "new")
        return <VehicleNewView preview brands={sampleBrands()} />;
      if (segments.length === 2)
        return (
          <VehicleEditView
            preview
            vehicle={sampleVehicleDetail()}
            brands={sampleBrands()}
          />
        );
      return null;
    }
    case "customers": {
      if (segments.length === 1) {
        const data =
          state === "empty"
            ? { items: [], page: 1, pages: 1, total: 0 }
            : sampleCustomers(state === "pages" ? 3 : 1);
        return (
          <CustomersView
            preview
            data={data}
            query={parseCustomerQuery(query)}
          />
        );
      }
      return segments.length === 2 ? (
        <CustomerDetailView preview detail={sampleCustomerDetail()} />
      ) : null;
    }
    case "enquiries": {
      if (segments.length === 1) {
        const data =
          state === "empty"
            ? { items: [], page: 1, pages: 1, total: 0 }
            : sampleEnquiries(state === "pages" ? 3 : 1);
        return (
          <EnquiriesView
            preview
            data={data}
            query={parseEnquiryQuery(query)}
            vehicles={sampleEnquiryVehicles()}
          />
        );
      }
      return segments.length === 2 ? (
        <EnquiryDetailView preview enquiry={sampleEnquiryDetail()} />
      ) : null;
    }
    case "bookings": {
      if (segments.length === 1) {
        const data =
          state === "empty"
            ? { items: [], page: 1, pages: 1, total: 0 }
            : sampleBookings(state === "pages" ? 3 : 1);
        return (
          <BookingsView preview data={data} query={parseBookingQuery(query)} />
        );
      }
      return segments.length === 2 ? (
        <BookingDetailView preview booking={sampleBookingDetail()} />
      ) : null;
    }
    case "analytics":
      return segments.length === 1 ? (
        <AnalyticsView preview data={sampleAnalytics(parseRange(query))} />
      ) : null;
    case "activity": {
      if (segments.length !== 1) return null;
      const data =
        state === "empty"
          ? { items: [], page: 1, pages: 1, total: 0 }
          : sampleActivity(state === "pages" ? 3 : 1);
      return (
        <ActivityView
          preview
          data={data}
          query={parseActivityQuery(query)}
          admins={sampleAdmins()}
        />
      );
    }
    case "settings":
      return segments.length === 1 ? (
        <SettingsView
          profile={sampleProfile()}
          preferences={samplePreferences()}
          admins={sampleAdmins()}
          currentId="sample-admin-1"
        />
      ) : null;
    default:
      return <ConnectionNotice problem="needs-update" />;
  }
}

async function Preview({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  // The sample data is dated "now", so this page is drawn per request.
  await connection();
  const { view } = await params;
  const query = await searchParams;
  if (!ADMIN_PAGES.some((page) => page.key === view[0])) notFound();
  const body = render(view, query);
  if (body === null) notFound();

  return (
    <AdminShell
      preview
      banner={<Banner />}
      identity={
        <AdminWho
          name="Sample Admin"
          email="admin@example.com"
          avatarUrl={null}
          initials="SA"
        />
      }
    >
      {body}
    </AdminShell>
  );
}

export default function AdminPreviewPage(props: {
  params: Params;
  searchParams: SearchParams;
}) {
  // Outside development this address does not exist. It is refused here, before
  // anything is drawn, so the published site has no trace of it.
  if (!isDevelopment) notFound();
  return (
    <Suspense fallback={null}>
      <Preview {...props} />
    </Suspense>
  );
}
