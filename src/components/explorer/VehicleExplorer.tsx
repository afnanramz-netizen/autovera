"use client";

/*
  The 3D Vehicle Explorer: the large 3D view and everything that floats on
  it. The view buttons, zoom, reset, full screen, the loading bar and the
  error messages all live here.

  This file must not import three.js. The 3D picture itself is
  LazyExplorerStage, which downloads three.js and the model only once this
  component is on screen, and only if the browser can show 3D at all.

  The 3D Configurator uses this same component as its 3D view (the
  "configurator" variant): it stays in sight while the visitor scrolls the
  options, and it shows the colours and finishes the visitor has chosen.
*/

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import { useReducedMotion } from "motion/react";
import {
  ArrowDown,
  Camera,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { LazyExplorerStage } from "@/components/three/LazyExplorerStage";
import { ModelErrorBoundary } from "@/components/three/ModelErrorBoundary";
import { PhotoStatus } from "@/components/three/PhotoStatus";
import { usePhoto } from "@/hooks/usePhoto";
import type { PhotoCredit } from "@/lib/photo/compose";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Button } from "@/components/ui/Button";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useWebglSupport } from "@/hooks/useWebglSupport";
import {
  EXTERIOR_VIEWS,
  HOME_VIEW,
  sameView,
  type ExplorerApi,
  type ExplorerView,
  type ModelAppearance,
} from "@/lib/explorer/views";
import { cn } from "@/lib/utils";
import type { InteriorView } from "@/types";

export type VehicleExplorerProps = {
  /** What the 3D model really shows, e.g. "Porsche 911 Carrera 4S". */
  name: string;
  path: string;
  fileBytes: number;
  /** Empty for a model without an interior: no interior button is shown. */
  interiorViews: InteriorView[];
  /** How the model differs from the listed car, or null when it is the same. */
  difference: string | null;
  /**
   * The two names side by side when they differ: what the 3D model shows
   * and what the listing is. Null when the model is the listed car.
   */
  identity: { shown: string; listed: string } | null;
  /** Name of the wheel close-up. It mentions brakes only if the model has them. */
  wheelLabel: string;
  /** Printed on every photo taken here, as the model's licence asks. */
  credit: PhotoCredit;
  listing: { name: string; href: string };
  /** What this page is, as the last step of the breadcrumb trail. */
  pageLabel?: string;
  /**
   * "explorer" is the 3D Explorer page. "configurator" is the same view
   * beside the Configurator's options: it stays in sight while the page
   * scrolls, and leaves the small print to the options panel.
   */
  variant?: "explorer" | "configurator";
  /** Colours and finishes to show. Left out, the model looks as in its file. */
  appearance?: ModelAppearance;
  /** Lets the page around the 3D view move the camera. */
  ref?: Ref<ExplorerHandle>;
  /** Called when the 3D view starts loading, is ready, or cannot be shown. */
  onStatus?: (status: ExplorerStatus) => void;
};

/** The part of the 3D view another component may drive. */
export type ExplorerHandle = {
  /**
   * Moves the camera to a view. With `unlessIn`, it stays where it is when
   * it is already in one of those kinds of view.
   */
  show: (
    view: ExplorerView,
    options?: { unlessIn?: ExplorerView["kind"][] },
  ) => void;
};

export type ExplorerStatus = "loading" | "ready" | "failed" | "unsupported";

const HOME: ExplorerView = { kind: "exterior", id: HOME_VIEW };
const WHEEL: ExplorerView = { kind: "detail", id: "wheel" };

/** How long the screen stays dark when stepping in or out of the cabin. */
const CURTAIN_MS = 340;
/** How long the browser gets to answer a request for real full screen. */
const FULLSCREEN_WAIT_MS = 700;
/** After this long, the loading message admits it is taking a while. */
const SLOW_AFTER_MS = 12000;

