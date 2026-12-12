"use client";

/*
  The studio's stage: the car in 3D, filling the screen behind everything
  else, and the few controls that belong to the picture itself (the camera
  views, zoom, reset, full screen, the loading bar and the error messages).

  The 3D picture is the same one the 3D Explorer uses (LazyExplorerStage),
  with the same model files and the same loader. One picture is created
  when the page opens and it stays for all four steps: moving between steps
  only moves the camera. The model is never loaded twice.

  This file must not import three.js.

  How the car stays clear of the page:
  Everything laid over the picture (the header, the car's name, the option
  panels) is marked with a `data-cover` attribute. This component measures
  those marked areas and tells the camera how much of the picture each side
  has lost. The camera then frames the car in the space that is left. So
  the car is centred beside the wheel cards, above the colour strip, and
  beside the Summary, without any of them knowing about each other.
*/

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CSSProperties, KeyboardEvent, ReactNode, Ref } from "react";
import type { RefObject } from "react";
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  Camera,
  Info,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  TriangleAlert,
  Video,
} from "lucide-react";
import { LazyExplorerStage } from "@/components/three/LazyExplorerStage";
import { ModelErrorBoundary } from "@/components/three/ModelErrorBoundary";
import { PhotoStatus } from "@/components/three/PhotoStatus";
import { Button } from "@/components/ui/Button";
import { usePhoto } from "@/hooks/usePhoto";
import { useWebglSupport } from "@/hooks/useWebglSupport";
import type { PhotoInfo } from "@/lib/photo/compose";
import { viewForStep, type StudioStepId } from "@/lib/configurator/steps";
import {
  createCurtain,
  EASE,
  IRIS,
  TIMING,
} from "@/lib/configurator/transitions";
import {
  EXTERIOR_VIEWS,
  sameView,
  type ExplorerApi,
  type ExplorerView,
  type ModelAppearance,
} from "@/lib/explorer/views";
import { cn } from "@/lib/utils";
import type { InteriorView } from "@/types";
import type { StepOrigin } from "./StudioHeader";

export type StudioStatus = "loading" | "ready" | "failed" | "unsupported";

/** The part of the stage the rest of the studio may drive. */
export type StudioStageHandle = {
  /** Moves the camera to a view, through the iris if that means the cabin. */
  show: (view: ExplorerView) => void;
};

type StudioStageProps = {
  /** What the 3D model really shows, e.g. "Porsche 911 Carrera 4S". */
  name: string;
  path: string;
  fileBytes: number;
  interiorViews: InteriorView[];
  /** Name of the wheel close-up. It mentions brakes only if the model has them. */
  wheelLabel: string;
  listingHref: string;
  /** Colours and finishes chosen so far. */
  appearance: ModelAppearance;
  /** Every material the car's options can change. */
  materials: string[];
  /** What a photo says under the car: its name, the choices and the credit. */
  photo: PhotoInfo;
  step: StudioStepId;
  /** True on the Summary screen. */
  light: boolean;
  /**
   * Where the light screen spreads from: where the visitor pressed, measured
   * from the studio's top left corner.
   */
  washOrigin: StepOrigin | null;
  /** The chosen paint colour. It tints the pool of light under the car. */
  tint: string;
  /** The whole studio. Measured for what covers the picture, and made full screen. */
  frame: RefObject<HTMLElement | null>;
  /** The car's name and the small print, laid over the top left. */
  title: ReactNode;
  /** Opens the drawer with the details and the full credit. */
  onDetails: () => void;
  onStatus: (status: StudioStatus) => void;
  ref?: Ref<StudioStageHandle>;
  /** The option panels of the open step. */
  children: ReactNode;
};

/** After this long, the loading message admits it is taking a while. */
const SLOW_AFTER_MS = 12000;

type Covered = { top: number; bottom: number; left: number; right: number };
const NOTHING_COVERED: Covered = { top: 0, bottom: 0, left: 0, right: 0 };

const noop = () => () => {};

