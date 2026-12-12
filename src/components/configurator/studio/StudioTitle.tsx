"use client";

/*
  What is written over the top left of the stage: where the visitor is, the
  name of the car, one line about the open step, how much has been changed,
  and the credit the model's licence asks for wherever the model is shown.

  The name is always what the 3D model really shows. When that is not the
  exact car in the listing, a label says so, and opens the details.
*/

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { STUDIO_STEPS, type StudioStepId } from "@/lib/configurator/steps";
import { cn } from "@/lib/utils";

export function StudioTitle({
  name,
  listing,
  differs,
  credit,
  step,
  intro,
  light,
  changes,
  ready,
  notices,
  onReset,
  onDetails,
}: {
  name: string;
  listing: { name: string; href: string };
  /** True when the 3D model is not the exact car in the listing. */
  differs: boolean;
  credit: { title: string; author: string; license: string };
  step: StudioStepId;
  /** One sentence about the open step. */
  intro: string;
  light: boolean;
  /** How many options differ from the model's own. */
  changes: number;
  /** False until the choices remembered in this browser have loaded. */
  ready: boolean;
  /** Things the visitor should know right now, e.g. that 3D is unavailable. */
  notices: string[];
  onReset: () => void;
  onDetails: () => void;
}) {
  const position = STUDIO_STEPS.findIndex((item) => item.id === step);
  const dim = light ? "text-ink-soft" : "text-studio-dim";
  const link = cn(
    "inline-flex min-h-6 items-center transition-colors duration-300",
    light ? "hover:text-ink" : "hover:text-ivory",
  );

  return (
    <div
      // On a phone this is a band across the picture, and the car is framed
      // below it. On a large screen it is a corner, and the car is not moved.
      // Beside the Summary the picture is small: the car always goes below.
      data-cover={step === "summary" ? "top" : "wide"}
      className={cn(
        "absolute left-5 z-30 max-w-[calc(100%-5.75rem)] sm:left-8 sm:max-w-[27rem] lg:top-[5.9rem] lg:left-10",
        // The Summary scrolls on a small screen, with its header above the
        // picture instead of over it.
        step === "summary" ? "top-4" : "top-[6.4rem]",
      )}
    >
      <nav
        aria-label="Breadcrumb"
        className={cn(
          "flex flex-wrap items-center gap-x-2.5 text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-700",
          dim,
        )}
      >
        <Link href="/configurator" className={link}>
          Configurator
        </Link>
        <span aria-hidden>/</span>
        <Link href={listing.href} className={link}>
          {listing.name}
        </Link>
      </nav>

      <h1
        className={cn(
          "mt-2.5 font-serif text-[1.75rem] leading-[1.05] font-light text-balance transition-colors duration-700 lg:text-[2.5rem]",
          light ? "text-ink" : "text-ivory",
        )}
      >
        {name}
      </h1>

      {differs && (
        <button
          type="button"
          onClick={onDetails}
          className={cn(
            "mt-3 border px-2.5 py-1.5 text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300",
            light
              ? "border-gold-deep/50 text-gold-deep hover:border-gold-deep"
              : "border-gold/40 text-gold hover:border-gold",
          )}
        >
          Not the exact car in the listing
        </button>
      )}

      {/* The step's sentence. The key replays its arrival for each step. */}
      <p
        key={step}
        className={cn(
          // Left out on a short screen, where the car needs the room.
          "studio-rise mt-3 hidden max-w-sm text-[0.82rem] leading-relaxed sm:block [@media(max-height:820px)]:hidden",
          dim,
        )}
      >
        {intro}
      </p>

      <div
        className={cn(
          "mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.65rem] transition-colors duration-700",
          dim,
        )}
      >
        {/* Progress through the four steps. */}
        <span className="flex items-center gap-2.5 tabular-nums">
          <span aria-hidden>{String(position + 1).padStart(2, "0")} / 04</span>
          <span className="sr-only">
            Step {position + 1} of {STUDIO_STEPS.length}
          </span>
          <span
            aria-hidden
            className={cn(
              "relative block h-px w-14",
              light ? "bg-black/15" : "bg-white/15",
            )}
          >
            <span
              className={cn(
                "ease-in-out-cubic absolute inset-0 origin-left transition-transform duration-500",
                light ? "bg-gold-deep" : "bg-gold",
              )}
              style={{
                transform: `scaleX(${(position + 1) / STUDIO_STEPS.length})`,
              }}
            />
          </span>
        </span>
        <span aria-live="polite">
          {!ready
            ? ""
            : changes === 0
              ? "As the 3D model comes"
              : `${changes} ${changes === 1 ? "change" : "changes"} from the original`}
        </span>
        <button
          type="button"
          onClick={onReset}
          disabled={changes === 0}
          className={cn(
            "-my-2 flex h-9 items-center gap-2 font-semibold tracking-[0.18em] uppercase transition-colors duration-300 disabled:pointer-events-none disabled:opacity-40",
            light ? "hover:text-ink" : "hover:text-gold",
          )}
        >
          <RotateCcw className="size-3" strokeWidth={1.5} />
          Reset
        </button>
      </div>

      {notices.map((notice) => (
        <p
          key={notice}
          role="status"
          className={cn(
            "mt-3 max-w-sm border px-3 py-2 text-[0.68rem] leading-relaxed",
            light
              ? "border-gold-deep/40 text-ink-soft"
              : "border-gold/40 text-silver",
          )}
        >
          {notice}
        </p>
      ))}

      {/* The credit the model's licence asks for, wherever it is shown. */}
      <p
        className={cn(
          "mt-3 text-[0.65rem] leading-relaxed transition-colors duration-700",
          light ? "text-ink-soft" : "text-studio-dim/75",
        )}
      >
        3D model: “{credit.title}” by {credit.author}, {credit.license}.{" "}
        <button
          type="button"
          onClick={onDetails}
          className={cn(
            "underline underline-offset-4 transition-colors duration-300",
            light
              ? "hover:text-ink decoration-black/25"
              : "hover:text-gold decoration-white/25",
          )}
        >
          Credit and details
        </button>
      </p>
    </div>
  );
}
