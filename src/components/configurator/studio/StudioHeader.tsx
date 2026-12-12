"use client";

/*
  The studio's own header: the AUTOVÉRA wordmark, the four steps, the price
  and the one button that moves the visitor on.

  Only two things in the whole studio change the step: the four step
  buttons here, and the "Next step" button. Choosing an option never does.

  The steps are plain buttons in a list, not a "tab" control on purpose. A
  tab control moves between tabs with the left and right arrow keys, and in
  the studio those keys step through the colours instead. So the steps are
  reached with the Tab key and opened with Enter or Space.
*/

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { useEffect, useRef } from "react";
import type { MouseEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  STUDIO_STEPS,
  stepLabel,
  type StudioStepId,
} from "@/lib/configurator/steps";
import { EASE, TIMING } from "@/lib/configurator/transitions";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Where on the screen a step change was asked for. The light screen spreads from there. */
export type StepOrigin = { x: number; y: number };

/** The middle of the button that was pressed, mouse or keyboard alike. */
export function originOf(event: MouseEvent<HTMLElement>): StepOrigin {
  const box = event.currentTarget.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

export function StudioHeader({
  step,
  light,
  price,
  onStep,
  onNext,
  onSave,
  saved,
}: {
  step: StudioStepId;
  /** True on the Summary screen: dark ink on warm paper. */
  light: boolean;
  /** The listing's demonstration price, in US dollars. */
  price: number;
  onStep: (step: StudioStepId, origin: StepOrigin) => void;
  onNext: (origin: StepOrigin) => void;
  /** The Summary's own button: saves the configuration. */
  onSave: () => void;
  /** True just after saving, to confirm it on the button. */
  saved: boolean;
}) {
  const reducedMotion = useReducedMotion() ?? false;
  const strip = useRef<HTMLOListElement>(null);

  // On a phone the four steps are wider than the screen: keep the open one
  // in sight.
  useEffect(() => {
    const row = strip.current;
    const open = row?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!row || !open || row.scrollWidth <= row.clientWidth) return;
    // Measured against the strip itself, so nothing else on the page moves.
    const rowBox = row.getBoundingClientRect();
    const openBox = open.getBoundingClientRect();
    row.scrollTo({
      left:
        row.scrollLeft +
        openBox.left -
        rowBox.left -
        (rowBox.width - openBox.width) / 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [step, reducedMotion]);

  return (
    <header
      data-cover="top"
      className={cn(
        "inset-x-0 top-0 z-50 grid grid-cols-[1fr_auto] items-center gap-x-6 px-5 transition-colors duration-700 sm:px-8 lg:h-[4.5rem] lg:grid-cols-[1fr_auto_1fr] lg:px-10",
        // On a phone the Summary scrolls: the header stays at the top of
        // the screen there, on solid paper.
        light ? "bg-paper sticky lg:absolute lg:bg-transparent" : "absolute",
      )}
    >
      <Link
        href="/"
        aria-label="AUTOVÉRA home"
        className={cn(
          "flex h-14 items-center justify-self-start font-serif text-xl font-medium tracking-[0.32em] transition-colors duration-700 lg:h-auto lg:text-2xl",
          light ? "text-ink" : "text-ivory",
        )}
      >
        AUTOV
        <span
          className={cn(
            "transition-colors duration-700",
            light ? "text-gold-deep" : "text-gold",
          )}
        >
          É
        </span>
        RA
      </Link>

      <nav
        aria-label="Configuration steps"
        className="order-last col-span-2 -mx-5 min-w-0 sm:-mx-8 lg:order-none lg:col-span-1 lg:mx-0"
      >
        <ol
          ref={strip}
          className={cn(
            "relative flex [scrollbar-width:none] overflow-x-auto transition-colors duration-700 lg:overflow-visible [&::-webkit-scrollbar]:hidden",
            light ? "bg-black/[0.07]" : "bg-white/[0.07]",
          )}
        >
          {STUDIO_STEPS.map((item) => {
            const open = item.id === step;
            return (
              <li key={item.id} className="relative shrink-0 grow">
                <button
                  type="button"
                  id={`studio-step-${item.id}`}
                  aria-current={open ? "step" : undefined}
                  onClick={(event) => onStep(item.id, originOf(event))}
                  className={cn(
                    "relative h-10 w-full px-4 text-[0.65rem] font-semibold tracking-[0.2em] whitespace-nowrap transition-colors lg:px-3 xl:px-6",
                    open
                      ? light
                        ? "text-paper"
                        : "text-studio"
                      : light
                        ? "text-ink-soft hover:text-ink"
                        : "text-studio-dim hover:text-ivory",
                  )}
                  style={{ transitionDuration: `${TIMING.small}s` }}
                >
                  {open && (
                    // The marker slides from the step that was open before.
                    <motion.span
                      layoutId="studio-step-marker"
                      aria-hidden
                      className={cn(
                        "absolute inset-0 transition-colors duration-700",
                        light ? "bg-ink" : "bg-ivory",
                      )}
                      transition={
                        reducedMotion
                          ? { duration: 0 }
                          : {
                              duration: TIMING.navigation,
                              ease: EASE.inOutCubic,
                            }
                      }
                    />
                  )}
                  <span className="relative">{stepLabel(item.id)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="flex items-center gap-4 justify-self-end xl:gap-5">
        <p
          className="hidden text-right leading-none sm:block"
          title="Illustrative price for demonstration only. This is not an offer of sale."
        >
          <span
            className={cn(
              "block text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-700",
              light ? "text-ink-soft" : "text-studio-dim",
            )}
          >
            Demo price
          </span>
          <span
            className={cn(
              "mt-1 block font-serif text-xl tabular-nums transition-colors duration-700",
              light ? "text-ink" : "text-ivory",
            )}
          >
            {formatPrice(price)}
          </span>
        </p>
        {step === "summary" ? (
          <button
            type="button"
            onClick={onSave}
            className="bg-gold text-ink hover:bg-gold-soft flex h-10 items-center gap-2.5 px-5 text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300"
          >
            {saved ? "Saved" : "Save"}
            {saved ? (
              <Check className="size-3.5" strokeWidth={2} />
            ) : (
              <ArrowRight className="size-3.5" strokeWidth={1.5} />
            )}
          </button>
        ) : (
          <button
            type="button"
            id="studio-next"
            onClick={(event) => onNext(originOf(event))}
            className="border-gold/70 text-gold hover:bg-gold hover:text-studio flex h-10 items-center gap-2.5 border px-5 text-[0.65rem] font-semibold tracking-[0.2em] whitespace-nowrap uppercase transition-colors duration-300"
          >
            Next step
            <ArrowRight className="size-3.5" strokeWidth={1.5} />
          </button>
        )}
      </div>
    </header>
  );
}
