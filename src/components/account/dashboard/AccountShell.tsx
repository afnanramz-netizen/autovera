import type { ReactNode } from "react";
import { AccountNav } from "@/components/account/dashboard/AccountNav";
import { SignOutButton } from "@/components/account/SignOutButton";
import { Container } from "@/components/ui/Container";
import type { DashboardIdentity } from "@/lib/account/dashboard-types";

/*
  The frame around every dashboard page.

  Wide screens: a sidebar on the left (who is signed in, the pages, sign
  out) that stays in view while the page scrolls.
  Narrow screens: who is signed in on top, then the pages as a strip that
  scrolls sideways and stays under the site's bar.
*/
export function AccountShell({
  identity,
  preview = false,
  initialUnread,
  banner,
  children,
}: {
  /** Who is signed in. Filled in a moment after the frame appears. */
  identity: ReactNode;
  preview?: boolean;
  initialUnread?: number | null;
  /** A notice above everything, used by the development preview. */
  banner?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[30rem] bg-[radial-gradient(ellipse_50%_70%_at_0%_0%,rgba(198,166,107,0.12),transparent_70%)]"
      />
      <Container className="relative pt-28 pb-20 md:pt-32 md:pb-28">
        {banner}
        <div className="lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:gap-14 xl:gap-20">
          {/* "contents" on narrow screens: the strip then belongs to the
              whole page, so it can stay in view as the page scrolls. */}
          <div className="contents lg:sticky lg:top-28 lg:block lg:self-start">
            {identity}
            <AccountNav preview={preview} initialUnread={initialUnread} />
            <div className="mt-6 hidden lg:block">
              <SignOutButton
                variant="ghost"
                className="h-12 justify-start px-5"
              />
            </div>
          </div>
          <div className="mt-10 min-w-0 lg:mt-0">{children}</div>
        </div>
      </Container>
    </div>
  );
}

/** Who is signed in: picture, name and email. */
export function AccountIdentity({ identity }: { identity: DashboardIdentity }) {
  return (
    <div className="flex items-center gap-4">
      <div className="border-gold/40 bg-charcoal flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border">
        {identity.avatarUrl ? (
          // A private, short-lived link: not something for the image
          // optimiser, which would keep its own copy.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={identity.avatarUrl}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          <span aria-hidden className="text-gold font-serif text-xl">
            {identity.initials}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
          {identity.isAdmin ? "Administrator" : "Signed in as"}
        </p>
        <p className="text-ivory mt-1 truncate font-serif text-xl leading-tight">
          {identity.name?.trim() || "Your account"}
        </p>
        {identity.email && (
          <p className="text-muted mt-0.5 truncate text-xs">{identity.email}</p>
        )}
      </div>
      <div className="shrink-0 lg:hidden">
        <SignOutButton variant="ghost" className="px-2" />
      </div>
    </div>
  );
}

export function AccountIdentitySkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading your account"
      className="flex animate-pulse items-center gap-4"
    >
      <div className="bg-ivory/10 size-14 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <div className="bg-ivory/10 h-2.5 w-20" />
        <div className="bg-ivory/10 h-5 w-36" />
        <div className="bg-ivory/[0.06] h-2.5 w-44" />
      </div>
    </div>
  );
}
