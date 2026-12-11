import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { ReactNode } from "react";
import { AvatarForm } from "@/components/account/AvatarForm";
import { ProfileForm } from "@/components/account/ProfileForm";
import { SignOutButton } from "@/components/account/SignOutButton";
import { FormStatus } from "@/components/forms/fields";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { PageHeader } from "@/components/ui/PageHeader";
import { isMissingTable } from "@/lib/actions/shared";
import { vehicleName, vehicles } from "@/lib/data/vehicles";
import { supabaseConfigured } from "@/lib/supabase/config";
import { getSessionUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your Account",
  robots: { index: false },
};

/*
  The signed-in visitor's own page: their details, their picture, and the
  requests they have sent.

  This is deliberately small. The full customer dashboard is a later phase.

  The page checks who is asking for itself (the proxy in src/proxy.ts
  already turned signed-out visitors away, but that is a convenience). And
  whatever this page asks the database for, the database only hands over
  the rows that belong to the visitor.
*/

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const STATUS_LABELS: Record<string, string> = {
  new: "Stored",
  in_progress: "In progress",
  answered: "Answered",
  closed: "Closed",
  pending: "Stored",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

function Panel({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <h2 className="border-ivory/10 tracking-luxe text-gold border-b pb-4 text-[0.65rem] font-semibold uppercase">
        {title}
      </h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function initialsOf(name: string | null, email: string | null) {
  const source = name?.trim() || email || "";
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  const letters = `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`;
  return letters.toUpperCase() || "A";
}

async function Account() {
  const { supabase, user, reachable } = await getSessionUser();

  if (!supabase || (!user && !reachable)) {
    return (
      <FormStatus tone="info">
        We could not reach the account service just now, so your account cannot
        be shown. The rest of the site works as usual. Please try again in a
        moment.
      </FormStatus>
    );
  }
  if (!user) redirect("/login?next=/account");

  const [profileResult, enquiriesResult, bookingsResult, catalogueResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, phone, avatar_url, role")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("enquiries")
        .select("id, vehicle_id, message, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("test_drive_bookings")
        .select("id, vehicle_id, preferred_date, preferred_time, status")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase.from("vehicles").select("id, slug"),
    ]);

  const notSetUp =
    isMissingTable(profileResult.error) ||
    (!profileResult.error && !profileResult.data);
  if (notSetUp) {
    return (
      <div className="max-w-2xl space-y-8">
        <FormStatus tone="info">
          You are signed in as {user.email}, but the site&apos;s database has
          not been set up yet, so there is no profile to show. Once the database
          files have been run (see docs/backend/README.md), this page will show
          your details.
        </FormStatus>
        <SignOutButton />
      </div>
    );
  }
  if (profileResult.error || !profileResult.data) {
    return (
      <div className="max-w-2xl space-y-8">
        <FormStatus>
          Your account could not be loaded just now. Please try again in a
          moment.
        </FormStatus>
        <SignOutButton />
      </div>
    );
  }
  const profile = profileResult.data;

  // The picture is private, so it is shown through a link that works for an
  // hour and only for whoever holds it.
  let avatarUrl: string | null = null;
  if (profile.avatar_url) {
    const { data } = await supabase.storage
      .from("avatars")
      .createSignedUrl(profile.avatar_url, 60 * 60);
    avatarUrl = data?.signedUrl ?? null;
  }

  const slugById = new Map(
    (catalogueResult.data ?? []).map((row) => [row.id, row.slug]),
  );
  const carName = (vehicleId: string | null) => {
    if (!vehicleId) return "General enquiry";
    const slug = slugById.get(vehicleId);
    const vehicle = vehicles.find((item) => item.slug === slug);
    return vehicle ? vehicleName(vehicle) : "A vehicle no longer listed";
  };
  const enquiries = enquiriesResult.data ?? [];
  const bookings = bookingsResult.data ?? [];

  return (
    <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20">
      <div className="space-y-16">
        <Panel title="Your details">
          <AvatarForm
            initialUrl={avatarUrl}
            initials={initialsOf(profile.full_name, user.email)}
          />
          <div className="mt-10">
            <ProfileForm
              email={user.email}
              initial={{
                fullName: profile.full_name ?? "",
                phone: profile.phone ?? "",
              }}
            />
          </div>
          {profile.role === "admin" && (
            <p className="text-muted mt-6 text-xs leading-relaxed">
              This account is an administrator. The administration pages are
              built in a later phase.
            </p>
          )}
        </Panel>

        <Panel title="Sign-in and security">
          <p className="text-muted text-sm leading-relaxed">
            To change your password, ask for a reset link. It is sent to your
            email address, so only you can use it.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button href="/forgot-password" variant="outline">
              Change Password
            </Button>
            <SignOutButton variant="ghost" />
          </div>
        </Panel>
      </div>

      <div className="space-y-16">
        <Panel title="Kept with your account">
          <ul className="text-silver space-y-3 text-sm">
            <li>
              <Link
                href="/wishlist"
                className="hover:text-gold underline underline-offset-4 transition-colors"
              >
                Your wishlist
              </Link>
            </li>
            <li>
              <Link
                href="/configurator"
                className="hover:text-gold underline underline-offset-4 transition-colors"
              >
                Your saved configurations
              </Link>
            </li>
          </ul>
        </Panel>

        <Panel title="Requests you have sent">
          <p className="text-muted text-sm leading-relaxed">
            AUTOVÉRA is a demonstration: requests are stored with your account,
            and nothing more. No dealer reads them and no car is reserved.
          </p>

          <h3 className="text-ivory mt-8 font-serif text-2xl font-light">
            Enquiries
          </h3>
          {enquiries.length === 0 ? (
            <p className="text-muted mt-3 text-sm">
              None yet.{" "}
              <Link
                href="/contact"
                className="text-silver hover:text-gold underline underline-offset-4 transition-colors"
              >
                Send one
              </Link>
              .
            </p>
          ) : (
            <ul className="border-ivory/10 mt-4 border-t">
              {enquiries.map((item) => (
                <li key={item.id} className="border-ivory/10 border-b py-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-ivory text-sm">
                      {carName(item.vehicle_id)}
                    </p>
                    <p className="text-muted shrink-0 text-xs">
                      {STATUS_LABELS[item.status] ?? item.status} ·{" "}
                      {dayFormat.format(new Date(item.created_at))}
                    </p>
                  </div>
                  <p className="text-muted mt-1.5 line-clamp-2 text-xs leading-relaxed">
                    {item.message}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <h3 className="text-ivory mt-10 font-serif text-2xl font-light">
            Test drives
          </h3>
          {bookings.length === 0 ? (
            <p className="text-muted mt-3 text-sm">
              None yet.{" "}
              <Link
                href="/test-drive"
                className="text-silver hover:text-gold underline underline-offset-4 transition-colors"
              >
                Ask for one
              </Link>
              .
            </p>
          ) : (
            <ul className="border-ivory/10 mt-4 border-t">
              {bookings.map((item) => (
                <li
                  key={item.id}
                  className="border-ivory/10 flex items-baseline justify-between gap-4 border-b py-4"
                >
                  <p className="text-ivory text-sm">
                    {carName(item.vehicle_id)}
                  </p>
                  <p className="text-muted shrink-0 text-xs">
                    {STATUS_LABELS[item.status] ?? item.status} ·{" "}
                    {dayFormat.format(
                      new Date(`${item.preferred_date}T00:00:00Z`),
                    )}
                    , {item.preferred_time.slice(0, 5)}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <p className="text-muted/80 mt-8 text-xs leading-relaxed">
            The five most recent of each are shown. A full dashboard for
            following and managing them is coming soon, in a later phase.
          </p>
        </Panel>
      </div>
    </div>
  );
}

function AccountSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading your account"
      className="grid gap-16 lg:grid-cols-2 lg:gap-20"
    >
      {[0, 1].map((column) => (
        <div key={column} className="space-y-8">
          <div className="bg-ivory/10 h-3 w-36 animate-pulse" />
          <div className="bg-ivory/[0.06] h-24 animate-pulse" />
          <div className="bg-ivory/[0.06] h-12 animate-pulse" />
          <div className="bg-ivory/[0.06] h-12 animate-pulse" />
        </div>
      ))}
    </div>
  );
}

export default function AccountPage() {
  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Account" }]}
        eyebrow="Your account"
        title={
          <>
            Your <em className="text-gold">account</em>
          </>
        }
        description="Your details, and what AUTOVÉRA keeps for you."
      />
      <Container className="py-16 md:py-24">
        {supabaseConfigured ? (
          <Suspense fallback={<AccountSkeleton />}>
            <Account />
          </Suspense>
        ) : (
          <FormStatus tone="info">
            Accounts are not available on this copy of the site: it has not been
            connected to its account service.
          </FormStatus>
        )}
      </Container>
    </>
  );
}
