import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { FormStatus } from "@/components/forms/fields";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/SectionHeading";
import type { VehicleRef } from "@/lib/account/dashboard-types";
import type {
  BookingStatus,
  EnquiryStatus,
} from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

/*
  The small pieces every dashboard page is built from: the page heading, a
  titled panel, status labels, the empty state, page links, and the grey
  shapes shown while a page loads.
*/

/** The top of a dashboard page: small label, serif title, optional actions. */
export function DashboardHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons shown beside the title on wider screens. */
  children?: ReactNode;
}) {
  return (
    <header className="border-ivory/10 flex flex-col gap-6 border-b pb-8 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="text-ivory mt-5 font-serif text-4xl leading-[1.05] font-light md:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="text-muted mt-4 text-sm leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {children}
        </div>
      )}
    </header>
  );
}

/** A titled block inside a page. */
export function Panel({
  title,
  aside,
  children,
  className,
  id,
}: {
  title: string;
  /** A link or note shown opposite the title. */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("scroll-mt-40", className)}>
      <div className="border-ivory/10 flex items-baseline justify-between gap-4 border-b pb-4">
        <h2 className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
          {title}
        </h2>
        {aside && <div className="shrink-0">{aside}</div>}
      </div>
      <div className="mt-7">{children}</div>
    </section>
  );
}

/** A quiet text link with an arrow, for "see all" and the like. */
export function ArrowLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group text-silver hover:text-gold -my-3 inline-flex items-center gap-2 py-3 text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300"
    >
      {children}
      <ArrowRight
        className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5"
        strokeWidth={1.5}
      />
    </Link>
  );
}

/* ---------- Status labels ---------- */

type Tone = "gold" | "neutral" | "quiet" | "red";

const TONES: Record<Tone, { box: string; dot: string }> = {
  gold: { box: "border-gold/50 text-gold", dot: "bg-gold" },
  neutral: { box: "border-ivory/25 text-silver", dot: "bg-silver" },
  quiet: { box: "border-ivory/10 text-muted", dot: "bg-muted" },
  red: { box: "border-red-400/40 text-red-200", dot: "bg-red-300" },
};

export function StatusBadge({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 border px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.18em] whitespace-nowrap uppercase",
        TONES[tone].box,
      )}
    >
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", TONES[tone].dot)}
      />
      {children}
    </span>
  );
}

/*
  A request is "Pending" until an administrator changes it. Nothing on the
  site may call a request confirmed before that has happened.
*/
const BOOKING_STATUS: Record<BookingStatus, { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "neutral" },
  confirmed: { label: "Confirmed", tone: "gold" },
  completed: { label: "Completed", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "red" },
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { label, tone } = BOOKING_STATUS[status];
  return <StatusBadge tone={tone}>{label}</StatusBadge>;
}

const ENQUIRY_STATUS: Record<EnquiryStatus, { label: string; tone: Tone }> = {
  new: { label: "New", tone: "neutral" },
  in_progress: { label: "In Progress", tone: "gold" },
  answered: { label: "Responded", tone: "gold" },
  closed: { label: "Closed", tone: "quiet" },
};

export function EnquiryStatusBadge({ status }: { status: EnquiryStatus }) {
  const { label, tone } = ENQUIRY_STATUS[status];
  return <StatusBadge tone={tone}>{label}</StatusBadge>;
}

/* ---------- Empty and problem states ---------- */

type Action = { label: string; href: string };

