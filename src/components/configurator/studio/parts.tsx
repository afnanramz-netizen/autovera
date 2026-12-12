"use client";

/*
  Small pieces the studio's steps share: the titles above a group of choices,
  the round colour dots, the little wheel drawing, and the option cards.

  All of them are ordinary radio buttons underneath. That is what makes the
  arrow keys step through a group, and what tells a screen reader which
  choice is selected, without any extra code.
*/

import { useEffect, useRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import type { ConfigChoice, ConfigOption } from "@/lib/configurator/options";
import { cn } from "@/lib/utils";

/** A group's name with the chosen value beside it: "EXTERIOR COLOUR  Burgundy". */
export function OptionTitle({
  id,
  label,
  value,
  original,
  className,
}: {
  id: string;
  label: string;
  /** Empty until the saved choices have loaded, so nothing wrong flashes up. */
  value: string;
  original?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-h-6 items-baseline gap-3", className)}>
      <h3
        id={id}
        className="text-studio-dim text-[0.65rem] font-semibold tracking-[0.22em] whitespace-nowrap uppercase"
      >
        {label}
      </h3>
      <p
        aria-live="polite"
        className="text-ivory truncate font-serif text-lg leading-none"
      >
        {value}
      </p>
      {original && value && (
        <span className="text-gold/80 text-[0.65rem] font-semibold tracking-[0.18em] uppercase">
          Original
        </span>
      )}
    </div>
  );
}

/** The honest small print under a group of choices. */
export function OptionNote({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      className={cn(
        "text-studio-dim/75 text-[0.66rem] leading-relaxed",
        className,
      )}
    >
      {children}
    </p>
  );
}

/*
  A hint of how light falls on a swatch, drawn on top of its colour. It is
  only a drawing aid for the small samples: the real finish is on the car.
*/
const SHEENS: Record<string, string> = {
  paint:
    "linear-gradient(135deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.28) 100%)",
  gloss:
    "linear-gradient(125deg, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0.12) 24%, rgba(255,255,255,0) 46%, rgba(0,0,0,0.4) 100%)",
  metallic:
    "linear-gradient(125deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.22) 38%, rgba(255,255,255,0.05) 60%, rgba(0,0,0,0.32) 100%)",
  matte:
    "linear-gradient(125deg, rgba(255,255,255,0.07) 0%, rgba(0,0,0,0.1) 100%)",
  leather:
    "linear-gradient(125deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.3) 100%)",
  suede:
    "radial-gradient(circle at 50% 50%, rgba(0,0,0,0.12) 0%, rgba(255,255,255,0.16) 100%)",
};

/** A sample of a colour or finish: a dot, or a block that fills its box. */
export function Swatch({
  colour,
  sheen = "paint",
  shape = "dot",
  className,
}: {
  colour: string;
  /** Which light to draw on it: "paint", or the id of a finish. */
  sheen?: string;
  shape?: "dot" | "block";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative block shrink-0 overflow-hidden",
        shape === "dot" ? "size-4 rounded-full" : "h-full w-full",
        className,
      )}
      style={{ backgroundColor: colour }}
    >
      <span
        className="absolute inset-0"
        style={{ backgroundImage: SHEENS[sheen] ?? SHEENS.paint }}
      />
    </span>
  );
}

/**
 * A small drawing of a wheel in a given finish. It is a symbol, not a
 * picture of this car's wheel: every car keeps the wheels of its 3D model,
 * and only their finish changes.
 */
export function WheelDisc({
  colour,
  className,
}: {
  colour: string;
  className?: string;
}) {
  const style: CSSProperties = {
    backgroundImage: [
      // The hub.
      "radial-gradient(circle, rgba(0,0,0,0.75) 0 9%, transparent 10%)",
      // Light and shade across the face.
      "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0) 45%, rgba(0,0,0,0.38) 100%)",
      // Five spokes, as gaps between them.
      "repeating-conic-gradient(from 18deg, rgba(0,0,0,0.62) 0 46deg, transparent 46deg 72deg)",
      // The rim in the finish's colour, with the tyre around it.
      `radial-gradient(circle, ${colour} 0 70%, #0b0b0c 71% 100%)`,
    ].join(", "),
  };
  return (
    <span
      aria-hidden
      className={cn("block size-11 shrink-0 rounded-full", className)}
      style={style}
    />
  );
}

