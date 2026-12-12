"use client";

/*
  The Virtual Showroom page: /showroom

  A visitor first sees an ordinary front page (ShowroomFront). Pressing
  "Enter the showroom" lays the 3D showroom over the whole screen: the cars
  load, the camera walks in through the doorway, and the visitor is free to
  walk around.

  This file is the page around the 3D picture. It owns:
  - the stages of a visit: front page, loading, arriving, open, failed;
  - every way of giving input: keyboard, mouse drag, mouse look, touch;
  - what floats on the picture: the top bar, the panels, the prompts;
  - the hand-over to a car's own pages (3D Explorer, Configurator, listing).

  It must not import three.js. The 3D picture is LazyShowroomStage, which
  downloads three.js and the models only once a visitor enters, and only if
  the browser can show 3D at all.
*/

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent } from "react";
import { useReducedMotion } from "motion/react";
import {
  CarFront,
  CircleHelp,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  TriangleAlert,
  X,
} from "lucide-react";
import { ModelErrorBoundary } from "@/components/three/ModelErrorBoundary";
import {
  LazyShowroomStage,
  preloadShowroomStage,
} from "@/components/three/showroom/LazyShowroomStage";
import { useHydrated } from "@/hooks/useHydrated";
import { useScrollLock } from "@/hooks/useScrollLock";
import { useWebglSupport } from "@/hooks/useWebglSupport";
import type { ShowroomCar } from "@/lib/showroom/cars";
import {
  createLayout,
  VIEWING_DISTANCE,
  viewingPose,
  type Pose,
} from "@/lib/showroom/layout";
import type { ShowroomApi } from "@/lib/showroom/stage";
import { createWalker } from "@/lib/showroom/walk";
import { cn } from "@/lib/utils";
import {
  useShowroom,
  type QualityChoice,
  type QualityLevel,
} from "@/stores/showroom";
import { ShowroomFront } from "./ShowroomFront";
import {
  BarButton,
  CollectionPanel,
  CreditsPanel,
  GuidePanel,
  SettingsPanel,
  VehiclePanel,
} from "./ShowroomPanels";
import { TouchStick } from "./TouchStick";

/**
 * - "front":    the front page. Nothing 3D is loaded.
 * - "loading":  the showroom covers the screen while the cars load.
 * - "arriving": the opening camera move through the doorway.
 * - "open":     the visitor walks around.
 * - "parked":   the visitor opened one of a car's pages. The 3D picture is
 *               put away to free the graphics memory, and is brought back
 *               at the same spot when they return.
 * - "failed":   the 3D picture could not be shown.
 */
type Stage = "front" | "loading" | "arriving" | "open" | "parked" | "failed";
type PanelId = "guide" | "collection" | "settings" | "credits";

/** How long the opening walk through the doorway takes, in seconds. */
const ARRIVAL_SECONDS = 5.6;
/** How long the room's lights take to come on. */
const LIGHTS_ON_SECONDS = 4;
/** A car further away than this is reached by a short fade, not a long flight. */
const LONG_WAY = 8;
/** The visitor keeps their side of a car when they are within this distance. */
const NEAR_ENOUGH = 9.5;
/** How long the screen takes to go dark, in milliseconds. */
const DIP_MS = 300;
const LEAVE_MS = 560;
/** Walking this far past the viewing spot closes the car's details. */
const WALK_AWAY = VIEWING_DISTANCE + 5.5;
/** After this long, the loading message admits it is taking a while. */
const SLOW_AFTER_MS = 15000;
/** A finger turns the view a little faster than a mouse, for its shorter reach. */
const TOUCH_LOOK = 1.3;

const MOVE_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
]);

const nothing = () => () => {};

function subscribeTo(target: "document" | "media", name: string) {
  return (onChange: () => void) => {
    if (target === "media") {
      const query = window.matchMedia(name);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    }
    document.addEventListener(name, onChange);
    return () => document.removeEventListener(name, onChange);
  };
}
const onFullscreenChange = subscribeTo("document", "fullscreenchange");
const onPointerLockChange = subscribeTo("document", "pointerlockchange");
const onCoarseChange = subscribeTo("media", "(pointer: coarse)");

/** A first guess at what this device can draw smoothly. */
function guessLevel(): QualityLevel {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency ?? 8;
  if (coarse && small) return "low";
  if (coarse || (memory !== undefined && memory <= 4) || cores <= 4) {
    return "balanced";
  }
  return "high";
}

/** Width of a car's details panel on a wide screen, with its margin. */
const PANEL_PIXELS = 390;

/**
 * Turns a viewing pose a little so the car sits clear of its details: to
 * the left of the panel on a wide screen, above the sheet on a phone.
 */
function clearOfPanel(pose: Pose): Pose {
  // 0.554 is the tangent of half the camera's upright field of view.
  if (window.matchMedia("(min-width: 768px)").matches) {
    const turn = Math.atan((PANEL_PIXELS * 0.554) / window.innerHeight);
    return { ...pose, yaw: pose.yaw - turn * 0.5 };
  }
  return { ...pose, pitch: pose.pitch - 0.4 };
}

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  );
}

