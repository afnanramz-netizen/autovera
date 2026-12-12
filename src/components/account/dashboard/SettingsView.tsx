import Link from "next/link";
import { EmailStatus } from "@/components/account/dashboard/ProfileView";
import {
  ChangePasswordForm,
  DeletionRequestForm,
  ResendConfirmationButton,
  SignOutOthersButton,
  WithdrawDeletionButton,
} from "@/components/account/dashboard/SettingsForms";
import { DashboardHeader, Panel } from "@/components/account/dashboard/ui";
import { SignOutButton } from "@/components/account/SignOutButton";
import { FormStatus } from "@/components/forms/fields";
import type { SettingsData } from "@/lib/account/dashboard-types";
import { formatDay } from "@/lib/account/format";

/*
  Account settings: the sign-in itself, and the account's existence.

  Nothing on this page can delete an account. A customer can only ask, and
  the page says so.
*/

export function SettingsHeader() {
  return (
    <DashboardHeader
      eyebrow="Settings"
      title={
        <>
          Account <em className="text-gold">settings</em>
        </>
      }
      description="Your sign-in, your sessions and your account."
    />
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
        {label}
      </dt>
      <dd className="text-ivory mt-2 text-sm">{children}</dd>
    </div>
  );
}

export function SettingsView({ data }: { data: SettingsData }) {
  const unverified = data.emailStatusKnown && data.emailConfirmedAt === null;

  return (
    <div className="mt-10 space-y-16">
      <Panel title="Account information">
        <dl className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          <Fact label="Email address">
            <span className="break-all">{data.email ?? "Not known"}</span>
          </Fact>
          <Fact label="Account created">{formatDay(data.memberSince)}</Fact>
          <Fact label="Last sign-in">
            {data.lastSignInAt ? formatDay(data.lastSignInAt) : "Not known"}
          </Fact>
        </dl>
        <p className="text-muted mt-6 text-xs leading-relaxed">
          Your name, telephone number and picture are in your{" "}
          <Link
            href="/account/profile"
            className="text-silver hover:text-gold underline underline-offset-4 transition-colors"
          >
            profile
          </Link>
          .
        </p>
      </Panel>

      <Panel title="Email verification" id="email">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-ivory text-sm break-all">
            {data.email ?? "Not known"}
          </span>
          <EmailStatus
            confirmedAt={data.emailConfirmedAt}
            known={data.emailStatusKnown}
          />
        </div>
        <p className="text-muted mt-4 max-w-xl text-sm leading-relaxed">
          {!data.emailStatusKnown
            ? "The sign-in service could not be asked just now. Please open this page again in a moment."
            : data.emailConfirmedAt
              ? `You confirmed this address on ${formatDay(data.emailConfirmedAt)}, by opening the link that was sent to it.`
              : "This address has not been confirmed yet. Open the link in the email that was sent to it."}
        </p>
        {unverified && data.email && (
          <div className="mt-6">
            <ResendConfirmationButton email={data.email} />
          </div>
        )}
      </Panel>

      <Panel title="Password" id="password">
        <div className="max-w-xl">
          <ChangePasswordForm />
          <p className="text-muted mt-6 text-xs leading-relaxed">
            Forgotten your current password?{" "}
            <Link
              href="/forgot-password"
              className="text-silver hover:text-gold underline underline-offset-4 transition-colors"
            >
              Ask for a reset link
            </Link>
            . It is sent to your email address, so only you can use it.
          </p>
        </div>
      </Panel>

      <Panel title="Sessions" id="sessions">
        <p className="text-muted max-w-xl text-sm leading-relaxed">
          You stay signed in on each device until you sign out there, or sign it
          out from here. AUTOVÉRA cannot show you a list of your devices, but it
          can sign them out.
        </p>
        <div className="mt-6 flex flex-wrap items-start gap-3">
          <SignOutButton />
          <SignOutOthersButton />
          <SignOutButton variant="ghost" everywhere />
        </div>
      </Panel>

      <Panel title="Delete your account" id="delete">
        {data.deletion.state === "unavailable" ? (
          <div className="max-w-xl">
            <FormStatus tone="info">
              Asking for your account to be deleted needs a database update that
              has not been run on this copy of the site yet. It is coming soon.
            </FormStatus>
          </div>
        ) : data.deletion.state === "open" ? (
          <div className="max-w-xl space-y-6">
            <FormStatus tone="info">
              You asked for this account to be deleted on{" "}
              {formatDay(data.deletion.createdAt)}. Nothing has been deleted
              yet: the site&apos;s administrator carries a request out by hand.
              Until then your account works as usual, and you can withdraw the
              request.
            </FormStatus>
            <WithdrawDeletionButton />
          </div>
        ) : (
          <div className="max-w-xl">
            <p className="text-muted text-sm leading-relaxed">
              You can ask for your account to be deleted. This sends a request;
              it does not delete anything by itself. The site&apos;s
              administrator then removes the account, and everything kept with
              it goes at the same moment. You can withdraw the request at any
              time before that.
            </p>
            <div className="mt-8">
              <DeletionRequestForm />
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
