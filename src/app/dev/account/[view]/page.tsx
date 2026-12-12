import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  AccountConfigurations,
  ConfigurationsHeader,
  type ConfigurableCars,
} from "@/components/account/dashboard/AccountConfigurations";
import {
  AccountIdentity,
  AccountShell,
} from "@/components/account/dashboard/AccountShell";
import {
  AccountVehicles,
  VehiclesHeader,
} from "@/components/account/dashboard/AccountVehicles";
import {
  AccountWishlist,
  WishlistHeader,
} from "@/components/account/dashboard/AccountWishlist";
import {
  BookingsHeader,
  BookingsView,
} from "@/components/account/dashboard/BookingsView";
import {
  EnquiriesHeader,
  EnquiriesView,
} from "@/components/account/dashboard/EnquiriesView";
import {
  ACCOUNT_PAGES,
  type AccountPageKey,
} from "@/components/account/dashboard/nav";
import {
  NotificationsHeader,
  NotificationsView,
} from "@/components/account/dashboard/NotificationsView";
import { OverviewView } from "@/components/account/dashboard/OverviewView";
import {
  ProfileHeader,
  ProfileView,
} from "@/components/account/dashboard/ProfileView";
import {
  SettingsHeader,
  SettingsView,
} from "@/components/account/dashboard/SettingsView";
import { AccountProblemNotice } from "@/components/account/dashboard/ui";
import type { Paged } from "@/lib/account/dashboard-types";
import {
  sampleActivity,
  sampleBookings,
  sampleEmptyOverview,
  sampleEnquiries,
  sampleIdentity,
  sampleNotifications,
  sampleOverview,
  sampleProfile,
  sampleSettings,
} from "@/lib/account/dev-sample";
import { buildCatalogue } from "@/lib/configurator/options";
import { getConfiguratorVehicles, vehicles } from "@/lib/data/vehicles";

const isDevelopment = process.env.NODE_ENV === "development";

export const metadata: Metadata = {
  title: isDevelopment ? "Dashboard preview (sample data)" : "Page not found",
  robots: { index: false, follow: false },
};

/*
  Internal page for testing the customer dashboard's layout without signing
  in: /dev/account/<page>, and /dev/account/<page>?state=empty or
  ?state=problem for the other states.

  It draws the real dashboard components with SAMPLE data
  (src/lib/account/dev-sample.ts) and says so in a banner. It reads nothing
  from the database and belongs to no account. Its buttons call the real
  server actions, which refuse them, because nobody is signed in: that is
  how the error messages are tested.

  The wishlist, "my vehicles" and configurations pages show this browser's
  own lists, exactly as the real pages do.

  It only exists while developing (npm run dev). On the published site this
  address answers "Page not found", and nothing links to it.
*/

export function generateStaticParams() {
  return ACCOUNT_PAGES.map((page) => ({ view: page.key }));
}

type Params = Promise<{ view: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const page = <T,>(items: T[], pages = 1): Paged<T> => ({
  items,
  page: 1,
  pages,
  total: pages > 1 ? items.length * pages : items.length,
});

function cars(): ConfigurableCars {
  return Object.fromEntries(
    getConfiguratorVehicles().flatMap((vehicle) =>
      vehicle.model3d
        ? [
            [
              vehicle.slug,
              {
                name: vehicle.model3d.name,
                image: vehicle.images[0],
                catalogue: buildCatalogue(vehicle.model3d),
              },
            ],
          ]
        : [],
    ),
  );
}

function Banner({ view }: { view: string }) {
  const states = [
    { label: "Sample data", query: "" },
    { label: "Empty", query: "?state=empty" },
    { label: "Problem", query: "?state=problem" },
  ];
  return (
    <div
      role="note"
      className="border-gold/50 bg-charcoal text-silver mb-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border px-5 py-3 text-xs leading-relaxed"
    >
      <p>
        <span className="tracking-luxe text-gold font-semibold uppercase">
          Development preview
        </span>{" "}
        · Sample data, not a real account. Nothing here is stored, and this page
        does not exist on the published site.
      </p>
      <ul className="flex gap-5">
        {states.map((state) => (
          <li key={state.label}>
            <Link
              href={`/dev/account/${view}${state.query}`}
              className="hover:text-gold underline underline-offset-4 transition-colors"
            >
              {state.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function View({ view, state }: { view: AccountPageKey; state: string }) {
  const empty = state === "empty";
  const problem = state === "problem";

  switch (view) {
    case "overview":
      return (
        <OverviewView data={empty ? sampleEmptyOverview : sampleOverview} />
      );
    case "profile":
      return (
        <>
          <ProfileHeader />
          {problem ? (
            <AccountProblemNotice problem="unavailable" />
          ) : (
            <ProfileView data={sampleProfile} />
          )}
        </>
      );
    case "wishlist":
      return (
        <>
          <WishlistHeader />
          <AccountWishlist vehicles={vehicles} />
        </>
      );
    case "vehicles":
      return (
        <>
          <VehiclesHeader />
          <AccountVehicles
            vehicles={vehicles}
            activity={empty ? {} : problem ? null : sampleActivity}
          />
        </>
      );
    case "configurations":
      return (
        <>
          <ConfigurationsHeader />
          <AccountConfigurations cars={cars()} />
        </>
      );
    case "bookings":
      return (
        <>
          <BookingsHeader />
          {problem ? (
            <AccountProblemNotice problem="needs-update" />
          ) : (
            <BookingsView list={page(empty ? [] : sampleBookings, 3)} />
          )}
        </>
      );
    case "enquiries":
      return (
        <>
          <EnquiriesHeader />
          {problem ? (
            <AccountProblemNotice problem="failed" />
          ) : (
            <EnquiriesView list={page(empty ? [] : sampleEnquiries)} />
          )}
        </>
      );
    case "notifications":
      return (
        <>
          <NotificationsHeader unread={empty || problem ? 0 : 2} />
          {problem ? (
            <AccountProblemNotice problem="needs-update" />
          ) : (
            <NotificationsView
              list={page(empty ? [] : sampleNotifications)}
              unread={empty ? 0 : 2}
            />
          )}
        </>
      );
    case "settings":
      return (
        <>
          <SettingsHeader />
          <SettingsView
            data={
              empty
                ? {
                    ...sampleSettings,
                    deletion: {
                      state: "open",
                      status: "pending",
                      reason: null,
                      createdAt: "2026-12-11T10:00:00Z",
                    },
                  }
                : problem
                  ? {
                      ...sampleSettings,
                      emailConfirmedAt: null,
                      deletion: { state: "unavailable" },
                    }
                  : sampleSettings
            }
          />
        </>
      );
  }
}

async function Preview({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { view } = await params;
  const known = ACCOUNT_PAGES.find((item) => item.key === view);
  if (!known) notFound();
  const state = (await searchParams).state;
  // The "empty" and "problem" states have nothing unread.
  const unread = typeof state === "string" && state ? 0 : sampleIdentity.unread;

  return (
    <AccountShell
      preview
      initialUnread={unread}
      banner={<Banner view={known.key} />}
      identity={<AccountIdentity identity={sampleIdentity} />}
    >
      <View view={known.key} state={typeof state === "string" ? state : ""} />
    </AccountShell>
  );
}

export default function AccountPreviewPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  if (!isDevelopment) notFound();
  return (
    <Suspense fallback={null}>
      <Preview params={params} searchParams={searchParams} />
    </Suspense>
  );
}