export function StudioStage({
  name,
  path,
  fileBytes,
  interiorViews,
  wheelLabel,
  listingHref,
  appearance,
  materials,
  photo: photoInfo,
  step,
  light,
  washOrigin,
  tint,
  frame,
  title,
  onDetails,
  onStatus,
  ref,
  children,
}: StudioStageProps) {
  const reducedMotion = useReducedMotion() ?? false;
  const webgl = useWebglSupport();
  // Only the browser knows whether it offers real full screen.
  const canFullscreen = useSyncExternalStore(
    noop,
    () => document.fullscreenEnabled,
    () => false,
  );

  const picture = useRef<HTMLDivElement>(null);
  const api = useRef<ExplorerApi | null>(null);
  const photo = usePhoto(api, reducedMotion);
  /** The view the camera is in, readable from event handlers. */
  const viewNow = useRef<ExplorerView | null>(null);
  const curtain = useRef<ReturnType<typeof createCurtain<ExplorerView>> | null>(
    null,
  );

  /** Counts "Try again" presses. A new number loads the 3D view afresh. */
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed">("loading");
  /** True when the 3D engine itself, not the model, failed to download. */
  const [engineFailed, setEngineFailed] = useState(false);
  const [percent, setPercent] = useState(0);
  const [slowAttempt, setSlowAttempt] = useState(-1);
  const [view, setView] = useState<ExplorerView | null>(null);
  const [interacted, setInteracted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [viewsOpen, setViewsOpen] = useState(false);
  const [covered, setCovered] = useState<Covered>(NOTHING_COVERED);
  /** The picture's own size, to place things in the free part of it. */
  const [size, setSize] = useState({ width: 0, height: 0 });

  const ready = phase === "ready";
  const inside = view?.kind === "interior";
  const slow = phase === "loading" && slowAttempt === attempt;
  const failed = phase === "failed" || webgl === false;

  /* ---------- What the 3D picture tells us ---------- */

  const handleProgress = useCallback(
    (fraction: number) => setPercent(Math.round(fraction * 100)),
    [],
  );
  const handleReady = useCallback((controls: ExplorerApi) => {
    api.current = controls;
    setPhase("ready");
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
  const handleView = useCallback((next: ExplorerView | null) => {
    viewNow.current = next;
    setView(next);
  }, []);
  const handleInteract = useCallback(() => setInteracted(true), []);

  const status: StudioStatus = webgl === false ? "unsupported" : phase;
  useEffect(() => {
    onStatus(status);
  }, [onStatus, status]);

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
    handleView(null);
    setPhase("loading");
    setAttempt((count) => count + 1);
  }

  /* ---------- What covers the picture ---------- */

  useEffect(() => {
    const area = picture.current;
    const root = frame.current;
    if (!area || !root) return;

    const measure = () => {
      const box = area.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const next = { ...NOTHING_COVERED };
      /** Text in a corner: looked at last, once the sides are known. */
      const corners: DOMRect[] = [];
      for (const element of root.querySelectorAll<HTMLElement>(
        "[data-cover]",
      )) {
        const part = element.getBoundingClientRect();
        // Only what really lies over the picture counts.
        const across =
          Math.min(part.right, box.right) - Math.max(part.left, box.left);
        const down =
          Math.min(part.bottom, box.bottom) - Math.max(part.top, box.top);
        if (across <= 0 || down <= 0) continue;

        let side = element.dataset.cover;
        if (side === "wide") {
          corners.push(part);
          continue;
        }
        if (side === "auto") {
          // A panel that sits along the bottom on a small screen and at the
          // side on a large one: its shape says which it is right now.
          side =
            across > box.width * 0.7
              ? part.top <= box.top + 4
                ? "top"
                : "bottom"
              : part.left + part.width / 2 > box.left + box.width / 2
                ? "right"
                : "left";
        }
        if (side === "top")
          next.top = Math.max(next.top, part.bottom - box.top);
        if (side === "bottom") {
          next.bottom = Math.max(next.bottom, box.bottom - part.top);
        }
        if (side === "left") {
          next.left = Math.max(next.left, part.right - box.left);
        }
        if (side === "right") {
          next.right = Math.max(next.right, box.right - part.left);
        }
      }
      /*
        The car's name stands in a corner. On a wide screen the car has
        room beside it and is not moved. Where it takes up more than half
        of the width that is left (a phone, or the narrow space beside the
        Summary), the car is framed below it instead.
      */
      const freeWidth = box.width - next.left - next.right;
      for (const part of corners) {
        const across =
          Math.min(part.right, box.right) - Math.max(part.left, box.left);
        if (across > freeWidth * 0.5) {
          next.top = Math.max(next.top, part.bottom - box.top);
        }
      }
      // Whatever the page does, some of the picture stays for the car.
      const limited: Covered = {
        top: Math.round(Math.min(next.top, box.height * 0.45)),
        bottom: Math.round(Math.min(next.bottom, box.height * 0.45)),
        left: Math.round(Math.min(next.left, box.width * 0.6)),
        right: Math.round(Math.min(next.right, box.width * 0.6)),
      };
      setCovered((now) =>
        now.top === limited.top &&
        now.bottom === limited.bottom &&
        now.left === limited.left &&
        now.right === limited.right
          ? now
          : limited,
      );
      const width = Math.round(box.width);
      const height = Math.round(box.height);
      setSize((now) =>
        now.width === width && now.height === height ? now : { width, height },
      );
    };

    let queued = 0;
    const schedule = () => {
      cancelAnimationFrame(queued);
      queued = requestAnimationFrame(measure);
    };
    const sizes = new ResizeObserver(schedule);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(root);
      sizes.observe(area);
      for (const element of root.querySelectorAll("[data-cover]")) {
        sizes.observe(element);
      }
    };
    // Panels come and go with the steps: watch for them.
    const arrivals = new MutationObserver(() => {
      watch();
      schedule();
    });
    watch();
    arrivals.observe(root, { childList: true, subtree: true });
    measure();
    return () => {
      cancelAnimationFrame(queued);
      sizes.disconnect();
      arrivals.disconnect();
    };
  }, [frame]);

  /* ---------- The iris: in and out of the cabin ---------- */

  const iris = useMotionValue<number>(IRIS.open);
  const irisHole = useTransform(iris, (value) => Math.max(value, 0));
  const irisEdge = useTransform(iris, (value) =>
    Math.max(value + IRIS.edge, 0),
  );
  /** Where the iris opens, across the picture: the middle of the free space. */
  const irisAt = useMotionValue(50);
  // The camera sits close to the car: on the Wheels step, or at a detail view.
  const closeUp = step === "wheels" || view?.kind === "detail";
  const irisMask = useMotionTemplate`radial-gradient(circle at ${irisAt}% 46%, transparent ${irisHole}vmax, #000 ${irisEdge}vmax)`;
  const irisShown = useTransform(iris, (value) =>
    value >= IRIS.open ? "hidden" : "visible",
  );

  useEffect(() => {
    let playing: { stop: () => void } | null = null;
    const made = createCurtain<ExplorerView>(
      (value, seconds, ease) =>
        new Promise<void>((resolve) => {
          playing = animate(iris, value, {
            duration: seconds,
            ease: ease === "in" ? EASE.inOutCubic : EASE.outCubic,
            onComplete: resolve,
          });
        }),
      () => {},
    );
    curtain.current = made;
    return () => {
      // The page is being left: never leave the picture dark behind.
      made.stop();
      playing?.stop();
      iris.set(IRIS.open);
      curtain.current = null;
    };
  }, [iris]);

  /**
   * Moves the camera to a view. Between two outside views it glides. Into
   * or out of the cabin it goes through the iris. `locked` is for a step
   * change: the visitor cannot knock that glide off course.
   */
  const go = useCallback(
    (next: ExplorerView, options?: { locked?: boolean }) => {
      const controls = api.current;
      if (!controls) return;
      const isInside = viewNow.current?.kind === "interior";
      const crossing = (next.kind === "interior") !== isInside;
      const busy = curtain.current?.busy ?? false;

      if (!crossing && !busy) {
        controls.show(next, { locked: options?.locked });
        return;
      }
      if (reducedMotion || !curtain.current) {
        controls.show(next, { instant: true });
        return;
      }
      // Lean in a little while the iris closes.
      if (!busy) controls.zoom("in");
      curtain.current.cross(next, (target) => {
        const stage = api.current;
        if (!stage) return;
        const nowInside = viewNow.current?.kind === "interior";
        stage.show(
          target,
          (target.kind === "interior") !== nowInside
            ? { arrive: true }
            : { instant: true },
        );
      });
    },
    [reducedMotion],
  );

  useImperativeHandle(ref, () => ({ show: (next) => go(next) }), [go]);

  // Each step has its own place for the camera.
  useEffect(() => {
    if (!ready) return;
    const target = viewForStep(step, interiorViews);
    // A move still waiting behind the closing iris belongs to a step the
    // visitor has already left. It is replaced even when the camera has not
    // moved yet, or quick clicks would leave the camera in the wrong place.
    const waiting = curtain.current?.pending ?? false;
    if (!waiting && sameView(viewNow.current, target)) return;
    go(target, { locked: true });
  }, [ready, step, interiorViews, go]);

  function choose(next: ExplorerView) {
    setInteracted(true);
    setViewsOpen(false);
    go(next);
  }

  function reset() {
    setInteracted(true);
    go(viewForStep(step, interiorViews));
  }

  function onKeyDown(event: KeyboardEvent) {
    const controls = api.current;
    if (!controls) return;
    // The arrow keys alone belong to the options. With Shift they turn the car.
    if (event.shiftKey && event.key === "ArrowLeft") controls.rotate(-12);
    else if (event.shiftKey && event.key === "ArrowRight") controls.rotate(12);
    else if (event.key === "+" || event.key === "=") controls.zoom("in");
    else if (event.key === "-" || event.key === "_") controls.zoom("out");
    else if (event.key === "Home") reset();
    else return;
    event.preventDefault();
    event.stopPropagation();
    setInteracted(true);
  }

  /* ---------- Full screen ---------- */

  useEffect(() => {
    const sync = () =>
      setFullscreen(
        document.fullscreenElement !== null &&
          document.fullscreenElement === frame.current,
      );
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [frame]);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frame.current?.requestFullscreen?.().catch(() => {});
  }

  // Close the list of views on Escape, or on a press anywhere else.
  useEffect(() => {
    if (!viewsOpen) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setViewsOpen(false);
    };
    const onPress = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-views-menu]")) {
        return;
      }
      setViewsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPress);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPress);
    };
  }, [viewsOpen]);

  /* ---------- Drawing ---------- */

  const spot = inside
    ? interiorViews.find((item) => item.id === view?.id)
    : undefined;
  // The middle of the free part of the picture, as a share of its width.
  const middle =
    size.width > 0
      ? 50 + ((covered.left - covered.right) / 2 / size.width) * 100
      : 50;
  useEffect(() => {
    irisAt.set(middle);
  }, [irisAt, middle]);
  const places = {
    "--cover-top": `${covered.top}px`,
    "--cover-bottom": `${covered.bottom}px`,
    "--cover-left": `${covered.left}px`,
    "--cover-right": `${covered.right}px`,
  } as CSSProperties;
  // The light screen spreads from where the visitor pressed.
  const washAt = washOrigin
    ? `${Math.round(washOrigin.x)}px ${Math.round(washOrigin.y)}px`
    : "100% 0%";

  const toolClass = cn(
    "flex size-10 items-center justify-center border transition-colors duration-300 [&>svg]:size-4 [&>svg]:stroke-[1.5]",
    light
      ? "bg-paper-raised text-ink-soft hover:text-ink border-black/12 hover:border-black/45"
      : "bg-studio-surface/90 text-studio-dim hover:border-gold/60 hover:text-gold border-white/12",
  );

  return (
    <div
      ref={picture}
      style={places}
      className={cn(
        "bg-studio overflow-hidden",
        // The Summary scrolls on a small screen, with the car as its first
        // block. Everywhere else the car fills the whole studio.
        step === "summary"
          ? "relative h-[46svh] min-h-[19rem] shrink-0 lg:absolute lg:inset-0 lg:h-auto lg:min-h-0"
          : "absolute inset-0",
      )}
    >
      {/* The room: dark, with a pool of light where the car stands. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 62% 44% at ${middle}% 64%, rgba(86, 92, 104, 0.3) 0%, rgba(18, 20, 22, 0) 72%), linear-gradient(to bottom, #08090a 0%, #0d0e11 60%, #08090a 100%)`,
        }}
      />
      {/* A trace of the chosen paint colour in that pool of light. */}
      <div
        aria-hidden
        className={cn(
          "ease-in-out-cubic absolute inset-0 transition-[background-color,opacity] duration-[900ms]",
          inside || light ? "opacity-0" : "opacity-[0.16]",
        )}
        style={{
          backgroundColor: tint,
          maskImage: `radial-gradient(ellipse 58% 40% at ${middle}% 66%, #000 0%, transparent 72%)`,
          WebkitMaskImage: `radial-gradient(ellipse 58% 40% at ${middle}% 66%, #000 0%, transparent 72%)`,
        }}
      />
      {/* The Summary's paper, spreading in a circle over the dark room.
          It lies behind the car, so the car itself never disappears. */}
      <div
        aria-hidden
        className="ease-in-out-cubic absolute inset-0 transition-[clip-path] motion-reduce:transition-none"
        style={{
          transitionDuration: `${TIMING.wash}s`,
          clipPath: `circle(${light ? "150vmax" : "0px"} at ${washAt})`,
          background: `radial-gradient(ellipse 56% 34% at ${middle}% 70%, rgba(0, 0, 0, 0.07) 0%, rgba(0, 0, 0, 0) 70%), #f0eeeb`,
        }}
      />

      {webgl && phase !== "failed" && (
        <div
          role="application"
          aria-label={`Interactive 3D view of the ${name}. Drag to turn it. With the keyboard: hold Shift and press the left or right arrow key to turn it, plus and minus zoom, and Home resets the view. The left and right arrow keys alone step through the options.`}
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
              studio={{ materials }}
              reducedMotion={reducedMotion}
              onProgress={handleProgress}
              onReady={handleReady}
              onError={handleError}
              onViewChange={handleView}
              onInteract={handleInteract}
            />
          </ModelErrorBoundary>
        </div>
      )}

      {/* Photo mode: the flash, and a note when the picture is saved. */}
      <PhotoStatus flash={photo.flash} note={photo.note} className="top-24" />

      {/* Soft shading so the text stays readable over the car. Dark room only. */}
      <div
        aria-hidden
        className={cn(
          "from-studio/80 pointer-events-none absolute inset-x-0 top-0 z-10 h-56 bg-gradient-to-b to-transparent transition-opacity duration-700",
          light && "opacity-0",
        )}
      />
      <div
        aria-hidden
        className={cn(
          "from-studio/85 pointer-events-none absolute inset-x-0 bottom-0 z-10 h-48 bg-gradient-to-t to-transparent transition-opacity duration-700",
          light && "opacity-0",
        )}
      />

      {/* A darker corner behind the car's name: in a close-up, bright
          bodywork can lie under it. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-10 h-[34rem] w-[56rem] max-w-full transition-opacity duration-700",
          light && "opacity-0",
        )}
        style={{
          background:
            "radial-gradient(ellipse 100% 100% at 0% 0%, rgba(8, 9, 10, 0.95) 0%, rgba(8, 9, 10, 0.86) 46%, rgba(8, 9, 10, 0) 82%)",
        }}
      />
      {/* At the wheel the bodywork fills that whole corner, so the shade
          grows to cover every line of the title, the model credit included. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-0 left-0 z-10 hidden h-[40rem] w-[52rem] max-w-full opacity-0 transition-opacity duration-700 lg:block",
          closeUp && !light && "opacity-100",
        )}
        style={{
          background:
            "radial-gradient(ellipse 100% 100% at 0% 0%, rgba(8, 9, 10, 0.9) 0%, rgba(8, 9, 10, 0.82) 62%, rgba(8, 9, 10, 0) 92%)",
        }}
      />

      {/* The iris. Hidden entirely while it is fully open. */}
      <motion.div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 z-20",
          light ? "bg-paper" : "bg-studio",
        )}
        style={{
          visibility: irisShown,
          maskImage: irisMask,
          WebkitMaskImage: irisMask,
        }}
      />

      {/* The car's name and small print. */}
      {title}

      {/*
        The picture's own controls. They are in the page from the start,
        unseen and switched off ("inert"), until the car is on screen.
      */}
      <div
        inert={!ready}
        className={cn(
          // Above the option panels, so their shading never dims the buttons.
          "pointer-events-none absolute inset-0 z-[35] transition-opacity duration-700",
          ready ? "opacity-100" : "opacity-0",
        )}
      >
        <div
          data-views-menu
          className={cn(
            // A column down the right edge on a phone, with the list of
            // views opening beside it; a row on a larger screen.
            "pointer-events-auto absolute right-5 flex flex-row-reverse items-start gap-2 md:flex-col md:items-end",
            // Beside the Summary they stand at the foot of the picture,
            // clear of the car's name, and the list of views opens upward.
            step === "summary"
              ? "top-4 lg:top-auto lg:right-[calc(var(--cover-right)+1.5rem)] lg:bottom-6 lg:flex-col-reverse"
              : "top-[6.6rem] lg:top-[5.6rem] lg:right-10",
          )}
        >
          <div className="flex flex-col gap-1.5 md:flex-row">
            <button
              type="button"
              aria-label="Camera views"
              aria-expanded={viewsOpen}
              aria-controls="studio-views"
              title="Camera views"
              onClick={() => setViewsOpen((open) => !open)}
              className={toolClass}
            >
              <Video />
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => api.current?.zoom("in")}
              className={cn(toolClass, "hidden md:flex")}
            >
              <Plus />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => api.current?.zoom("out")}
              className={cn(toolClass, "hidden md:flex")}
            >
              <Minus />
            </button>
            <button
              type="button"
              aria-label="Reset view"
              title="Reset view"
              onClick={reset}
              className={toolClass}
            >
              <RotateCcw />
            </button>
            <button
              type="button"
              aria-label="Take a photo"
              title="Take a photo"
              onClick={() => void photo.take(photoInfo)}
              className={toolClass}
            >
              <Camera />
            </button>
            {canFullscreen && (
              <button
                type="button"
                aria-label={fullscreen ? "Exit full screen" : "Full screen"}
                title={fullscreen ? "Exit full screen" : "Full screen"}
                onClick={toggleFullscreen}
                className={toolClass}
              >
                {fullscreen ? <Minimize2 /> : <Maximize2 />}
              </button>
            )}
            {/* The details open in a layer of their own, which real full
                screen would hide: the button waits until it is left. */}
            {!fullscreen && (
              <button
                type="button"
                aria-label="Details and credit"
                title="Details and credit"
                onClick={onDetails}
                className={toolClass}
              >
                <Info />
              </button>
            )}
          </div>

          {viewsOpen && (
            <div
              id="studio-views"
              role="group"
              aria-label="Camera views"
              data-lenis-prevent
              className={cn(
                "studio-rise max-h-[min(22rem,52svh)] w-52 overflow-y-auto border p-1.5",
                light
                  ? "bg-paper-raised border-black/12"
                  : "bg-studio-surface border-white/12",
              )}
            >
              <ViewGroup label="Outside" light={light}>
                {EXTERIOR_VIEWS.map((item) => (
                  <ViewButton
                    key={item.id}
                    light={light}
                    active={sameView(view, { kind: "exterior", id: item.id })}
                    onClick={() => choose({ kind: "exterior", id: item.id })}
                  >
                    {item.label}
                  </ViewButton>
                ))}
                <ViewButton
                  light={light}
                  active={view?.kind === "detail"}
                  onClick={() => choose({ kind: "detail", id: "wheel" })}
                >
                  {wheelLabel}
                </ViewButton>
              </ViewGroup>
              {interiorViews.length > 0 && (
                <ViewGroup label="Inside" light={light}>
                  {interiorViews.map((item) => (
                    <ViewButton
                      key={item.id}
                      light={light}
                      active={sameView(view, { kind: "interior", id: item.id })}
                      onClick={() => choose({ kind: "interior", id: item.id })}
                    >
                      {item.label}
                    </ViewButton>
                  ))}
                </ViewGroup>
              )}
            </div>
          )}
        </div>

        {/* A hint for first-time visitors, and what a cabin view shows. */}
        <p
          aria-live="polite"
          className={cn(
            "absolute right-[calc(var(--cover-right)+1.25rem)] bottom-[calc(var(--cover-bottom)+0.9rem)] left-[calc(var(--cover-left)+1.25rem)] text-center text-[0.65rem] tracking-[0.2em] uppercase transition-opacity duration-700",
            // Beside the Summary the picture's buttons stand here instead.
            light ? "text-ink-soft lg:hidden" : "text-studio-dim",
            spot || !interacted ? "opacity-100" : "opacity-0",
          )}
        >
          {spot ? (
            <span className="bg-studio/70 text-ivory inline-block px-3 py-1.5 text-xs tracking-normal normal-case">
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
      </div>

      {/* The option panels of the open step. */}
      {children}

      {/* Loading. */}
      {webgl !== false && phase === "loading" && (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-0 top-[var(--cover-top)] bottom-[var(--cover-bottom)] z-40 flex flex-col items-center justify-center px-6 text-center"
        >
          <p className="text-studio-dim text-[0.65rem] tracking-[0.24em] uppercase">
            {percent >= 100 ? "Preparing the 3D view" : "Loading the 3D model"}
          </p>
          <div
            aria-hidden
            className="mt-5 h-px w-44 overflow-hidden bg-white/12"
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
            <span className="text-studio-dim ml-1 font-sans text-xs">%</span>
          </p>
          {slow && (
            <p className="text-studio-dim mt-5 max-w-xs text-xs leading-relaxed">
              This is taking longer than usual. On a slow connection the model
              can need a little while.
            </p>
          )}
        </div>
      )}

      {/* The 3D view could not be shown. The options still work. */}
      {failed && (
        <div
          role="alert"
          className={cn(
            "absolute inset-x-0 top-[var(--cover-top)] bottom-[var(--cover-bottom)] z-40 flex flex-col items-center justify-center px-6 text-center",
            light ? "text-ink" : "text-ivory",
          )}
        >
          <TriangleAlert className="text-gold size-6" strokeWidth={1.3} />
          <h2 className="mt-5 font-serif text-3xl font-light">
            {webgl === false
              ? "This browser cannot show 3D"
              : "The 3D view could not be loaded"}
          </h2>
          <p
            className={cn(
              "mt-4 max-w-sm text-sm leading-relaxed",
              light ? "text-ink-soft" : "text-studio-dim",
            )}
          >
            {webgl === false
              ? "Your browser or device has 3D graphics switched off or does not support them. The photographs of this vehicle are on its listing page."
              : "Something went wrong while fetching the model. Check your connection and try again, or see the photographs on the listing page."}
          </p>
          <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
            {webgl !== false && <Button onClick={retry}>Try again</Button>}
            <Button href={listingHref} variant="outline">
              View the listing
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- The list of camera views ---------- */

function ViewGroup({
  label,
  light,
  children,
}: {
  label: string;
  light: boolean;
  children: ReactNode;
}) {
  return (
    <div className="py-1">
      <p
        className={cn(
          "px-3 pt-1.5 pb-1 text-[0.65rem] font-semibold tracking-[0.22em] uppercase",
          light ? "text-ink-soft" : "text-studio-dim/70",
        )}
      >
        {label}
      </p>
      {children}
    </div>
  );
}

function ViewButton({
  active,
  light,
  onClick,
  children,
}: {
  active: boolean;
  light: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex h-9 w-full items-center px-3 text-left text-[0.65rem] font-semibold tracking-[0.16em] uppercase transition-colors duration-300",
        active
          ? light
            ? "text-gold-deep"
            : "text-gold"
          : light
            ? "text-ink-soft hover:text-ink"
            : "text-studio-dim hover:text-ivory",
      )}
    >
      {children}
    </button>
  );
}
