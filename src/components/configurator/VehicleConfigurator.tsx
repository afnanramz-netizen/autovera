"use client";

/*
  The 3D Configurator for one car: /configurator/<car>

  The page is a studio that fills the screen. The car stands in the middle
  of it in 3D, and the visitor walks through four steps:

    01 — EXTERIOR   02 — WHEELS   03 — INTERIOR   04 — SUMMARY

  This component owns what joins the parts together:
  - which step is open, and
  - the visitor's choices.

  Only the four step buttons, the "Next step" button and the Summary's
  "Edit" buttons change the step. Choosing an option never does.

  Where the choices live (unchanged from before the studio):
  - In the Configurator store (src/stores/configurator.ts), which remembers
    them in the browser, one set per car.
  - In the web address, e.g. ?paint=midnight-blue&finish=matte, so the page
    can be shared. A link wins over what the browser remembered.
  Because they live there and not in a step, going back and forth between
  the steps can never lose them.
*/

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import {
  replaceLocationSearch,
  useLocationSearch,
} from "@/hooks/useLocationSearch";
import {
  allOptions,
  appearanceFor,
  chosenChoice,
  cleanSelection,
  describeSelection,
  sameSelection,
  selectionFromQuery,
  selectionToQuery,
  type ConfiguratorCatalogue,
} from "@/lib/configurator/options";
import {
  brakesUnavailable,
  buildStudioPlan,
  primaryOption,
  STUDIO_STEPS,
  vantageFor,
  type StudioStepId,
} from "@/lib/configurator/steps";
import type { PhotoCredit, PhotoInfo } from "@/lib/photo/compose";
import { cn } from "@/lib/utils";
import { useConfigurator } from "@/stores/configurator";
import type { ConfigSelection, InteriorView } from "@/types";
import { DetailsDrawer } from "./studio/DetailsDrawer";
import { ExteriorStep } from "./studio/ExteriorStep";
import { InteriorStep } from "./studio/InteriorStep";
import { StudioHeader, type StepOrigin } from "./studio/StudioHeader";
import {
  StudioStage,
  type StudioStageHandle,
  type StudioStatus,
} from "./studio/StudioStage";
import { StudioTitle } from "./studio/StudioTitle";
import {
  SummaryStep,
  type ListingFigures,
  type SummaryHandle,
} from "./studio/SummaryStep";
import { WheelsStep } from "./studio/WheelsStep";

type VehicleConfiguratorProps = {
  /** The listing's slug. Choices are remembered per car under this name. */
  slug: string;
  /** What this car's 3D model can change. Built from the vehicle data. */
  catalogue: ConfiguratorCatalogue;
  /** Everything the 3D view needs to show the car. */
  viewer: {
    /** What the 3D model really shows, e.g. "Porsche 911 Carrera 4S". */
    name: string;
    path: string;
    fileBytes: number;
    interiorViews: InteriorView[];
    /** True when the 3D model is not the exact car in the listing. */
    differs: boolean;
    /** Name of the wheel close-up. It mentions brakes only if the model has them. */
    wheelLabel: string;
    credit: PhotoCredit;
  };
  /** The listing the car belongs to: its name, price and figures. */
  listing: ListingFigures;
  /** The details and the full credit, shown in a layer of their own. */
  details: ReactNode;
};

