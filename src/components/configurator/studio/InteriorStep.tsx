"use client";

/*
  Step 03, Interior: the colours and finish of the cabin, seen from inside.

  Only a model with a real cabin has anything here. For a model without
  one, this step says so plainly instead of offering choices that would
  change nothing.

  Choosing here only changes the cabin. It never opens another step.
*/

import type { CSSProperties } from "react";
import { chosenChoice, type ConfigOption } from "@/lib/configurator/options";
import type { StudioStep } from "@/lib/configurator/steps";
import { cn } from "@/lib/utils";
import type { ConfigSelection } from "@/types";
import {
  DotRow,
  OptionCard,
  OptionNote,
  OptionTitle,
  Swatch,
  useCentredChoice,
} from "./parts";

export function InteriorStep({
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
  const seats = step.options.find((option) => option.id === "seats");
  const finish = step.options.find((option) => option.id === "seat-finish");
  const cabin = step.options.find((option) => option.id === "cabin");
  const seatChoice = seats ? chosenChoice(seats, selection) : null;
  const finishChoice = finish ? chosenChoice(finish, selection) : null;
  const cabinChoice = cabin ? chosenChoice(cabin, selection) : null;
  const row = useCentredChoice<HTMLDivElement>(
    ready && seatChoice ? seatChoice.id : "",
  );

  if (step.options.length === 0) {
    return (
      <div
        data-cover="bottom"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-30"
      >
        <div className="studio-rise pointer-events-auto mx-auto max-w-xl px-6 pt-3 pb-8 text-center lg:pb-10">
          <p className="text-gold text-[0.65rem] font-semibold tracking-[0.22em] uppercase">
            Not available for this model
          </p>
          <h3 className="text-ivory mt-3 font-serif text-2xl font-light">
            This 3D model has no cabin to configure
          </h3>
          <p className="text-studio-dim mt-3 text-[0.8rem] leading-relaxed">
            {step.unavailable}
          </p>
          <p className="text-studio-dim/75 mt-2 text-[0.68rem] leading-relaxed">
            Nothing is chosen in this step. The exterior and the wheels can
            still be configured.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-cover="bottom"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30"
    >
      {/* The cabin is bright: a darker foot keeps the cards readable. */}
      <div
        aria-hidden
        className="from-studio/90 absolute inset-x-0 -top-10 bottom-0 bg-gradient-to-t to-transparent"
      />
      <div className="pointer-events-auto relative mx-auto max-w-6xl pt-3 pb-5 lg:px-10 lg:pb-7">
        {seats && seatChoice && (
          <>
            <OptionTitle
              id="studio-seats-title"
              label={seats.label}
              value={ready ? seatChoice.label : ""}
              original={seatChoice.original}
              className="px-5 lg:px-0"
            />
            <div
              ref={row}
              role="radiogroup"
              aria-labelledby="studio-seats-title"
              // On a wide screen the cards share the row equally.
              style={{ "--cards": seats.choices.length } as CSSProperties}
              className="mt-2.5 flex snap-x [scrollbar-width:none] gap-2 overflow-x-auto px-5 lg:grid lg:grid-cols-[repeat(var(--cards),minmax(0,1fr))] lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
            >
              {seats.choices.map((choice, index) => {
                const selected = ready && choice.id === seatChoice.id;
                return (
                  <div
                    key={choice.id}
                    data-chosen={selected ? "" : undefined}
                    className="w-36 shrink-0 snap-center lg:w-auto"
                  >
                    <OptionCard
                      group={`${slug}-seats`}
                      choice={choice}
                      index={index}
                      selected={selected}
                      onChoose={() => onChoose(seats.id, choice.id)}
                      layout="stack"
                      sample={
                        <span className="block h-9 w-full">
                          <Swatch
                            colour={choice.swatch}
                            // Shown in the seat finish chosen beside it.
                            sheen={
                              finishChoice?.id === "suede" ? "suede" : "leather"
                            }
                            shape="block"
                          />
                        </span>
                      }
                      className="h-full"
                    />
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="mt-3.5 flex flex-wrap items-start gap-x-12 gap-y-3 px-5 lg:px-0">
          {finish && finishChoice && (
            <Chips
              group={`${slug}-seat-finish`}
              option={finish}
              chosenId={ready ? finishChoice.id : ""}
              tint={seatChoice?.swatch}
              onChoose={(choiceId) => onChoose(finish.id, choiceId)}
            />
          )}
          {cabin && cabinChoice && (
            <div>
              <OptionTitle
                id="studio-cabin-title"
                label={cabin.label}
                value={ready ? cabinChoice.label : ""}
                original={cabinChoice.original}
              />
              <div className="mt-0.5 -ml-2">
                <DotRow
                  group={`${slug}-cabin`}
                  option={cabin}
                  chosen={cabinChoice}
                  ready={ready}
                  labelledBy="studio-cabin-title"
                  onChoose={(choiceId) => onChoose(cabin.id, choiceId)}
                />
              </div>
            </div>
          )}
          <OptionNote className="max-w-md lg:pt-1">
            {[seats?.note, finish?.note, cabin?.note].filter(Boolean).join(" ")}
          </OptionNote>
        </div>
      </div>
    </div>
  );
}

/** A few named finishes, as a row of buttons that exclude each other. */
function Chips({
  group,
  option,
  chosenId,
  tint,
  onChoose,
}: {
  group: string;
  option: ConfigOption;
  /** Empty until the saved choices have loaded: nothing is marked yet. */
  chosenId: string;
  tint?: string;
  onChoose: (choiceId: string) => void;
}) {
  const chosen = option.choices.find((choice) => choice.id === chosenId);
  return (
    <div>
      <OptionTitle
        id={`studio-${option.id}-title`}
        label={option.label}
        value={chosen?.label ?? ""}
        original={chosen?.original}
      />
      <div
        role="radiogroup"
        aria-labelledby={`studio-${option.id}-title`}
        className="bg-studio-surface/85 mt-2 inline-flex border border-white/10"
      >
        {option.choices.map((choice, index) => {
          const selected = choice.id === chosenId;
          return (
            <label
              key={choice.id}
              title={choice.description}
              className={cn(
                "has-[:focus-visible]:outline-gold flex h-9 cursor-pointer items-center gap-2.5 px-3.5 text-[0.65rem] font-semibold tracking-[0.16em] uppercase transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-[3px]",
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
            </label>
          );
        })}
      </div>
    </div>
  );
}
