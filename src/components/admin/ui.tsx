import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ConnectionNotice } from "@/components/admin/notice";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { Button } from "@/components/ui/Button";
import {
  AVAILABILITY_LABEL,
  BOOKING_STATUS_LABEL,
  ENQUIRY_STATUS_LABEL,
} from "@/lib/admin/labels";
import type {
  AvailabilityStatus,
  BookingStatus,
  EnquiryStatus,
} from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";

/*
  The building blocks of every administrator page: the heading, the
  glass cards, the figures, the status labels, the pager and the shapes
  shown while a page loads.
*/

/** The top of a page: small label, serif title, optional actions. */
export function AdminHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-6 pb-8 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="text-ivory mt-4 font-serif text-4xl leading-[1.05] font-light md:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="text-muted mt-3 text-sm leading-relaxed">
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

/** A glass panel with a gold hairline along its top edge. */
export function Card({
  title,
  aside,
  children,
  className,
  bodyClassName,
  id,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "border-ivory/10 relative border bg-white/[0.025] backdrop-blur-xl",
        "before:via-gold/50 before:absolute before:inset-x-8 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:to-transparent",
        className,
      )}
    >
      {(title || aside) && (
        <div className="border-ivory/[0.07] flex items-center justify-between gap-4 border-b px-5 py-4 md:px-6">
          {title && (
            <h2 className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
              {title}
            </h2>
          )}
          {aside && <div className="shrink-0 text-xs">{aside}</div>}
        </div>
      )}
      <div className={cn("p-5 md:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

/** One figure, large, with what it counts. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  href,
  trend,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  href?: string;
  /** A small chart for the card's corner. */
  trend?: ReactNode;
  tone?: "default" | "attention";
}) {
  const body = (
    <div
      className={cn(
        "border-ivory/10 group relative h-full overflow-hidden border bg-white/[0.025] p-5 backdrop-blur-xl transition-colors duration-500",
        "before:via-gold/60 before:absolute before:inset-x-6 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:to-transparent",
        href && "hover:border-gold/40 hover:bg-gold/[0.04]",
        tone === "attention" && "border-gold/30",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
          {label}
        </p>
        {icon && (
          <span className="text-gold/80 border-ivory/10 flex size-8 items-center justify-center rounded-full border">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        <p className="text-ivory font-serif text-[2.6rem] leading-none font-light tabular-nums">
          {value}
        </p>
        {trend}
      </div>
      {hint && (
        <p className="text-muted mt-3 text-xs leading-relaxed">{hint}</p>
      )}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

/* ---------- Status labels ---------- */

type Tone = "gold" | "neutral" | "quiet" | "red" | "solid";

const TONES: Record<Tone, { box: string; dot: string }> = {
  gold: { box: "border-gold/50 text-gold", dot: "bg-gold" },
  neutral: { box: "border-ivory/25 text-silver", dot: "bg-silver" },
  quiet: { box: "border-ivory/10 text-muted", dot: "bg-muted" },
  red: { box: "border-red-400/40 text-red-200", dot: "bg-red-300" },
  solid: { box: "border-gold bg-gold text-obsidian", dot: "bg-obsidian" },
};

export function StatusPill({
  tone,
  children,
}: {
  tone: Tone;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 border px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.16em] whitespace-nowrap uppercase",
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

const ENQUIRY_TONE: Record<EnquiryStatus, Tone> = {
  new: "gold",
  in_progress: "neutral",
  answered: "neutral",
  closed: "quiet",
};
export function EnquiryPill({ status }: { status: EnquiryStatus }) {
  return (
    <StatusPill tone={ENQUIRY_TONE[status]}>
      {ENQUIRY_STATUS_LABEL[status]}
    </StatusPill>
  );
}

const BOOKING_TONE: Record<BookingStatus, Tone> = {
  pending: "gold",
  confirmed: "neutral",
  completed: "quiet",
  cancelled: "red",
};
export function BookingPill({ status }: { status: BookingStatus }) {
  return (
    <StatusPill tone={BOOKING_TONE[status]}>
      {BOOKING_STATUS_LABEL[status]}
    </StatusPill>
  );
}

const AVAILABILITY_TONE: Record<AvailabilityStatus, Tone> = {
  Available: "gold",
  Reserved: "neutral",
  "Arriving Soon": "quiet",
  Sold: "solid",
};
export function AvailabilityPill({ status }: { status: AvailabilityStatus }) {
  return (
    <StatusPill tone={AVAILABILITY_TONE[status]}>
      {AVAILABILITY_LABEL[status]}
    </StatusPill>
  );
}

/* ---------- Empty, unavailable and problem states ---------- */

export function EmptyPanel({
  icon,
  title,
  children,
  action,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: { label: string; href: string };
}) {
  return (
    <div className="border-ivory/10 relative flex flex-col items-center overflow-hidden border px-6 py-16 text-center">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_45%_55%_at_50%_0%,rgba(198,166,107,0.09),transparent_70%)]"
      />
      <span className="text-gold relative">{icon}</span>
      <h2 className="text-ivory relative mt-5 font-serif text-3xl font-light">
        {title}
      </h2>
      <p className="text-muted relative mt-3 max-w-md text-sm leading-relaxed">
        {children}
      </p>
      {action && (
        <div className="relative mt-7">
          <Button href={action.href}>{action.label}</Button>
        </div>
      )}
    </div>
  );
}

/** A measure the site cannot give, and why. Never shown as a zero. */
export function Unavailable({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="border-ivory/15 border border-dashed p-5">
      <p className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
        Not measured
      </p>
      <p className="text-silver mt-3 font-serif text-2xl font-light">{title}</p>
      <p className="text-muted mt-2 text-xs leading-relaxed">{children}</p>
    </div>
  );
}

/** Why a page has nothing to show, in a sentence. */
export function ProblemNotice({
  problem,
}: {
  problem: "unavailable" | "not-set-up" | "failed" | "needs-update";
}) {
  return <ConnectionNotice problem={problem} />;
}

/* ---------- Pages of a long list ---------- */

export function Pager({
  page,
  pages,
  total,
  basePath,
  params,
  noun,
}: {
  page: number;
  pages: number;
  total: number;
  basePath: string;
  /** The filters in force, kept when moving between pages. */
  params: Record<string, string>;
  noun: string;
}) {
  const href = (target: number) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params))
      if (value) next.set(key, value);
    if (target > 1) next.set("page", String(target));
    const query = next.toString();
    return query ? `${basePath}?${query}` : basePath;
  };
  const link =
    "border-ivory/15 text-silver hover:border-gold hover:text-gold flex h-10 items-center gap-2 border px-4 text-[0.65rem] font-semibold tracking-[0.16em] uppercase transition-colors duration-300";
  const off =
    "border-ivory/10 text-muted/40 flex h-10 items-center gap-2 border px-4 text-[0.65rem] font-semibold tracking-[0.16em] uppercase";

  return (
    <nav
      aria-label="Pages"
      className="mt-6 flex items-center justify-between gap-4"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={link}>
          <ArrowLeft className="size-3.5" strokeWidth={1.5} /> Previous
        </Link>
      ) : (
        <span aria-hidden className={off}>
          <ArrowLeft className="size-3.5" strokeWidth={1.5} /> Previous
        </span>
      )}
      <p className="text-muted text-center text-xs" aria-current="page">
        Page {page} of {pages}
        <span className="hidden sm:inline">
          {" "}
          · {total.toLocaleString("en-US")} {noun}
        </span>
      </p>
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={link}>
          Next <ArrowRight className="size-3.5" strokeWidth={1.5} />
        </Link>
      ) : (
        <span aria-hidden className={off}>
          Next <ArrowRight className="size-3.5" strokeWidth={1.5} />
        </span>
      )}
    </nav>
  );
}