export function VehicleExplorer({
  name,
  path,
  fileBytes,
  interiorViews,
  difference,
  identity,
  wheelLabel,
  credit,
  listing,
  pageLabel = "3D Explorer",
  variant = "explorer",
  appearance,
  ref,
  onStatus,
}: VehicleExplorerProps) {
  const configuring = variant === "configurator";
  const reducedMotion = useReducedMotion() ?? false;
  const webgl = useWebglSupport();

  const frame = useRef<HTMLElement>(null);
  const title = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const bottomBar = useRef<HTMLDivElement>(null);
  const switcher = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const api = useRef<ExplorerApi | null>(null);
  const photo = usePhoto(api, reducedMotion);

  /** Counts "Try again" presses. A new number loads the 3D view afresh. */
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  /** True when the 3D engine itself, not the model, failed to download. */
  const [engineFailed, setEngineFailed] = useState(false);
  const [percent, setPercent] = useState(0);
  const [slowAttempt, setSlowAttempt] = useState(-1);
  const [view, setView] = useState<ExplorerView | null>(null);
  const [interacted, setInteracted] = useState(false);
  /** The view waiting behind the dark curtain, while stepping in or out. */
  const [pending, setPending] = useState<ExplorerView | null>(null);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  /** Our own "fill the screen" mode, for browsers without real full screen. */
  const [expanded, setExpanded] = useState(false);
  /** Pixels of the 3D picture hidden under the title and under the buttons. */
  const [covered, setCovered] = useState({ top: 0, bottom: 0 });

  const ready = phase === "ready";
  const inside = view?.kind === "interior";
  const fullscreen = nativeFullscreen || expanded;
  const slow = phase === "loading" && slowAttempt === attempt;

  /* ---------- What the 3D stage tells us ---------- */

  const handleProgress = useCallback(
    (fraction: number) => setPercent(Math.round(fraction * 100)),
    [],
  );
  const handleReady = useCallback((controls: ExplorerApi) => {
    api.current = controls;
    setPhase("ready");
    // A timestamp in the browser's performance record: how long after the
    // page was opened the car was on screen. Read in the developer tools.
    performance.mark("explorer-ready");
    // Lets a developer read the camera from the browser console.
    if (process.env.NODE_ENV === "development") {
      (window as unknown as { __explorer?: ExplorerApi }).__explorer = controls;
    }
  }, []);
  const handleError = useCallback(() => {
    api.current = null;
    setPhase("failed");
  }, []);
  const handleEngineError = useCallback(() => {
    api.current = null;
    setEngineFailed(true);
    setPhase("failed");
  }, []);
  const handleInteract = useCallback(() => setInteracted(true), []);

  const status: ExplorerStatus = webgl === false ? "unsupported" : phase;
  useEffect(() => {
    onStatus?.(status);
  }, [onStatus, status]);

  /* ---------- Framing ---------- */

  // Measure how much of the picture the title and the buttons cover, and
  // keep measuring as the window changes. The camera frames the car in the
  // space that is left, so nothing is ever laid over the car.
  useEffect(() => {
    const box = picture.current;
    if (!box) return;
    const measure = () => {
      const area = box.getBoundingClientRect();
      const heading = title.current?.getBoundingClientRect();
      const choice = switcher.current?.getBoundingClientRect();
      const bar = bottomBar.current?.getBoundingClientRect();
      // Whichever reaches further down: the title or the outside/inside switch.
      // (A hidden one measures as nothing at all. From tablet size up the
      // Configurator keeps its switch in the bottom bar instead.)
      const top = Math.round(
        Math.max(
          0,
          heading?.height ? heading.bottom - area.top : 0,
          choice?.height ? choice.bottom - area.top : 0,
        ),
      );
      const bottom = Math.round(bar ? area.bottom - bar.top : 0);
      setCovered((now) =>
        now.top === top && now.bottom === bottom ? now : { top, bottom },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [
      box,
      title.current,
      switcher.current,
      bottomBar.current,
    ]) {
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [fullscreen, inside, configuring]);

  /* ---------- Loading ---------- */

  useEffect(() => {
    if (phase !== "loading") return;
    const timer = window.setTimeout(
      () => setSlowAttempt(attempt),
      SLOW_AFTER_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, attempt]);

  function retry() {
    // The 3D engine is kept by the browser once it failed: only a fresh page
    // can ask for it again. A model, on the other hand, can be re-requested.
    if (engineFailed) {
      window.location.reload();
      return;
    }
    setPercent(0);
    setView(null);
    setPhase("loading");
    setAttempt((count) => count + 1);
  }

  /* ---------- Views ---------- */

  function show(next: ExplorerView) {
    if (!api.current) return;
    setInteracted(true);
    const crossing = (next.kind === "interior") !== inside;
    if (crossing && !reducedMotion) {
      // Stepping in or out of the cabin: dim the picture first, then cut.
      setPending(next);
    } else {
      api.current.show(next);
    }
  }

  // The picture is dark now: change the view, then let the light back in.
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => {
      api.current?.show(pending);
      setPending(null);
    }, CURTAIN_MS);
    return () => window.clearTimeout(timer);
  }, [pending]);

  function reset() {
    // Inside the cabin, "reset" looks straight ahead again from the same seat.
    show(inside && view ? view : HOME);
  }

  useImperativeHandle(ref, () => ({
    show(next, options) {
      // No view is selected once the visitor has turned the car by hand,
      // which only happens outside.
      const kind = view?.kind ?? "exterior";
      if (options?.unlessIn?.includes(kind)) return;
      show(next);
    },
  }));

  // Keep the chosen view's button in sight when the row of buttons scrolls.
  useEffect(() => {
    const row = strip.current;
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !chosen || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({
      left: chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [view, reducedMotion]);

  function onKeyDown(event: KeyboardEvent) {
    const controls = api.current;
    if (!controls) return;
    switch (event.key) {
      case "ArrowLeft":
        controls.rotate(-12);
        break;
      case "ArrowRight":
        controls.rotate(12);
        break;
      case "+":
      case "=":
        controls.zoom("in");
        break;
      case "-":
      case "_":
        controls.zoom("out");
        break;
      case "Home":
        reset();
        break;
      default:
        return;
    }
    event.preventDefault();
    setInteracted(true);
  }

  /* ---------- Full screen ---------- */

  useEffect(() => {
    const sync = () => {
      const active = document.fullscreenElement === frame.current;
      setNativeFullscreen(active);
      // Real full screen arrived after all: drop our own stand-in.
      if (active) setExpanded(false);
    };
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  // Our own full-screen mode: hold the page still and lift the Explorer
  // above the site's navigation bar (see globals.css).
  useScrollLock(expanded);
  useEffect(() => {
    if (!expanded) return;
    const root = document.documentElement;
    root.dataset.explorerExpanded = "true";
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      delete root.dataset.explorerExpanded;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  function toggleFullscreen() {
    const element = frame.current;
    if (!element) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (expanded) {
      setExpanded(false);
    } else if (document.fullscreenEnabled && element.requestFullscreen) {
      // Some browsers refuse (iPhones, for one), and a browser built into
      // another app may not answer at all. Either way the button must do
      // something: fill the screen ourselves.
      const standIn = () => {
        if (document.fullscreenElement !== element) setExpanded(true);
      };
      const waiting = window.setTimeout(standIn, FULLSCREEN_WAIT_MS);
      element.requestFullscreen().then(
        () => {
          window.clearTimeout(waiting);
          standIn();
        },
        () => {
          window.clearTimeout(waiting);
          setExpanded(true);
        },
      );
    } else {
      setExpanded(true);
    }
  }

  /* ---------- The buttons of the view selector ---------- */

  type ViewChoice = { view: ExplorerView; label: string; gap?: boolean };
  const choices: ViewChoice[] = inside
    ? interiorViews.map<ViewChoice>((item) => ({
        view: { kind: "interior", id: item.id },
        label: item.label,
      }))
    : [
        ...EXTERIOR_VIEWS.map<ViewChoice>((item) => ({
          view: { kind: "exterior", id: item.id },
          label: item.label,
        })),
        { view: WHEEL, label: wheelLabel, gap: true },
      ];

  const spot = inside
    ? interiorViews.find((item) => item.id === view?.id)
    : undefined;

  /** Outside or inside the car. Only for a model that has an interior. */
  const outsideInside = (place: "top" | "bar") =>
    interiorViews.length > 0 && (
      <div
        ref={place === "top" ? switcher : undefined}
        role="group"
        aria-label="Outside or inside"
        className={cn(
          "border-ivory/12 bg-obsidian/60 pointer-events-auto border backdrop-blur-md",
          // The Configurator shows it at the top of a phone's small picture,
          // and with the views at the bottom from tablet size up.
          !configuring
            ? "flex"
            : place === "top"
              ? "flex md:hidden"
              : "hidden md:flex",
        )}
      >
        <Choice active={!inside} onClick={() => show(HOME)}>
          Exterior
        </Choice>
        <Choice
          active={inside}
          onClick={() => show({ kind: "interior", id: interiorViews[0].id })}
        >
          Interior
        </Choice>
      </div>
    );

  return (
    <section
      ref={frame}
      aria-label={`${name} in 3D`}
      className={cn(
        "bg-obsidian flex flex-col",
        expanded
          ? "fixed inset-0 z-[60] h-dvh"
          : configuring
            ? // Stays in sight below the navigation bar while the options scroll.
              // On a very low screen it would leave no room for them, so there
              // it scrolls with the page instead.
              "sticky top-20 z-20 self-start md:top-0 md:h-[56svh] md:min-h-[26rem] lg:h-svh lg:min-h-[40rem] [@media(max-height:560px)]:relative [@media(max-height:560px)]:top-0"
            : "relative md:h-svh md:min-h-[40rem]",
      )}
    >
      {/* Name of the car. Above the 3D view on phones, laid over it on desktop. */}
      <header
        ref={title}
        className={cn(
          "relative z-30 px-6 pb-5 md:pointer-events-none md:absolute md:top-0 md:left-0 md:max-w-xl md:px-10 md:pb-0",
          // Full screen on a phone gives the whole screen to the car: the
          // name moves to the small print under the picture. The
          // Configurator's phone layout prints the name above this view.
          fullscreen
            ? "hidden md:block md:pt-10"
            : configuring
              ? "hidden md:block md:pt-28"
              : "pt-26 md:pt-28",
        )}
      >
        <ExplorerHeading
          name={name}
          listing={listing}
          pageLabel={pageLabel}
          differs={difference !== null}
          // The details are behind the full-screen view: a label, not a link.
          linked={!fullscreen}
        />
      </header>

      <div
        ref={picture}
        className={cn(
          "relative overflow-hidden",
          fullscreen
            ? "min-h-0 flex-1"
            : configuring
              ? "h-[42svh] min-h-[17rem] md:h-auto md:min-h-0 md:flex-1"
              : "h-[58svh] min-h-[22rem] md:h-auto md:min-h-0 md:flex-1",
        )}
      >
        {/* The showroom: a dark room with a pool of light where the car stands. */}
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 transition-opacity duration-700",
            inside ? "opacity-0" : "opacity-100",
          )}
          style={{
            background:
              "radial-gradient(ellipse 75% 50% at 50% 60%, rgba(70, 77, 92, 0.34) 0%, rgba(20, 22, 27, 0) 72%), linear-gradient(to bottom, #0a0b0e 0%, #0e1014 58%, #08090b 100%)",
          }}
        />

        {webgl && phase !== "failed" && (
          <div
            role="application"
            aria-label={`Interactive 3D view of the ${name}. Drag to turn it. With the keyboard, the left and right arrow keys turn it, plus and minus zoom, and Home resets the view.`}
            tabIndex={0}
            onKeyDown={onKeyDown}
            className={cn(
              "ease-luxe absolute inset-0 z-10 cursor-grab touch-none transition-opacity duration-1000 focus-visible:-outline-offset-8 active:cursor-grabbing",
              ready ? "opacity-100" : "opacity-0",
            )}
          >
            <ModelErrorBoundary
              key={attempt}
              onError={handleEngineError}
              fallback={null}
            >
              <LazyExplorerStage
                key={attempt}
                path={path}
                fileBytes={fileBytes}
                interiorViews={interiorViews}
                covered={covered}
                appearance={appearance}
                reducedMotion={reducedMotion}
                onProgress={handleProgress}
                onReady={handleReady}
                onError={handleError}
                onViewChange={setView}
                onInteract={handleInteract}
              />
            </ModelErrorBoundary>
          </div>
        )}

        {/* Soft shading so the text and buttons stay readable over the car. */}
        <div
          aria-hidden
          className="from-obsidian/70 pointer-events-none absolute inset-x-0 top-0 z-10 hidden h-64 bg-gradient-to-b to-transparent md:block"
        />
        <div
          aria-hidden
          className="from-obsidian/75 pointer-events-none absolute inset-x-0 bottom-0 z-10 h-36 bg-gradient-to-t to-transparent"
        />

        {/* The dark moment between outside and inside. */}
        <div
          aria-hidden
          className={cn(
            "bg-obsidian pointer-events-none absolute inset-0 z-20 transition-opacity duration-300",
            pending ? "opacity-100" : "opacity-0",
          )}
        />

        {/*
          The controls. They are in the page from the start, unseen and
          switched off ("inert"), so their size is known before the car
          appears and the first view can already be framed around them.
        */}
        <div
          inert={!ready}
          className={cn(
            "pointer-events-none absolute inset-0 z-30 transition-opacity duration-700",
            ready ? "opacity-100" : "opacity-0",
          )}
        >
          <>
            <PhotoStatus
              flash={photo.flash}
              note={photo.note}
              className="top-16 md:top-28"
            />
            {/* Top row: outside or inside, and the tools. */}
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3 md:inset-x-10 md:top-28 md:justify-end">
              {outsideInside("top") || <span />}

              <div
                className={cn(
                  "pointer-events-auto flex flex-col gap-2 md:absolute md:right-0",
                  // Half-way up the picture, whose height differs per layout.
                  configuring
                    ? "md:top-[calc(28svh-13rem)] lg:top-[calc(50svh-13rem)]"
                    : "md:top-[calc(50svh-13rem)]",
                )}
              >
                {/* A phone zooms with two fingers: its small picture is left free. */}
                <Tool
                  label="Zoom in"
                  className={cn(configuring && "hidden md:flex")}
                  onClick={() => api.current?.zoom("in")}
                >
                  <Plus />
                </Tool>
                <Tool
                  label="Zoom out"
                  className={cn(configuring && "hidden md:flex")}
                  onClick={() => api.current?.zoom("out")}
                >
                  <Minus />
                </Tool>
                <Tool label="Reset view" onClick={reset}>
                  <RotateCcw />
                </Tool>
                <Tool
                  label="Take a photo"
                  onClick={() =>
                    void photo.take({
                      name,
                      subtitle: pageLabel,
                      credit,
                    })
                  }
                >
                  <Camera />
                </Tool>
                <Tool
                  label={fullscreen ? "Exit full screen" : "Full screen"}
                  onClick={toggleFullscreen}
                >
                  {fullscreen ? <Minimize2 /> : <Maximize2 />}
                </Tool>
              </div>
            </div>

            {/* Bottom: a hint for first-time visitors, then the views. */}
            <div
              ref={bottomBar}
              className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-3 px-3 md:bottom-8"
            >
              <p
                aria-live="polite"
                className={cn(
                  "text-silver/90 min-h-4 text-center text-[0.65rem] tracking-[0.2em] uppercase transition-opacity duration-700",
                  spot || !interacted ? "opacity-100" : "opacity-0",
                )}
              >
                {spot ? (
                  <span className="bg-obsidian/65 text-ivory inline-block px-3 py-1.5 text-xs tracking-normal normal-case backdrop-blur-md">
                    {spot.description} Drag to look around.
                  </span>
                ) : (
                  <>
                    <span className="[@media(pointer:coarse)]:hidden">
                      Drag to rotate · Scroll to zoom
                    </span>
                    <span className="hidden [@media(pointer:coarse)]:inline">
                      Drag to rotate · Pinch to zoom
                    </span>
                  </>
                )}
              </p>
              {configuring && outsideInside("bar")}
              <div
                ref={strip}
                role="group"
                aria-label={inside ? "Places inside the cabin" : "Camera view"}
                className="border-ivory/12 bg-obsidian/60 pointer-events-auto flex max-w-full touch-pan-x [scrollbar-width:none] overflow-x-auto border backdrop-blur-md [&::-webkit-scrollbar]:hidden"
              >
                {choices.map((choice) => (
                  <Choice
                    key={`${choice.view.kind}-${choice.view.id}`}
                    active={sameView(view, choice.view)}
                    gap={choice.gap}
                    onClick={() => show(choice.view)}
                  >
                    {choice.label}
                  </Choice>
                ))}
              </div>
            </div>

            {!fullscreen && !configuring && (
              <a
                href="#explorer-details"
                className="text-muted hover:text-gold pointer-events-auto absolute right-10 bottom-8 hidden h-11 items-center gap-2.5 text-[0.65rem] tracking-[0.2em] uppercase transition-colors duration-300 xl:flex"
              >
                Details
                <ArrowDown className="size-3.5" strokeWidth={1.5} />
              </a>
            )}
          </>
        </div>

        {/* Loading. */}
        {webgl !== false && phase === "loading" && (
          <div
            role="status"
            className="absolute inset-0 z-40 flex flex-col items-center justify-center px-6 text-center"
          >
            <p className="text-silver text-[0.65rem] tracking-[0.24em] uppercase">
              {percent >= 100
                ? "Preparing the 3D view"
                : "Loading the 3D model"}
            </p>
            <div
              aria-hidden
              className="bg-ivory/12 mt-5 h-px w-44 overflow-hidden"
            >
              <div
                className="bg-gold ease-luxe h-full origin-left transition-transform duration-500"
                style={{ transform: `scaleX(${Math.max(percent, 4) / 100})` }}
              />
            </div>
            <p
              aria-hidden
              className="text-ivory mt-4 font-serif text-2xl font-light tabular-nums"
            >
              {percent}
              <span className="text-muted ml-1 font-sans text-xs">%</span>
            </p>
            {slow && (
              <p className="text-muted mt-5 max-w-xs text-xs leading-relaxed">
                This is taking longer than usual. On a slow connection the model
                can need a little while.
              </p>
            )}
          </div>
        )}

        {/* The 3D view could not be shown. The rest of the page still works. */}
        {(phase === "failed" || webgl === false) && (
          <div
            role="alert"
            className="absolute inset-0 z-40 flex flex-col items-center justify-center px-6 text-center"
          >
            <TriangleAlert className="text-gold size-6" strokeWidth={1.3} />
            <h2 className="text-ivory mt-5 font-serif text-3xl font-light">
              {webgl === false
                ? "This browser cannot show 3D"
                : "The 3D view could not be loaded"}
            </h2>
            <p className="text-silver/80 mt-4 max-w-sm text-sm leading-relaxed">
              {webgl === false
                ? "Your browser or device has 3D graphics switched off or does not support them. The photographs of this vehicle are on its listing page."
                : "Something went wrong while fetching the model. Check your connection and try again, or see the photographs on the listing page."}
            </p>
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
              {webgl !== false && <Button onClick={retry}>Try again</Button>}
              <Button href={listing.href} variant="outline">
                View the listing
              </Button>
            </div>
          </div>
        )}
      </div>

      {/*
        Credit: the model's licence asks for it wherever the model is shown.
        The Configurator prints it at the foot of its options panel instead,
        except in full screen, where the panel is out of sight.
      */}
      {(!configuring || fullscreen) && (
        <div className="relative z-30 px-6 py-4 xl:absolute xl:bottom-8 xl:left-10 xl:max-w-[17rem] xl:p-0">
          {/* Full screen on a phone hides the title above: name the car here. */}
          {fullscreen && (
            <p className="text-ivory mb-2 font-serif text-xl leading-tight font-light md:hidden">
              {name}
            </p>
          )}
          <ExplorerSmallPrint
            identity={identity}
            difference={fullscreen ? null : difference}
            credit={credit}
            linked={!fullscreen}
          />
        </div>
      )}
    </section>
  );
}

/* ---------- Parts shared with the Configurator ---------- */

/** The breadcrumb trail, the "not the exact car" label and the car's name. */
export function ExplorerHeading({
  name,
  listing,
  pageLabel,
  differs,
  linked,
}: {
  name: string;
  listing: { name: string; href: string };
  pageLabel: string;
  /** True when the 3D model is not the exact car in the listing. */
  differs: boolean;
  /** False where the page's details are out of reach, as in full screen. */
  linked: boolean;
}) {
  const label =
    "border-gold/40 text-gold border px-2.5 py-1.5 text-[0.65rem] font-semibold tracking-[0.18em] uppercase";
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Breadcrumbs
          className="pointer-events-auto"
          items={[
            { label: listing.name, href: listing.href },
            { label: pageLabel },
          ]}
        />
        {differs &&
          (linked ? (
            <a
              href="#explorer-details"
              className={cn(
                label,
                "hover:border-gold pointer-events-auto transition-colors duration-300",
              )}
            >
              Not the exact car in the listing
            </a>
          ) : (
            <span className={label}>Not the exact car in the listing</span>
          ))}
      </div>
      <h1 className="text-ivory mt-4 font-serif text-4xl leading-[1.05] font-light text-balance md:text-[2.75rem]">
        {name}
      </h1>
    </>
  );
}

/**
 * The small print that goes with the 3D view: which car the model shows,
 * which car is listed, and the credit its licence requires.
 */
export function ExplorerSmallPrint({
  identity,
  difference,
  credit,
  linked,
}: {
  identity: { shown: string; listed: string } | null;
  /** The longer explanation. Hidden on wide screens, where it is below. */
  difference: string | null;
  credit: { title: string; author: string; license: string };
  /** False where the full credit is out of reach, as in full screen. */
  linked: boolean;
}) {
  return (
    <>
      {identity && (
        <dl className="mb-3 grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1 text-xs">
          <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
            Shown in 3D
          </dt>
          <dd className="text-ivory">{identity.shown}</dd>
          <dt className="text-muted text-[0.65rem] tracking-[0.18em] uppercase">
            Listed as
          </dt>
          <dd className="text-silver/80">{identity.listed}</dd>
        </dl>
      )}
      {difference && (
        <p className="text-silver/80 mb-3 text-xs leading-relaxed xl:hidden">
          {difference}
        </p>
      )}
      <p className="text-muted text-[0.68rem] leading-relaxed">
        3D model: “{credit.title}” by {credit.author}, {credit.license}.{" "}
        {linked && (
          <a
            href="#model-credit"
            className="text-silver hover:text-gold underline decoration-white/25 underline-offset-4 transition-colors duration-300"
          >
            Credit and licence
          </a>
        )}
      </p>
    </>
  );
}

/* ---------- Small parts ---------- */

/** One button in a row of choices. The chosen one is gold and underlined. */
export function Choice({
  active,
  gap,
  onClick,
  children,
}: {
  active: boolean;
  /** Draws a thin dividing line before this button. */
  gap?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "relative h-11 shrink-0 px-4 text-[0.65rem] font-semibold tracking-[0.18em] whitespace-nowrap uppercase transition-colors duration-300",
        active ? "text-gold" : "text-silver hover:text-ivory",
        gap && "border-ivory/12 border-l",
      )}
    >
      {children}
      <span
        aria-hidden
        className={cn(
          "bg-gold ease-luxe absolute inset-x-4 bottom-0 h-px transition-transform duration-500",
          active ? "scale-x-100" : "scale-x-0",
        )}
      />
    </button>
  );
}

/** A square icon button for the tools beside the car. */
function Tool({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "border-ivory/12 bg-obsidian/60 text-silver hover:border-gold/60 hover:text-gold flex size-10 items-center justify-center border backdrop-blur-md transition-colors duration-300 md:size-11 [&>svg]:size-4 [&>svg]:stroke-[1.5]",
        className,
      )}
    >
      {children}
    </button>
  );
}
