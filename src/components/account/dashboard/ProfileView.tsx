import Link from "next/link";
import { AvatarForm } from "@/components/account/AvatarForm";
import { ProfileForm } from "@/components/account/ProfileForm";
import {
  DashboardHeader,
  Panel,
  StatusBadge,
} from "@/components/account/dashboard/ui";
import type { ProfileData } from "@/lib/account/dashboard-types";
import { formatDay } from "@/lib/account/format";

/*
  The visitor's own profile.

  Two things can be changed here: the name and telephone number, and the
  picture. The email address belongs to the sign-in, and the role (customer
  or administrator) can only be changed from inside the database: the forms
  never send it, and the database refuses a change to it whoever asks.
*/

export function ProfileHeader() {
  return (
    <DashboardHeader
      eyebrow="Profile"
      title={
        <>
          Your <em className="text-gold">profile</em>
        </>
      }
      description="Your name, your telephone number and your picture."
    />
  );
}

export function EmailStatus({
  confirmedAt,
  known,
}: {
  confirmedAt: string | null;
  known: boolean;
}) {
  if (!known)
    return <StatusBadge tone="quiet">Not checked just now</StatusBadge>;
  return confirmedAt ? (
    <StatusBadge tone="gold">Verified</StatusBadge>
  ) : (
    <StatusBadge tone="red">Not verified</StatusBadge>
  );
}

export function ProfileView({ data }: { data: ProfileData }) {
  return (
    <div className="mt-10 grid gap-14 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:gap-12">
      <Panel title="Your details">
        <AvatarForm initialUrl={data.avatarUrl} initials={data.initials} />
        <div className="mt-10">
          <ProfileForm
            email={data.email}
            initial={{ fullName: data.fullName, phone: data.phone }}
          />
        </div>
      </Panel>

      <Panel title="Your account">
        <dl className="space-y-6">
          <div>
            <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
              Email address
            </dt>
            <dd className="mt-2 flex flex-wrap items-center gap-3">
              <span className="text-ivory text-sm break-all">
                {data.email ?? "Not known"}
              </span>
              <EmailStatus
                confirmedAt={data.emailConfirmedAt}
                known={data.emailStatusKnown}
              />
            </dd>
          </div>
          <div>
            <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
              Account created
            </dt>
            <dd className="text-ivory mt-2 text-sm">
              {formatDay(data.memberSince)}
            </dd>
          </div>
          {data.isAdmin && (
            <div>
              <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
                Role
              </dt>
              <dd className="text-ivory mt-2 text-sm">Administrator</dd>
            </div>
          )}
        </dl>

        <p className="text-muted mt-8 text-xs leading-relaxed">
          Changing the email address you sign in with is coming soon. Your
          password, your sessions and your account itself are in{" "}
          <Link
            href="/account/settings"
            className="text-silver hover:text-gold underline underline-offset-4 transition-colors"
          >
            Settings
          </Link>
          .
        </p>
      </Panel>
    </div>
  );
}
