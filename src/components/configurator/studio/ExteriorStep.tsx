"use client";

/*
  Step 01, Exterior: the paint colour and the paint finish.

  The colours run in a strip under the car, the chosen one in the middle.
  Each is a real radio button: the arrow keys step through them, and a
  finger can swipe the strip sideways.

  Choosing here only repaints the car. It never opens another step.
*/

import type { CSSProperties } from "react";
import { chosenChoice, type ConfigOption } from "@/lib/configurator/options";
import type { StudioStep } from "@/lib/configurator/steps";
import { cn } from "@/lib/utils";
import type { ConfigSelection } from "@/types";
import {
  OptionNote,
  OptionTitle,
  ordinal,
  Swatch,
  useCentredChoice,
} from "./parts";

export function ExteriorStep({
  slug,
  step,
  selection,
  ready,
  onChoose,
}: {
  slug: string;
  step: StudioStep;
  selection: ConfigSelection;
  /** False until the choices remembered in this browser have loaded. */
  ready: boolean;
  onChoose: (optionId: string, choiceId: string) => void;
}) {
  const paint = step.options.find((option) => option.id === "paint");
  const finish = step.options.find((option) => option.id === "finish");
  const paintChoice = paint ? chosenChoice(paint, selection) : null;

  return (
    <div
      data-cover="bottom"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30"
    >
      <div className="studio-rise pointer-events-auto mx-auto flex max-w-6xl flex-col items-center px-0 pt-2 pb-4 lg:pb-5">
        {step.unavailable && (
          <OptionNote className="px-6 text-center">
            {step.unavailable}
          </OptionNote>
        )}

        {paint && paintChoice && (
          <>
            <OptionTitle
              id="studio-paint-title"
              label={paint.label}
              value={ready ? paintChoice.label : ""}
              original={paintChoice.original}
              className="justify-center px-6"
            />
            <ColourStrip
              group={`${slug}-paint`}
              option={paint}
              chosenId={ready ? paintChoice.id : ""}
              onChoose={(choiceId) => onChoose(paint.id, choiceId)}
            />
          </>
        )}

        {finish && (
          <FinishRow
            group={`${slug}-finish`}
            option={finish}
            selection={selection}
            // The finishes are previewed in the chosen paint colour.
            tint={paintChoice?.swatch}
            ready={ready}
            onChoose={(choiceId) => onChoose(finish.id, choiceId)}
          />
        )}

        <OptionNote className="mt-2.5 max-w-5xl px-6 text-center">
          {[paint?.note, finish?.note].filter(Boolean).join(" ")}
        </OptionNote>
      </div>
    </div>
  );
}

/** The strip of colours. The chosen one is kept in the middle. */
function ColourStrip({
  group,
  option,
  chosenId,
  onChoose,
}: {
  group: string;
  option: ConfigOption;
  /** Empty until the saved choices have loaded: nothing is marked yet. */
  chosenId: string;
  onChoose: (choiceId: string) => void;
}) {
  const row = useCentredChoice<HTMLDivElement>(chosenId);

  return (
    <div
      ref={row}
      role="radiogroup"
      aria-labelledby="studio-paint-title"
      // The padding lets the first and the last colour reach the middle.
      className="mt-2 flex w-full snap-x [scrollbar-width:none] overflow-x-auto [mask-image:linear-gradient(to_right,transparent,#000_14%,#000_86%,transparent)] px-[calc(50%-3.5rem)] [&::-webkit-scrollbar]:hidden"
    >
      {option.choices.map((choice, index) => {
        const selected = choice.id === chosenId;
        return (
          <label
            key={choice.id}
            data-chosen={selected ? "" : undefined}
            style={{ "--studio-order": index } as CSSProperties}
            className={cn(
              "studio-rise group has-[:focus-visible]:outline-gold relative flex w-28 shrink-0 cursor-pointer snap-center flex-col items-center gap-1.5 px-2 pt-2 pb-2.5 text-center has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:-outline-offset-2",
              index > 0 && "border-l border-white/[0.08]",
            )}
          >
            <input
              type="radio"
              name={group}
              value={choice.id}
              checked={selected}
              onChange={() => onChoose(choice.id)}
              className="sr-only"
            />
            <span
              aria-hidden
              className={cn(
                "text-[0.52rem] tracking-[0.14em] whitespace-nowrap uppercase tabular-nums transition-colors duration-300",
                selected ? "text-gold" : "text-studio-dim/55",
              )}
            >
              {ordinal(index)}
              {choice.original && " · Original"}
            </span>
            <span
              className={cn(
                "flex min-h-7 items-center text-[0.78rem] leading-tight transition-colors duration-300",
                selected
                  ? "text-ivory"
                  : "text-studio-dim/60 group-hover:text-ivory",
              )}
            >
              {choice.label}
            </span>
            <Swatch
              colour={choice.swatch}
              className={cn(
                "size-4 outline-1 outline-offset-[3px] transition-[outline-color,transform] duration-300",
                selected
                  ? "outline-gold scale-110 outline"
                  : "outline outline-transparent group-hover:outline-white/40",
              )}
            />
            {choice.original && <span className="sr-only">Original</span>}
          </label>
        );
      })}
    </div>
  );
}

/** The paint finishes: a few named choices in a row. */
function FinishRow({
  group,
  option,
  selection,
  tint,
  ready,
  onChoose,
}: {
  group: string;
  option: ConfigOption;
  selection: ConfigSelection;
  tint?: string;
  ready: boolean;
  onChoose: (choiceId: string) => void;
}) {
  const chosen = chosenChoice(option, selection);
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-6">
      <h3
        id="studio-finish-title"
        className="text-studio-dim text-[0.58rem] font-semibold tracking-[0.22em] uppercase"
      >
        {option.label}
      </h3>
      <div
        role="radiogroup"
        aria-labelledby="studio-finish-title"
        className="flex border border-white/10"
      >
        {option.choices.map((choice, index) => {
          const selected = ready && choice.id === chosen.id;
          return (
            <label
              key={choice.id}
              title={choice.description}
              className={cn(
                "has-[:focus-visible]:outline-gold flex h-9 cursor-pointer items-center gap-2.5 px-3.5 text-[0.62rem] font-semibold tracking-[0.16em] uppercase transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-[3px]",
                index > 0 && "border-l border-white/10",
                selected
                  ? "bg-paper text-ink"
                  : "text-studio-dim hover:text-ivory",
              )}
            >
              <input
                type="radio"
                name={group}
                value={choice.id}
                checked={selected}
                onChange={() => onChoose(choice.id)}
                className="sr-only"
              />
              <Swatch
                colour={tint ?? choice.swatch}
                sheen={choice.id}
                className="size-3.5"
              />
              {choice.label}
              {choice.original && (
                <span
                  className={cn(
                    "text-[0.46rem] tracking-[0.16em]",
                    selected ? "text-gold-deep" : "text-gold/75",
                  )}
                >
                  Original
                </span>
              )}
            </label>
          );
        })}
      </div>
      <p aria-live="polite" className="text-studio-dim/80 text-[0.68rem]">
        {ready && chosen.description}
      </p>
    </div>
  );
}