export function VehicleConfigurator({
  slug,
  catalogue,
  viewer,
  listing,
  details,
}: VehicleConfiguratorProps) {
  const hydrated = useHydrated(useConfigurator);
  const remembered = useConfigurator((state) => state.drafts[slug]);
  const search = useLocationSearch();

  const frame = useRef<HTMLDivElement>(null);
  const stage = useRef<StudioStageHandle>(null);
  const summary = useRef<SummaryHandle>(null);

  const [step, setStep] = useState<StudioStepId>("exterior");
  /** Where the last step change was asked for, within the studio. */
  const [washOrigin, setWashOrigin] = useState<StepOrigin | null>(null);
  const [status, setStatus] = useState<StudioStatus>("loading");
  const [detailsOpen, setDetailsOpen] = useState(false);
  /** True from a save until the next change, to confirm it in the header. */
  const [justSaved, setJustSaved] = useState(false);

  const plan = useMemo(() => buildStudioPlan(catalogue), [catalogue]);
  const noBrakes = useMemo(() => brakesUnavailable(catalogue), [catalogue]);
  // Every material an option can change. The 3D stage prepares them once.
  const materials = useMemo(
    () => [
      ...new Set(allOptions(catalogue).flatMap((option) => option.materials)),
    ],
    [catalogue],
  );

  // What was remembered may be older than today's options: keep what fits.
  const selection = useMemo(
    () => cleanSelection(catalogue, remembered).selection,
    [catalogue, remembered],
  );
  const appearance = useMemo(
    () => appearanceFor(catalogue, selection),
    [catalogue, selection],
  );
  // What a photo of the car says under it: the choices, and the model's credit.
  const photo = useMemo<PhotoInfo>(
    () => ({
      name: viewer.name,
      subtitle: `Configurator · ${describeSelection(catalogue, selection)}`,
      credit: viewer.credit,
    }),
    [viewer.name, viewer.credit, catalogue, selection],
  );
  // Options in the opened link that this car does not have.
  const ignoredFromLink = useMemo(
    () => (search ? selectionFromQuery(catalogue, search).ignored : 0),
    [catalogue, search],
  );

  /*
    Keeps the web address and the remembered choices in step.

    It runs before the browser paints, so a shared link opens with its own
    choices at once instead of flashing the previous ones. It reads the
    address and the store directly (not through this component's variables)
    because both can be newer than the last time React drew the page.
  */
  useLayoutEffect(() => {
    if (!hydrated) return;
    const store = useConfigurator;
    const current = () =>
      cleanSelection(catalogue, store.getState().drafts[slug]).selection;
    const writeAddress = () => {
      const inAddress = selectionFromQuery(catalogue, window.location.search);
      if (sameSelection(inAddress.selection, current())) return;
      replaceLocationSearch(
        selectionToQuery(current(), window.location.search),
      );
    };

    const opened = selectionFromQuery(catalogue, window.location.search);
    if (opened.found) {
      // A link wins over what this browser remembered for the car.
      if (!sameSelection(opened.selection, current())) {
        store.getState().setDraft(slug, opened.selection);
      }
    } else {
      writeAddress();
    }
    // From here on, the address follows every change.
    return store.subscribe(writeAddress);
  }, [hydrated, catalogue, slug]);

  const change = useCallback(
    (next: ConfigSelection) => {
      useConfigurator.getState().setDraft(slug, next);
      setJustSaved(false);
    },
    [slug],
  );

  /** Makes a choice. It changes the car, and nothing else: the step stays. */
  const choose = useCallback(
    (optionId: string, choiceId: string) => {
      change(
        cleanSelection(catalogue, { ...selection, [optionId]: choiceId })
          .selection,
      );
      // Inside the cabin, turn to what was just changed.
      const vantage = vantageFor(optionId, viewer.interiorViews);
      if (vantage) stage.current?.show(vantage);
    },
    [catalogue, selection, change, viewer.interiorViews],
  );

  /** Opens a step. `origin` is where on the screen it was asked for. */
  function openStep(next: StudioStepId, origin: StepOrigin) {
    if (next === step) return;
    const box = frame.current?.getBoundingClientRect();
    setWashOrigin({
      x: origin.x - (box?.left ?? 0),
      y: origin.y - (box?.top ?? 0),
    });
    setStep(next);
  }

  function nextStep(origin: StepOrigin) {
    const index = STUDIO_STEPS.findIndex((item) => item.id === step);
    const next = STUDIO_STEPS[index + 1];
    if (next) openStep(next.id, origin);
  }

  const openDetails = useCallback(() => {
    // The details open in a layer that real full screen would hide.
    if (document.fullscreenElement) void document.exitFullscreen();
    setDetailsOpen(true);
  }, []);

  /*
    The left and right arrow keys step through the open step's main option
    (the paint colours, the wheel finishes, the seat colours). They never
    change the step. A group of choices that has the keyboard's attention
    handles its own arrow keys, as every group of radio buttons does.
  */
  useEffect(() => {
    const option = primaryOption(plan[step]);
    if (!option || !hydrated || detailsOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (
        event.defaultPrevented ||
        event.shiftKey ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"]',
        )
      ) {
        return;
      }
      event.preventDefault();
      const now = option.choices.findIndex(
        (choice) => choice.id === chosenChoice(option, selection).id,
      );
      const move = event.key === "ArrowRight" ? 1 : -1;
      const next =
        option.choices[
          (now + move + option.choices.length) % option.choices.length
        ];
      choose(option.id, next.id);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [plan, step, hydrated, detailsOpen, selection, choose]);

  const light = step === "summary";
  const paint = plan.exterior.options.find((option) => option.id === "paint");
  const changes = Object.keys(selection).length;
  const noPreview = status === "failed" || status === "unsupported";
  const notices = [
    ...(ignoredFromLink > 0
      ? [
          "Part of this link did not fit this car and was left out. Everything else is shown as the link describes.",
        ]
      : []),
    ...(noPreview
      ? [
          "The 3D view is not available right now, so changes cannot be seen on the car. Your choices are still recorded in the summary.",
        ]
      : []),
  ];

  return (
    <div
      ref={frame}
      data-studio
      data-studio-tone={light ? "light" : "dark"}
      className={cn(
        "relative isolate flex flex-col transition-colors duration-700",
        // The first three steps are one screen that never scrolls. The
        // Summary may scroll on a small screen, where it is one long page.
        light
          ? "bg-paper min-h-svh lg:h-svh lg:overflow-hidden"
          : "bg-studio h-svh overflow-hidden",
      )}
    >
      <StudioHeader
        step={step}
        light={light}
        price={listing.price}
        onStep={openStep}
        onNext={nextStep}
        onSave={() => summary.current?.save()}
        saved={justSaved}
      />

      <StudioStage
        ref={stage}
        name={viewer.name}
        path={viewer.path}
        fileBytes={viewer.fileBytes}
        interiorViews={viewer.interiorViews}
        wheelLabel={viewer.wheelLabel}
        listingHref={listing.href}
        appearance={appearance}
        materials={materials}
        photo={photo}
        step={step}
        light={light}
        washOrigin={washOrigin}
        tint={
          paint && hydrated ? chosenChoice(paint, selection).swatch : "#000000"
        }
        frame={frame}
        onDetails={openDetails}
        onStatus={setStatus}
        title={
          <StudioTitle
            name={viewer.name}
            listing={listing}
            differs={viewer.differs}
            credit={viewer.credit}
            step={step}
            intro={plan[step].intro}
            light={light}
            changes={changes}
            ready={hydrated}
            notices={notices}
            onReset={() => change({})}
            onDetails={openDetails}
          />
        }
      >
        {step === "exterior" && (
          <ExteriorStep
            slug={slug}
            step={plan.exterior}
            selection={selection}
            ready={hydrated}
            onChoose={choose}
          />
        )}
        {step === "wheels" && (
          <WheelsStep
            slug={slug}
            step={plan.wheels}
            selection={selection}
            ready={hydrated}
            brakesUnavailable={noBrakes}
            onChoose={choose}
          />
        )}
        {step === "interior" && (
          <InteriorStep
            slug={slug}
            step={plan.interior}
            selection={selection}
            ready={hydrated}
            onChoose={choose}
          />
        )}
      </StudioStage>

      {step === "summary" && (
        <SummaryStep
          ref={summary}
          slug={slug}
          name={viewer.name}
          differs={viewer.differs}
          catalogue={catalogue}
          plan={plan}
          selection={selection}
          ready={hydrated}
          listing={listing}
          brakesUnavailable={noBrakes}
          onEdit={openStep}
          onLoad={change}
          onSaved={() => setJustSaved(true)}
          onDetails={openDetails}
        />
      )}

      <DetailsDrawer open={detailsOpen} onClose={() => setDetailsOpen(false)}>
        {details}
      </DetailsDrawer>
    </div>
  );
}