/** The two-digit number in front of a choice: "01". */
export const ordinal = (index: number) => String(index + 1).padStart(2, "0");

/**
 * One choice as a card: a number, a name, an optional line of description
 * and a sample. The selected card turns light, like a lit panel.
 */
export function OptionCard({
  group,
  choice,
  index,
  selected,
  onChoose,
  sample,
  layout = "row",
  className,
}: {
  /** The radio group's name. Cards with the same name exclude each other. */
  group: string;
  choice: ConfigChoice;
  index: number;
  selected: boolean;
  onChoose: () => void;
  sample: ReactNode;
  /** "row": the sample beside the text. "stack": the sample underneath. */
  layout?: "row" | "stack";
  className?: string;
}) {
  return (
    <label
      style={{ "--studio-order": index } as CSSProperties}
      className={cn(
        "studio-rise group has-[:focus-visible]:outline-gold relative flex cursor-pointer border transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-[3px]",
        layout === "row"
          ? "items-center gap-4 px-4 py-3"
          : "flex-col gap-3 p-3.5",
        selected
          ? "border-paper bg-paper text-ink"
          : "bg-studio-surface/85 text-ivory border-white/10 hover:border-white/35",
        className,
      )}
    >
      <input
        type="radio"
        name={group}
        value={choice.id}
        checked={selected}
        onChange={onChoose}
        className="sr-only"
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2.5">
          <span
            aria-hidden
            className={cn(
              "text-[0.65rem] tabular-nums transition-colors duration-300",
              selected ? "text-gold-deep" : "text-studio-dim/70",
            )}
          >
            {ordinal(index)}
          </span>
          <span className="text-[0.82rem] leading-tight font-medium">
            {choice.label}
          </span>
        </span>
        <span
          className={cn(
            "mt-1 block min-h-4 text-[0.66rem] leading-snug transition-colors duration-300",
            layout === "row" && "pl-[1.55rem]",
            selected ? "text-ink-soft" : "text-studio-dim/80",
          )}
        >
          {choice.original
            ? (choice.description ?? "As the 3D model comes")
            : choice.description}
        </span>
      </span>
      {sample}
    </label>
  );
}

/**
 * A row of colour dots: one radio group. Used for the smaller colour
 * choices, such as the brake calipers.
 */
export function DotRow({
  group,
  option,
  chosen,
  ready,
  labelledBy,
  onChoose,
}: {
  group: string;
  option: ConfigOption;
  chosen: ConfigChoice;
  ready: boolean;
  labelledBy: string;
  onChoose: (choiceId: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      className="flex flex-wrap gap-1"
    >
      {option.choices.map((choice) => {
        const selected = ready && choice.id === chosen.id;
        return (
          <label
            key={choice.id}
            title={choice.label}
            className="group has-[:focus-visible]:outline-gold relative flex size-9 cursor-pointer items-center justify-center has-[:focus-visible]:outline has-[:focus-visible]:outline-1"
          >
            <input
              type="radio"
              name={group}
              value={choice.id}
              checked={selected}
              onChange={() => onChoose(choice.id)}
              aria-label={
                choice.original ? `${choice.label}, original` : choice.label
              }
              className="sr-only"
            />
            <Swatch
              colour={choice.swatch}
              className={cn(
                "size-5 outline-1 outline-offset-[3px] transition-[outline-color] duration-300",
                selected
                  ? "outline-gold outline"
                  : "outline outline-transparent group-hover:outline-white/40",
              )}
            />
          </label>
        );
      })}
    </div>
  );
}

/**
 * Keeps the selected choice of a sideways-scrolling row in the middle of
 * it. Returns the ref to put on the row.
 */
export function useCentredChoice<Row extends HTMLElement>(chosenId: string) {
  const row = useRef<Row>(null);
  const reducedMotion = useReducedMotion() ?? false;

  useEffect(() => {
    const strip = row.current;
    const chosen = strip?.querySelector<HTMLElement>("[data-chosen]");
    if (!strip || !chosen || strip.scrollWidth <= strip.clientWidth) return;
    // Measured against the row itself, so nothing else on the page moves.
    const stripBox = strip.getBoundingClientRect();
    const chosenBox = chosen.getBoundingClientRect();
    strip.scrollTo({
      left:
        strip.scrollLeft +
        chosenBox.left -
        stripBox.left -
        (stripBox.width - chosenBox.width) / 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [chosenId, reducedMotion]);

  return row;
}
