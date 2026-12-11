"use client";

/*
  Step 02, Wheels: the finish of the wheels and the colour of the brake
  calipers. The camera is at the front wheel while this step is open.

  Every car keeps the wheels that are part of its own 3D model: there is
  one wheel design, and the step says so. What changes is the finish. The
  cards stand at the right on a wide screen and run along the bottom on a
  narrow one.

  Choosing here only changes the wheels. It never opens another step.
*/

import { chosenChoice } from "@/lib/configurator/options";
import type { StudioStep } from "@/lib/configurator/steps";
import type { ConfigSelection } from "@/types";
import {
  DotRow,
  OptionCard,
  OptionNote,
  OptionTitle,
  useCentredChoice,
  WheelDisc,
} from "./parts";

export function WheelsStep({
  slug,
  step,
  selection,
  ready,
  brakesUnavailable,
  onChoose,
}: {
  slug: string;
  step: StudioStep;
  selection: ConfigSelection;
  /** False until the choices remembered in this browser have loaded. */
  ready: boolean;
  /** Why this car has no brake options, or null when it has them. */
  brakesUnavailable: string | null;
  onChoose: (optionId: string, choiceId: string) => void;
}) {
  const design = step.options.find((option) => option.id === "wheel-design");
  const wheels = step.options.find((option) => option.id === "wheels");
  const calipers = step.options.find((option) => option.id === "calipers");
  const wheelChoice = wheels ? chosenChoice(wheels, selection) : null;
  const caliperChoice = calipers ? chosenChoice(calipers, selection) : null;
  const row = useCentredChoice<HTMLDivElement>(
    ready && wheelChoice ? wheelChoice.id : "",
  );

  return (
    <div
      // Along the bottom on a narrow screen, at the right on a wide one.
      data-cover="auto"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex flex-col justify-end lg:inset-x-auto lg:top-[9.4rem] lg:right-10 lg:bottom-7 lg:w-[20rem] lg:justify-center"
    >
      {/* A darker side behind the cards: the bodywork can be bright. */}
      <div
        aria-hidden
        className="from-studio/95 via-studio/75 absolute -inset-y-[30rem] -right-10 -left-24 hidden bg-gradient-to-l to-transparent lg:block"
      />
      <div
        data-lenis-prevent
        className="pointer-events-auto relative pt-3 pb-5 lg:max-h-full lg:[scrollbar-width:thin] lg:overflow-y-auto lg:overscroll-contain lg:p-px"
      >
        {step.unavailable && (
          <OptionNote className="px-5 lg:px-0">{step.unavailable}</OptionNote>
        )}

        {wheels && wheelChoice && (
          <>
            <OptionTitle
              id="studio-wheels-title"
              label={wheels.label}
              value={ready ? wheelChoice.label : ""}
              original={wheelChoice.original}
              className="px-5 lg:px-0"
            />
            <div
              ref={row}
              role="radiogroup"
              aria-labelledby="studio-wheels-title"
              className="mt-2.5 flex snap-x [scrollbar-width:none] gap-2 overflow-x-auto px-5 lg:flex-col lg:gap-1.5 lg:overflow-visible lg:px-0 [&::-webkit-scrollbar]:hidden"
            >
              {wheels.choices.map((choice, index) => {
                const selected = ready && choice.id === wheelChoice.id;
                return (
                  <div
                    key={choice.id}
                    data-chosen={selected ? "" : undefined}
                    className="w-56 shrink-0 snap-center lg:w-auto"
                  >
                    <OptionCard
                      group={`${slug}-wheels`}
                      choice={
                        choice.original
                          ? { ...choice, description: "The model's own finish" }
                          : choice
                      }
                      index={index}
                      selected={selected}
                      onChoose={() => onChoose(wheels.id, choice.id)}
                      sample={<WheelDisc colour={choice.swatch} />}
                      className="lg:py-2.5"
                    />
                  </div>
                );
              })}
            </div>
            <OptionNote className="mt-2.5 px-5 lg:px-0">
              {wheels.note}
            </OptionNote>
          </>
        )}

        {design && (
          <p className="text-studio-dim/75 mt-3 px-5 text-[0.66rem] leading-relaxed lg:px-0">
            <span className="text-studio-dim text-[0.58rem] font-semibold tracking-[0.22em] uppercase">
              {design.label}
            </span>
            <span className="text-ivory mx-2.5">
              {design.choices[0]?.label}
            </span>
            <span className="hidden sm:inline">{design.note}</span>
            <span className="sm:hidden">The only design for this model.</span>
          </p>
        )}

        {calipers && caliperChoice ? (
          <div className="mt-3.5 px-5 lg:px-0">
            <OptionTitle
              id="studio-calipers-title"
              label={calipers.label}
              value={ready ? caliperChoice.label : ""}
              original={caliperChoice.original}
            />
            <div className="mt-1 -ml-2">
              <DotRow
                group={`${slug}-calipers`}
                option={calipers}
                chosen={caliperChoice}
                ready={ready}
                labelledBy="studio-calipers-title"
                onChoose={(choiceId) => onChoose(calipers.id, choiceId)}
              />
            </div>
            <OptionNote className="mt-1.5">{calipers.note}</OptionNote>
          </div>
        ) : (
          brakesUnavailable && (
            <p className="text-studio-dim/75 mt-3.5 px-5 text-[0.66rem] leading-relaxed lg:px-0">
              <span className="text-studio-dim mr-2.5 text-[0.58rem] font-semibold tracking-[0.22em] uppercase">
                Brakes
              </span>
              Not available. {brakesUnavailable}
            </p>
          )
        )}
      </div>
    </div>
  );
}