export function VirtualShowroom({ cars }: { cars: ShowroomCar[] }) {
  const router = useRouter();
  const reducedMotion = useReducedMotion() ?? false;
  const webgl = useWebglSupport();

  const layout = useMemo(() => createLayout(cars.length), [cars.length]);
  const walker = useMemo(() => createWalker(layout), [layout]);

  const megabytes = useMemo(
    () => (cars.reduce((sum, car) => sum + car.fileBytes, 0) / 1e6).toFixed(1),
    [cars],
  );

  /* ---------- The visitor's saved preferences ---------- */

  useEffect(() => {
    void useShowroom.persist.rehydrate();
  }, []);
  const preferencesReady = useHydrated(useShowroom);
  const quality = useShowroom((state) => state.quality);
  const sensitivity = useShowroom((state) => state.sensitivity);
  const guideSeen = useShowroom((state) => state.guideSeen);
  const setQuality = useShowroom((state) => state.setQuality);
  const setSensitivity = useShowroom((state) => state.setSensitivity);
  const markGuideSeen = useShowroom((state) => state.markGuideSeen);

  /** What "automatic" quality currently means on this device. */
  const [autoLevel, setAutoLevel] = useState<QualityLevel>("high");
  const autoNow = useRef<QualityLevel>("high");
  const level: QualityLevel = quality === "auto" ? autoLevel : quality;

  useEffect(() => {
    walker.setSensitivity(sensitivity);
  }, [walker, sensitivity]);
  useEffect(() => {
    walker.setReducedMotion(reducedMotion);
  }, [walker, reducedMotion]);

  /* ---------- State ---------- */

  const [stage, setStage] = useState<Stage>("front");
  /** Counts entries. A new number loads the 3D picture afresh. */
  const [attempt, setAttempt] = useState(0);
  const [percent, setPercent] = useState(0);
  const [slowAttempt, setSlowAttempt] = useState(-1);
  /** Why the loading screen is up, for its message. */
  const [loadingFor, setLoadingFor] = useState<"enter" | "return" | "quality">(
    "enter",
  );
  /** Cars whose 3D model could not be loaded, by their place in `cars`. */
  const [failedCars, setFailedCars] = useState<ReadonlySet<number>>(new Set());
  const [failNoticeFor, setFailNoticeFor] = useState(-1);
  /** Why the whole showroom failed. */
  const [failure, setFailure] = useState<"engine" | "graphics" | "cars">(
    "graphics",
  );
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sawTouch, setSawTouch] = useState(false);
  const [dragging, setDragging] = useState(false);

  const fullscreen = useSyncExternalStore(
    onFullscreenChange,
    () => document.fullscreenElement !== null,
    () => false,
  );
  const canFullscreen = useSyncExternalStore(
    nothing,
    () => document.fullscreenEnabled,
    () => false,
  );
  const mouseLook = useSyncExternalStore(
    onPointerLockChange,
    () => document.pointerLockElement !== null,
    () => false,
  );
  const coarse = useSyncExternalStore(
    onCoarseChange,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
  const touch = coarse || sawTouch;

  const frame = useRef<HTMLElement>(null);
  const region = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const api = useRef<ShowroomApi | null>(null);
  /** Where to put the visitor back after they return from a car's page. */
  const resume = useRef<Pose | null>(null);
  const leaving = useRef(false);
  const progress = useRef<number[]>([]);
  const failedNow = useRef(new Set<number>());
  const pressed = useRef(new Set<string>());
  const look = useRef<{ id: number; x: number; y: number } | null>(null);

  const entered = stage !== "front";
  const live = stage === "loading" || stage === "arriving" || stage === "open";
  const open = stage === "open";
  const firstGuide = open && preferencesReady && !guideSeen;
  const guideOpen = open && (panel === "guide" || firstGuide);
  const highlighted = mouseLook ? focused : (hovered ?? focused);
  const slow = stage === "loading" && slowAttempt === attempt;

  /* ---------- Covering the page ---------- */

  useScrollLock(entered);
  useEffect(() => {
    if (!entered) return;
    // Lifts the showroom above the site's navigation bar (see globals.css).
    const root = document.documentElement;
    root.dataset.showroomEntered = "true";
    return () => {
      delete root.dataset.showroomEntered;
    };
  }, [entered]);

  // Hand the keyboard to whichever part of the showroom is in charge.
  useEffect(() => {
    if (stage === "loading" || stage === "failed") {
      frame.current?.focus({ preventScroll: true });
    } else if (stage === "open") {
      region.current?.focus({ preventScroll: true });
    }
  }, [stage]);

  function wake() {
    api.current?.wake();
  }

  function setVeil(dark: boolean) {
    if (veil.current) veil.current.dataset.on = dark ? "true" : "false";
  }

  /* ---------- What the 3D stage tells us ---------- */

  const handleProgress = useCallback(
    (index: number, fraction: number) => {
      progress.current[index] = fraction;
      const total = cars.reduce((sum, car) => sum + car.fileBytes, 0);
      const loaded = cars.reduce(
        (sum, car, at) => sum + car.fileBytes * (progress.current[at] ?? 0),
        0,
      );
      setPercent(Math.round((loaded / Math.max(1, total)) * 100));
    },
    [cars],
  );

  const handleCarSettled = useCallback((index: number, ok: boolean) => {
    if (ok) return;
    failedNow.current.add(index);
    setFailedCars(new Set(failedNow.current));
  }, []);

  const handleReady = useCallback(
    (controls: ShowroomApi) => {
      if (failedNow.current.size >= cars.length) {
        setFailure("cars");
        setStage("failed");
        return;
      }
      api.current = controls;
      // A timestamp in the browser's performance record: how long after
      // entering the showroom was ready. Read in the developer tools.
      performance.mark("showroom-ready");
      const back = resume.current;
      resume.current = null;
      if (veil.current) veil.current.dataset.on = "false";
      if (back) {
        // Returning from a car's page: straight back to where they stood.
        walker.teleport(back);
        controls.setLights(1, 0);
        setStage("open");
      } else {
        setStage("arriving");
        controls.setLights(1, LIGHTS_ON_SECONDS);
        walker.glideTo(layout.spawn, {
          seconds: ARRIVAL_SECONDS,
          locked: true,
          onDone: () => setStage((now) => (now === "arriving" ? "open" : now)),
        });
      }
      controls.wake();
    },
    [cars.length, layout, walker],
  );

  const handleGraphicsError = useCallback(() => {
    api.current = null;
    setFailure("graphics");
    setStage("failed");
  }, []);
  const handleEngineError = useCallback(() => {
    api.current = null;
    setFailure("engine");
    setStage("failed");
  }, []);

  const handleFocus = useCallback(
    (index: number | null) => setFocused(index),
    [],
  );

  // Handlers that are registered once (key presses, callbacks from the 3D
  // stage) read what is current through this, instead of being registered
  // again on every change. It is brought up to date after every render.
  const latest = useRef({
    highlighted,
    selected,
    panel,
    guideOpen,
    mouseLook,
    select,
    deselect,
    closeGuide,
    skipArrival,
    toggleFullscreen,
    toggleMouseLook,
    togglePanel,
    reload,
    restartPicture,
  });
  const handleSlow = useCallback(() => {
    // Only "automatic" may change the quality by itself.
    if (useShowroom.getState().quality !== "auto") return;
    if (autoNow.current === "low") return;
    autoNow.current = autoNow.current === "high" ? "balanced" : "low";
    setAutoLevel(autoNow.current);
    setNotice("Picture quality was lowered to keep movement smooth.");
    latest.current.restartPicture();
  }, []);

  /** Starts "automatic" again from a first guess for this device. */
  function guessAuto() {
    autoNow.current = guessLevel();
    setAutoLevel(autoNow.current);
  }

  /**
   * Loads the 3D picture afresh. Once it is ready the visitor is put back
   * where `resume` says (see handleReady).
   */
  function reload(reason: "return" | "quality") {
    api.current = null;
    walker.releaseInput();
    progress.current = cars.map(() => 0);
    failedNow.current = new Set();
    setFailedCars(new Set());
    setPercent(0);
    setLoadingFor(reason);
    setAttempt((count) => count + 1);
    setStage("loading");
  }

  /**
   * A new quality level takes a new 3D picture. The old one is put away
   * whole, which hands back all the graphics memory it held, and the
   * visitor is put back on the spot they stood on.
   */
  function restartPicture() {
    if (stage !== "open" && stage !== "arriving") return;
    resume.current = stage === "arriving" ? layout.spawn : { ...walker.pose };
    reload("quality");
  }

  function chooseQuality(next: QualityChoice) {
    const before = level;
    if (next === "auto") guessAuto();
    setQuality(next);
    const after = next === "auto" ? autoNow.current : next;
    if (after !== before) restartPicture();
  }

  /* ---------- Entering and leaving ---------- */

  function enter() {
    if (webgl !== true || cars.length === 0) return;
    progress.current = cars.map(() => 0);
    failedNow.current = new Set();
    pressed.current.clear();
    resume.current = null;
    leaving.current = false;
    walker.releaseInput();
    walker.teleport(layout.arrival);
    setFailedCars(new Set());
    setPercent(0);
    setSelected(null);
    setHovered(null);
    setFocused(null);
    setPanel(null);
    setNotice(null);
    guessAuto();
    setLoadingFor("enter");
    setAttempt((count) => count + 1);
    setStage("loading");
  }

  function releaseScreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  function exit() {
    releaseScreen();
    // Back to the top of the front page, where the way in is. The browser
    // can leave the page behind the showroom a little way down it after a
    // trip to one of a car's pages.
    window.scrollTo({ top: 0, behavior: "instant" });
    api.current = null;
    resume.current = null;
    walker.releaseInput();
    setPanel(null);
    setSelected(null);
    setStage("front");
  }

  function retry() {
    // The 3D engine is kept by the browser once it failed: only a fresh
    // page can ask for it again. The cars, on the other hand, can be
    // requested again.
    if (failure === "engine") {
      window.location.reload();
      return;
    }
    enter();
  }

  function skipArrival() {
    if (!walker.lockedGlide) return;
    api.current?.setLights(1, 0.5);
    walker.skipGlide();
    wake();
  }

  /* ---------- Choosing a car ---------- */

  function select(index: number) {
    if (!open || !cars[index]) return;
    // Hand the mouse back, so the car's details can be clicked.
    if (document.pointerLockElement) document.exitPointerLock();
    setSelected(index);
    setPanel(null);
    const near = walker.distanceTo(index) < NEAR_ENOUGH;
    const to = clearOfPanel(
      viewingPose(layout, index, near ? walker.pose : undefined),
    );
    const far = Math.hypot(to.x - walker.pose.x, to.z - walker.pose.z);
    if (far > LONG_WAY && !reducedMotion) {
      // Too far to fly smoothly past the other cars: fade, move, fade back.
      setVeil(true);
      window.setTimeout(() => {
        walker.teleport(to);
        wake();
        setVeil(false);
      }, DIP_MS);
    } else {
      walker.glideTo(to, { seconds: Math.min(2.2, Math.max(0.9, far / 3.2)) });
      wake();
    }
  }

  function deselect() {
    setSelected(null);
    region.current?.focus({ preventScroll: true });
  }

  // Walking well away from a car closes its details.
  useEffect(() => {
    if (!open || selected === null) return;
    const timer = window.setInterval(() => {
      if (!walker.gliding && walker.distanceTo(selected) > WALK_AWAY) {
        setSelected(null);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [open, selected, walker]);

  /** Leaves for one of a car's own pages, and remembers the spot. */
  function leave(href: string) {
    if (leaving.current) return;
    leaving.current = true;
    const here = { ...walker.pose };
    setVeil(true);
    // A small step towards the car as the picture darkens.
    walker.glideTo(
      {
        ...here,
        x: here.x - Math.sin(here.yaw) * 0.9,
        z: here.z - Math.cos(here.yaw) * 0.9,
      },
      { seconds: 0.75, locked: true },
    );
    wake();
    window.setTimeout(
      () => {
        releaseScreen();
        resume.current = here;
        api.current = null;
        walker.releaseInput();
        setPanel(null);
        setStage("parked");
        router.push(href);
      },
      reducedMotion ? 0 : LEAVE_MS,
    );
  }

  /*
    Coming back. Next.js keeps this page alive, hidden, while the visitor
    is on a car's page, and switches its effects off. When the page is shown
    again this effect runs again: the showroom is still "parked", so it is
    loaded afresh and the visitor is put back where they stood.
  */
  useEffect(() => {
    if (stage !== "parked") return;
    if (leaving.current) {
      // Still on the way out. This cleanup runs when the page is hidden.
      return () => {
        leaving.current = false;
      };
    }
    const timer = window.setTimeout(() => latest.current.reload("return"), 0);
    return () => window.clearTimeout(timer);
  }, [stage]);

  /* ---------- Panels ---------- */

  function togglePanel(id: PanelId) {
    if (document.pointerLockElement) document.exitPointerLock();
    setPanel((now) => (now === id ? null : id));
  }

  function closeGuide() {
    if (!guideSeen) markGuideSeen();
    setPanel(null);
    region.current?.focus({ preventScroll: true });
  }

  /* ---------- Loading ---------- */

  useEffect(() => {
    if (stage !== "loading") return;
    const timer = window.setTimeout(
      () => setSlowAttempt(attempt),
      SLOW_AFTER_MS,
    );
    return () => window.clearTimeout(timer);
  }, [stage, attempt]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 7000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  /* ---------- Full screen and mouse look ---------- */

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    const refused = () => setNotice("This browser did not allow full screen.");
    const request = frame.current?.requestFullscreen?.();
    if (!request) {
      refused();
      return;
    }
    let answered = false;
    request.then(
      () => {
        answered = true;
      },
      () => {
        answered = true;
        refused();
      },
    );
    // A browser built into another app may never answer the request at all.
    window.setTimeout(() => {
      if (!answered) refused();
    }, 1500);
  }

  function toggleMouseLook() {
    if (document.pointerLockElement) {
      document.exitPointerLock();
      return;
    }
    const target = region.current;
    if (!target?.requestPointerLock) {
      setNotice("This browser cannot hold the mouse. Drag to look around.");
      return;
    }
    setPanel(null);
    const refused = () =>
      setNotice("The browser did not allow mouse look. Drag to look around.");
    try {
      // Newer browsers answer with a promise, older ones with nothing.
      const answer = target.requestPointerLock() as unknown;
      if (answer instanceof Promise) answer.catch(refused);
    } catch {
      refused();
    }
  }

  /* ---------- Input ---------- */

  useEffect(() => {
    latest.current = {
      highlighted,
      selected,
      panel,
      guideOpen,
      mouseLook,
      select,
      deselect,
      closeGuide,
      skipArrival,
      toggleFullscreen,
      toggleMouseLook,
      togglePanel,
      reload,
      restartPicture,
    };
  });

  useEffect(() => {
    if (stage !== "open" && stage !== "arriving") return;
    const keys = pressed.current;

    const applyKeys = () => {
      const has = (code: string) => keys.has(code);
      walker.setKeys({
        forward:
          (has("KeyW") || has("ArrowUp") ? 1 : 0) -
          (has("KeyS") || has("ArrowDown") ? 1 : 0),
        strafe: (has("KeyD") ? 1 : 0) - (has("KeyA") ? 1 : 0),
        turn: (has("ArrowRight") ? 1 : 0) - (has("ArrowLeft") ? 1 : 0),
        run: has("ShiftLeft") || has("ShiftRight"),
      });
      api.current?.wake();
    };

    const release = () => {
      keys.clear();
      look.current = null;
      setDragging(false);
      walker.releaseInput();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const now = latest.current;
      if (stage === "arriving") {
        if (event.key !== "Tab" && event.key !== "Shift") now.skipArrival();
        return;
      }
      if (isTyping(event.target)) return;

      if (MOVE_KEYS.has(event.code)) {
        // The guide covers the picture: read first, walk after.
        if (now.guideOpen) return;
        keys.add(event.code);
        applyKeys();
        if (!event.code.startsWith("Shift")) event.preventDefault();
        return;
      }

      const onControl =
        event.target instanceof HTMLElement &&
        (event.target.tagName === "BUTTON" || event.target.tagName === "A");

      switch (event.code) {
        case "KeyE":
        case "Enter":
        case "NumpadEnter":
          // Enter on a button presses that button, as always.
          if (event.code !== "KeyE" && onControl) return;
          if (now.guideOpen) {
            now.closeGuide();
          } else if (now.highlighted !== null) {
            now.select(now.highlighted);
          } else {
            return;
          }
          event.preventDefault();
          return;
        case "Escape":
          if (now.guideOpen) now.closeGuide();
          else if (now.panel) now.togglePanel(now.panel);
          else if (now.selected !== null) now.deselect();
          return;
        case "KeyF":
          now.toggleFullscreen();
          return;
        case "KeyM":
          now.toggleMouseLook();
          return;
        case "KeyH":
          now.togglePanel("guide");
          return;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (!keys.delete(event.code)) return;
      applyKeys();
    };

    // Dragging to look. The press starts on the picture (see beginLook);
    // the movement is followed on the whole window, so a drag that leaves
    // the picture is not lost.
    const onPointerMove = (event: globalThis.PointerEvent) => {
      const held = look.current;
      if (!held || held.id !== event.pointerId) return;
      const reach = event.pointerType === "touch" ? TOUCH_LOOK : 1;
      // Dragging pulls the room along with the hand, so the view turns the
      // other way.
      walker.look(
        -(event.clientX - held.x) * reach,
        -(event.clientY - held.y) * reach,
      );
      held.x = event.clientX;
      held.y = event.clientY;
      api.current?.wake();
    };
    const onPointerEnd = (event: globalThis.PointerEvent) => {
      if (look.current?.id !== event.pointerId) return;
      look.current = null;
      setDragging(false);
    };

    // Mouse look: the view follows the mouse itself.
    const onMouseMove = (event: MouseEvent) => {
      if (!document.pointerLockElement) return;
      walker.look(event.movementX, event.movementY);
      api.current?.wake();
    };
    const onLockedClick = () => {
      const now = latest.current;
      if (!document.pointerLockElement || now.highlighted === null) return;
      now.select(now.highlighted);
    };
    const onLockError = () =>
      setNotice("The browser did not allow mouse look. Drag to look around.");
    const onHidden = () => {
      if (document.hidden) release();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", onHidden);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("click", onLockedClick);
    document.addEventListener("pointerlockerror", onLockError);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", onHidden);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("click", onLockedClick);
      document.removeEventListener("pointerlockerror", onLockError);
      keys.clear();
      look.current = null;
      walker.releaseInput();
    };
  }, [stage, walker]);

  function beginLook(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") setSawTouch(true);
    if (stage === "arriving") {
      skipArrival();
      return;
    }
    if (!open || look.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    look.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    setDragging(true);
  }

  function moveStick(x: number, y: number) {
    walker.setStick(x, y);
    wake();
  }

  /** Keeps the Tab key inside the showroom while it covers the page. */
  function keepFocus(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab") return;
    const container = frame.current;
    if (!container) return;
    const stops = [
      ...container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input, [tabindex="0"]',
      ),
    ].filter((element) => element.offsetParent !== null);
    if (stops.length === 0) {
      event.preventDefault();
      return;
    }
    const first = stops[0];
    const last = stops[stops.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === container)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ---------- What is shown ---------- */

  const chosen = selected !== null ? cars[selected] : null;
  const prompt =
    open && !guideOpen && highlighted !== null && highlighted !== selected
      ? cars[highlighted]
      : null;
  const missing = cars.filter((_, index) => failedCars.has(index));
  const showFailNotice =
    open && missing.length > 0 && failNoticeFor !== attempt;

  const creditLine = useMemo(() => {
    const byLicence = new Map<string, string[]>();
    for (const car of cars) {
      const names = byLicence.get(car.credit.license) ?? [];
      if (!names.includes(car.credit.author)) names.push(car.credit.author);
      byLicence.set(car.credit.license, names);
    }
    return [...byLicence]
      .map(([licence, names]) => `${names.join(", ")} (${licence})`)
      .join(" · ");
  }, [cars]);

  const panelPlace =
    "absolute top-[4.25rem] right-3 max-h-[calc(100%-5.5rem)] w-[min(23rem,calc(100%-1.5rem))] md:top-[5.25rem] md:right-5 md:max-h-[calc(100%-6.75rem)]";

  return (
    <>
      <div inert={entered}>
        <ShowroomFront
          cars={cars}
          megabytes={megabytes}
          webgl={webgl}
          touch={touch}
          onEnter={enter}
          onIntent={preloadShowroomStage}
        />
      </div>

      {entered && (
        <section
          ref={frame}
          role="dialog"
          aria-modal="true"
          aria-label="AUTOVÉRA virtual showroom"
          tabIndex={-1}
          onKeyDown={keepFocus}
          className="bg-studio fixed inset-0 z-[60] h-dvh overflow-hidden outline-none select-none"
        >
          {/* The 3D picture. */}
          {live && (
            <div
              ref={region}
              role="application"
              aria-label="The showroom in 3D. Walk with the W, A, S and D keys or the up and down arrows, and turn with the left and right arrows. Drag to look around. Press E to see the details of the car in front of you. The collection button lists every car."
              tabIndex={0}
              onPointerDown={beginLook}
              className={cn(
                "absolute inset-0 touch-none transition-opacity duration-[1600ms] ease-out outline-none focus-visible:outline-none",
                stage === "loading" ? "opacity-0" : "opacity-100",
                !open
                  ? "cursor-default"
                  : dragging
                    ? "cursor-grabbing"
                    : hovered !== null
                      ? "cursor-pointer"
                      : "cursor-grab",
              )}
            >
              <ModelErrorBoundary
                key={attempt}
                onError={handleEngineError}
                fallback={null}
              >
                <LazyShowroomStage
                  key={attempt}
                  cars={cars}
                  layout={layout}
                  walker={walker}
                  quality={level}
                  reducedMotion={reducedMotion}
                  selected={selected}
                  highlighted={highlighted}
                  onProgress={handleProgress}
                  onCarSettled={handleCarSettled}
                  onReady={handleReady}
                  onError={handleGraphicsError}
                  onPick={(index) => {
                    if (!document.pointerLockElement) select(index);
                  }}
                  onHover={(index) => {
                    if (!document.pointerLockElement) setHovered(index);
                  }}
                  onFocus={handleFocus}
                  onSlow={handleSlow}
                />
              </ModelErrorBoundary>
            </div>
          )}

          {/* Darker corners, like a camera lens, and shade behind the bars. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_52%,rgba(0,0,0,0.5)_100%)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/55 to-transparent"
          />

          {/* The opening title, while the camera walks in. */}
          {stage === "arriving" && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="showroom-title absolute inset-x-0 bottom-[17%] px-6">
                <p className="tracking-luxe text-gold text-[0.65rem] font-semibold uppercase">
                  Welcome
                </p>
                <p className="text-ivory mt-3 font-serif text-3xl font-light md:text-4xl">
                  The Virtual Showroom
                </p>
              </div>
              <p className="showroom-skip text-silver/80 absolute bottom-8 text-[0.65rem] tracking-[0.22em] uppercase">
                <span className="[@media(pointer:coarse)]:hidden">
                  Click or press a key to skip
                </span>
                <span className="hidden [@media(pointer:coarse)]:inline">
                  Tap to skip
                </span>
              </p>
            </div>
          )}

          {/* Everything that floats on the picture while walking. */}
          {open && (
            <div className="showroom-hud pointer-events-none absolute inset-0">
              <header className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 md:p-5">
                <div className="min-w-0 pt-2.5 sm:pt-1.5 md:pt-2">
                  <p className="text-ivory font-serif text-[0.95rem] font-medium tracking-[0.2em] max-[349px]:hidden sm:text-xl sm:tracking-[0.3em] md:text-2xl">
                    AUTOV<span className="text-gold">É</span>RA
                  </p>
                  <p className="text-silver/80 mt-1 hidden text-[0.65rem] tracking-[0.3em] uppercase sm:block">
                    Virtual Showroom
                  </p>
                </div>
                <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5 md:gap-2">
                  <BarButton
                    label="The collection: go to a car"
                    active={panel === "collection"}
                    onClick={() => togglePanel("collection")}
                  >
                    <CarFront />
                    <span className="hidden text-[0.65rem] font-semibold tracking-[0.2em] uppercase lg:inline">
                      Collection
                    </span>
                  </BarButton>
                  <BarButton
                    label="How to move"
                    active={guideOpen}
                    onClick={() => togglePanel("guide")}
                  >
                    <CircleHelp />
                  </BarButton>
                  <BarButton
                    label="Settings"
                    active={panel === "settings"}
                    onClick={() => togglePanel("settings")}
                  >
                    <SlidersHorizontal />
                  </BarButton>
                  {canFullscreen && (
                    <BarButton
                      label={fullscreen ? "Exit full screen" : "Full screen"}
                      onClick={toggleFullscreen}
                    >
                      {fullscreen ? <Minimize2 /> : <Maximize2 />}
                    </BarButton>
                  )}
                  <BarButton label="Exit the showroom" onClick={exit}>
                    <X />
                    <span className="hidden text-[0.65rem] font-semibold tracking-[0.2em] uppercase sm:inline">
                      Exit
                    </span>
                  </BarButton>
                </div>
              </header>

              {/* A dot in the middle of the view while the mouse is held. */}
              {mouseLook && (
                <>
                  <span
                    aria-hidden
                    className="bg-ivory/80 absolute top-1/2 left-1/2 size-1.5 -translate-1/2 rounded-full shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
                  />
                  <p className="text-silver/90 bg-obsidian/55 absolute top-[4.5rem] left-1/2 -translate-x-1/2 px-3 py-1.5 text-[0.65rem] tracking-[0.2em] uppercase backdrop-blur-md md:top-24">
                    Esc releases the mouse
                  </p>
                </>
              )}

              {/* The chosen car. A sheet from the bottom on a phone. */}
              {chosen && selected !== null && !guideOpen && !panel && (
                <VehiclePanel
                  key={chosen.slug}
                  car={chosen}
                  bayNumber={selected + 1}
                  failed={failedCars.has(selected)}
                  onClose={deselect}
                  onOpen={leave}
                  className={cn(
                    panelPlace,
                    "max-md:inset-x-0 max-md:top-auto max-md:right-0 max-md:bottom-0 max-md:max-h-[50svh] max-md:w-auto",
                  )}
                />
              )}

              {panel === "collection" && (
                <CollectionPanel
                  cars={cars}
                  selected={selected}
                  failed={failedCars}
                  onChoose={select}
                  onClose={() => setPanel(null)}
                  className={panelPlace}
                />
              )}
              {panel === "settings" && (
                <SettingsPanel
                  quality={quality}
                  level={level}
                  sensitivity={sensitivity}
                  mouseLook={mouseLook}
                  canMouseLook={!coarse}
                  onQuality={chooseQuality}
                  onSensitivity={setSensitivity}
                  onMouseLook={toggleMouseLook}
                  onClose={() => setPanel(null)}
                  className={panelPlace}
                />
              )}
              {panel === "credits" && (
                <CreditsPanel
                  cars={cars}
                  onOpen={leave}
                  onClose={() => setPanel(null)}
                  className={panelPlace}
                />
              )}
              {guideOpen && (
                <GuidePanel
                  touch={touch}
                  first={firstGuide}
                  onClose={closeGuide}
                />
              )}

              {/* Messages: a car that is missing, a change of quality. */}
              <div
                aria-live="polite"
                className="absolute top-[4.5rem] left-3 flex max-w-[min(24rem,calc(100%-1.5rem))] flex-col gap-2 md:top-24 md:left-5 md:max-w-[min(24rem,calc(100%-26.5rem))]"
              >
                {showFailNotice && (
                  <div className="border-gold/40 bg-obsidian/80 pointer-events-auto flex items-start gap-3 border px-3.5 py-3 backdrop-blur-xl">
                    <TriangleAlert
                      className="text-gold mt-0.5 size-4 shrink-0"
                      strokeWidth={1.5}
                    />
                    <div className="text-silver min-w-0 text-xs leading-relaxed">
                      <p>
                        {missing.length === 1
                          ? "One car could not be loaded: "
                          : `${missing.length} cars could not be loaded: `}
                        {missing.map((car) => car.name).join(", ")}.{" "}
                        {missing.length === 1
                          ? "Its platform is"
                          : "Their platforms are"}{" "}
                        empty.
                      </p>
                      <div className="mt-2 flex gap-5">
                        <button
                          type="button"
                          onClick={enter}
                          className="text-gold hover:text-gold-soft text-[0.65rem] font-semibold tracking-[0.2em] uppercase"
                        >
                          Try again
                        </button>
                        <button
                          type="button"
                          onClick={() => setFailNoticeFor(attempt)}
                          className="text-silver hover:text-ivory text-[0.65rem] font-semibold tracking-[0.2em] uppercase"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {notice && (
                  <p className="border-ivory/12 bg-obsidian/80 text-silver border px-3.5 py-2.5 text-xs leading-relaxed backdrop-blur-xl">
                    {notice}
                  </p>
                )}
              </div>

              {/* The car in front of the visitor: one press opens its details. */}
              <div className="absolute inset-x-0 bottom-20 flex justify-center px-3 md:bottom-10">
                {prompt && highlighted !== null && !panel && (
                  <button
                    type="button"
                    onClick={() => select(highlighted)}
                    className="border-gold/50 bg-obsidian/70 hover:border-gold pointer-events-auto flex max-w-full items-center gap-3.5 border py-2.5 pr-4 pl-5 backdrop-blur-xl transition-colors duration-300"
                  >
                    <span className="min-w-0 text-left">
                      <span className="text-gold block text-[0.65rem] font-semibold tracking-[0.24em] uppercase">
                        View details
                      </span>
                      <span className="text-ivory block truncate font-serif text-lg leading-tight">
                        {prompt.name}
                      </span>
                    </span>
                    {!touch && (
                      <kbd className="border-ivory/25 text-silver flex size-7 shrink-0 items-center justify-center border font-sans text-[0.7rem] font-semibold">
                        E
                      </kbd>
                    )}
                  </button>
                )}
              </div>

              {/* The walking stick, on touch screens. */}
              {touch && !guideOpen && !panel && !chosen && (
                <div className="absolute bottom-6 left-5">
                  <TouchStick onMove={moveStick} />
                </div>
              )}

              {/* The models' licences ask for a credit wherever they appear. */}
              {!(touch && chosen) && (
                <p
                  className={cn(
                    "text-muted absolute bottom-3 text-[0.65rem] leading-relaxed md:bottom-5",
                    touch
                      ? "right-3 max-w-[52%] text-right"
                      : "left-3 max-w-[34rem] md:left-5",
                    // On a narrow window the chosen car's sheet covers this
                    // corner, and carries that car's credit itself.
                    chosen && "max-md:hidden",
                  )}
                >
                  3D models: {creditLine}.{" "}
                  <button
                    type="button"
                    onClick={() => togglePanel("credits")}
                    className="text-silver hover:text-gold pointer-events-auto underline decoration-white/25 underline-offset-4 transition-colors duration-300"
                  >
                    Credits
                  </button>
                </p>
              )}
            </div>
          )}

          {/* Loading. */}
          {stage === "loading" && (
            <div
              role="status"
              className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
            >
              <p className="text-ivory font-serif text-3xl font-light tracking-[0.3em] md:text-4xl">
                AUTOV<span className="text-gold">É</span>RA
              </p>
              <p className="text-silver mt-8 text-[0.65rem] tracking-[0.24em] uppercase">
                {loadingFor === "return"
                  ? "Returning to the showroom"
                  : loadingFor === "quality"
                    ? "Applying the picture quality"
                    : percent >= 100
                      ? "Switching on the lights"
                      : "Bringing in the cars"}
              </p>
              <div
                aria-hidden
                className="bg-ivory/12 mt-5 h-px w-48 overflow-hidden"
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
              <p className="text-muted mt-3 text-xs">
                {cars.length} cars · about {megabytes} MB
              </p>
              {slow && (
                <p className="text-muted mt-5 max-w-xs text-xs leading-relaxed">
                  This is taking longer than usual. On a slow connection the
                  models can need a little while.
                </p>
              )}
              <button
                type="button"
                onClick={exit}
                className="text-silver hover:text-gold mt-8 h-10 px-4 text-[0.65rem] font-semibold tracking-[0.22em] uppercase transition-colors duration-300"
              >
                Cancel
              </button>
            </div>
          )}

          {/* The showroom could not be shown. The front page still works. */}
          {stage === "failed" && (
            <div
              role="alert"
              className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
            >
              <TriangleAlert className="text-gold size-6" strokeWidth={1.3} />
              <h2 className="text-ivory mt-5 font-serif text-3xl font-light">
                {failure === "cars"
                  ? "The cars could not be loaded"
                  : "The showroom could not be shown"}
              </h2>
              <p className="text-silver/80 mt-4 max-w-sm text-sm leading-relaxed">
                {failure === "cars"
                  ? "None of the 3D models could be fetched. Check your connection and try again."
                  : failure === "engine"
                    ? "The 3D engine could not be downloaded. Check your connection and try again."
                    : "The browser stopped the 3D graphics, which can happen when a device runs short of memory. Try again, or choose a lower picture quality in the settings."}{" "}
                Every car also has its own page, listed on the showroom&apos;s
                front page.
              </p>
              <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={retry}
                  className="bg-gold text-obsidian hover:bg-gold-soft tracking-luxe h-11 px-7 text-[0.68rem] font-semibold uppercase transition-colors duration-300"
                >
                  Try again
                </button>
                <button
                  type="button"
                  onClick={exit}
                  className="border-gold/60 text-gold hover:bg-gold hover:text-obsidian tracking-luxe h-11 border px-7 text-[0.68rem] font-semibold uppercase transition-colors duration-300"
                >
                  Leave the showroom
                </button>
              </div>
            </div>
          )}

          {/* The dark moment between two places, and on the way out. */}
          <div
            ref={veil}
            aria-hidden
            data-on={stage === "parked" ? "true" : "false"}
            className="pointer-events-none absolute inset-0 bg-black opacity-0 transition-opacity duration-300 ease-out data-[on=true]:opacity-100"
          />
        </section>
      )}
    </>
  );
}