/* ---------- Small pieces ---------- */

/** A name and what it is, stacked: used in every list. */
export function Cell({
  primary,
  secondary,
  className,
}: {
  primary: ReactNode;
  secondary?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-ivory truncate text-sm">{primary}</p>
      {secondary && (
        <p className="text-muted mt-0.5 truncate text-xs">{secondary}</p>
      )}
    </div>
  );
}

/** A label above a value, for detail pages. */
export function Fact({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase">
        {label}
      </dt>
      <dd className="text-ivory mt-1.5 text-sm leading-relaxed break-words">
        {children}
      </dd>
    </div>
  );
}

export function BackLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="tracking-luxe text-silver hover:text-gold mb-6 inline-flex min-h-6 items-center gap-2 text-[0.65rem] font-semibold uppercase transition-colors"
    >
      <ArrowLeft className="size-3.5" strokeWidth={1.5} />
      {children}
    </Link>
  );
}

export function Initials({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "border-gold/40 bg-charcoal text-gold flex size-10 shrink-0 items-center justify-center rounded-full border font-serif text-base",
        className,
      )}
    >
      {text}
    </span>
  );
}

/* ---------- While a page loads ---------- */

const bar = "animate-pulse bg-ivory/[0.07]";

export function ListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-3">
      <div className={cn(bar, "h-14")} />
      <div className="border-ivory/10 border">
        {Array.from({ length: rows }, (_, index) => (
          <div
            key={index}
            className="border-ivory/[0.06] flex items-center gap-5 border-b p-4 last:border-0"
          >
            <div className={cn(bar, "h-12 w-16 shrink-0")} />
            <div className="flex-1 space-y-2">
              <div className={cn(bar, "h-3.5 w-2/5")} />
              <div className={cn(bar, "h-3 w-1/4 opacity-60")} />
            </div>
            <div className={cn(bar, "hidden h-3.5 w-20 sm:block")} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={cn(bar, "h-36")} />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className={cn(bar, "h-80")} />
        <div className={cn(bar, "h-80")} />
      </div>
    </div>
  );
}