/** Shown when a list has nothing in it yet. */
export function EmptyState({
  icon,
  title,
  children,
  action,
  secondaryAction,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: Action;
  secondaryAction?: Action;
}) {
  return (
    <div className="border-ivory/10 relative flex flex-col items-center overflow-hidden border px-6 py-16 text-center md:py-20">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_45%_55%_at_50%_0%,rgba(198,166,107,0.10),transparent_70%)]"
      />
      <span className="text-gold relative">{icon}</span>
      <h2 className="text-ivory relative mt-6 font-serif text-3xl font-light md:text-4xl">
        {title}
      </h2>
      <p className="text-muted relative mt-4 max-w-md text-sm leading-relaxed">
        {children}
      </p>
      {(action || secondaryAction) && (
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          {action && <Button href={action.href}>{action.label}</Button>}
          {secondaryAction && (
            <Button href={secondaryAction.href} variant="outline">
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Why a page cannot show the account, in a sentence. */
export function AccountProblemNotice({
  problem,
}: {
  problem: "unavailable" | "not-set-up" | "failed" | "needs-update";
}) {
  const text = {
    unavailable:
      "We could not reach the account service just now, so this page cannot be shown. The rest of the site works as usual. Please try again in a moment.",
    "not-set-up":
      "You are signed in, but the site's database has not been set up yet, so there is nothing to show here. Once the database files have been run (see docs/backend/README.md), this page will fill in.",
    failed:
      "This page could not be loaded just now. Please try again in a moment.",
    "needs-update":
      "This page needs a database update that has not been run on this copy of the site yet (docs/backend/README.md, step 2). Nothing is lost: it will appear once that is done.",
  }[problem];
  return (
    <div className="mt-10 max-w-2xl">
      <FormStatus tone={problem === "failed" ? "error" : "info"}>
        {text}
      </FormStatus>
    </div>
  );
}

/* ---------- Pages of a long list ---------- */

export function Pagination({
  page,
  pages,
  basePath,
}: {
  page: number;
  pages: number;
  /** The list's own address, without "?page=". */
  basePath: string;
}) {
  if (pages <= 1) return null;
  const href = (target: number) =>
    target <= 1 ? basePath : `${basePath}?page=${target}`;
  const linkClass =
    "border-ivory/15 text-silver hover:border-gold hover:text-gold flex h-10 items-center gap-2 border px-4 text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300";
  const offClass =
    "border-ivory/10 text-muted/50 flex h-10 items-center gap-2 border px-4 text-[0.65rem] font-semibold tracking-[0.18em] uppercase";

  return (
    <nav
      aria-label="Pages"
      className="mt-10 flex items-center justify-between gap-4"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={linkClass}>
          <ArrowLeft className="size-3.5" strokeWidth={1.5} />
          Newer
        </Link>
      ) : (
        <span aria-hidden className={offClass}>
          <ArrowLeft className="size-3.5" strokeWidth={1.5} />
          Newer
        </span>
      )}
      <p className="text-muted text-xs" aria-current="page">
        Page {page} of {pages}
      </p>
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={linkClass}>
          Older
          <ArrowRight className="size-3.5" strokeWidth={1.5} />
        </Link>
      ) : (
        <span aria-hidden className={offClass}>
          Older
          <ArrowRight className="size-3.5" strokeWidth={1.5} />
        </span>
      )}
    </nav>
  );
}

/* ---------- A listing's photograph, small ---------- */

export function VehicleThumb({
  vehicle,
  className,
}: {
  vehicle: VehicleRef | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-charcoal relative aspect-[4/3] w-full shrink-0 overflow-hidden",
        className,
      )}
    >
      {vehicle && (
        <Image
          src={vehicle.image.src}
          alt={vehicle.image.alt}
          fill
          sizes="(min-width: 640px) 180px, 100vw"
          className="object-cover"
        />
      )}
    </div>
  );
}

/* ---------- While a page loads ---------- */

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="mt-10 space-y-5">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="border-ivory/10 flex animate-pulse flex-col gap-5 border p-5 sm:flex-row"
        >
          <div className="bg-ivory/[0.06] aspect-[4/3] w-full sm:w-44" />
          <div className="flex-1 space-y-3">
            <div className="bg-ivory/10 h-3 w-24" />
            <div className="bg-ivory/10 h-6 w-3/5" />
            <div className="bg-ivory/[0.06] h-3 w-4/5" />
            <div className="bg-ivory/[0.06] h-3 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PanelsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading"
      className="mt-10 grid gap-12 xl:grid-cols-2"
    >
      {[0, 1].map((column) => (
        <div key={column} className="animate-pulse space-y-6">
          <div className="bg-ivory/10 h-3 w-36" />
          <div className="bg-ivory/[0.06] h-20" />
          <div className="bg-ivory/[0.06] h-12" />
          <div className="bg-ivory/[0.06] h-12" />
        </div>
      ))}
    </div>
  );
}
