"use client";

/*
  The side-by-side 3D view of the comparison.

  - It is opt-in. The page shows how much will be downloaded and only then
    loads three.js and the models, so a visitor who just wants the table pays
    nothing.
  - Cars that have a tested 3D model are drawn next to each other at ONE
    scale, from the same angle. Turning one turns them all.
  - A car without a model is not faked: its place holds its photo and says
    there is no 3D model yet.
  - Every caption says what the model really is (the models are not always
    the exact car in the listing) and credits its author, as the licences ask.
*/

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ComponentProps,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import {
  Box,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { LazyCompareStage } from "@/components/three/LazyCompareStage";
import { useWebglSupport } from "@/hooks/useWebglSupport";
import {
  createSharedView,
  HOME_POSE,
  poseOf,
  sizeText,
  TURN_SPEED,
  type Size,
} from "@/lib/compare/shared-view";
import {
  getExplorerModel,
  getExplorerVehicles,
  vehicleName,
} from "@/lib/data/vehicles";
import { EXTERIOR_VIEWS } from "@/lib/explorer/views";
import { formatFileSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Vehicle } from "@/types";

type Props = {
  /** The cars being compared, in order. */
  selected: Vehicle[];
  /** Every car on the site, to say how many have a 3D model. */
  catalogue: Vehicle[];
  /** Whether another car can still be added to the comparison. */
  canAdd: boolean;
  onAdd: (id: string) => void;
};

/** Columns on a wide screen, by number of cars. Whole class names, for Tailwind. */
const columns: Record<number, string> = {
  1: "md:max-w-xl",
  2: "md:grid-cols-2",
  3: "md:grid-cols-2 lg:grid-cols-3",
};

const toolButton =
  "border-ivory/12 text-silver hover:border-gold/60 hover:text-gold flex size-11 items-center justify-center border transition-colors duration-300 [&>svg]:size-4 [&>svg]:stroke-[1.5]";

const sizesToKey = (list: Size[]) =>
  list.map((s) => `${s.length}/${s.width}/${s.height}`).join(",");

const keyToSizes = (key: string): Size[] =>
  key.split(",").map((text) => {
    const [length, width, height] = text.split("/").map(Number);
    return { length, width, height };
  });

export function CompareThreeD({ selected, catalogue, canAdd, onAdd }: Props) {
  const webgl = useWebglSupport();
  const reducedMotion = useReducedMotion() ?? false;

  const [shown, setShown] = useState(false);
  const [turning, setTurning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [view] = useState(() => createSharedView());

  const region = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const cars = selected.map((vehicle) => ({
    vehicle,
    model: getExplorerModel(vehicle),
  }));
  const modelled = cars.filter((car) => car.model !== null);
  const sizeKey = sizesToKey(modelled.map((car) => car.model!.dimensions));
  // One entry per car with a model: the stages need all the sizes to agree on
  // one camera distance.
  const sizes = keyToSizes(sizeKey);

  const modelledOnSite = getExplorerVehicles(catalogue);
  const downloadBytes = modelled.reduce(
    (total, car) => total + car.model!.fileBytes,
    0,
  );

  // Turn by themselves, but only while the cars are in view, nobody is
  // dragging, and the visitor has not asked for less motion.
  useEffect(() => {
    if (!shown || !turning || !onScreen || dragging) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - last) / 1000;
      // About 30 pictures a second is plenty for a slow turn, and it halves
      // the work three canvases ask of the graphics card.
      if (elapsed >= 1 / 30) {
        last = now;
        view.turn(TURN_SPEED * elapsed);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [shown, turning, onScreen, dragging, view]);

  useEffect(() => {
    const node = region.current;
    if (!node || !shown) return;
    const watcher = new IntersectionObserver(
      ([entry]) => setOnScreen(entry.isIntersecting),
      { threshold: 0.15 },
    );
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [shown]);

  const show = () => {
    setShown(true);
    setTurning(!reducedMotion);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!from) return;
    drag.current = { x: event.clientX, y: event.clientY };
    // Dragging right brings the cars' left sides towards you, as in the Explorer.
    view.turn(-(event.clientX - from.x) * 0.4);
    // A finger's up and down scrolls the page instead; a mouse can tilt.
    if (event.pointerType === "mouse")
      view.tilt((event.clientY - from.y) * 0.25);
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 15 : 5;
    const moves: Record<string, () => void> = {
      ArrowLeft: () => view.turn(step),
      ArrowRight: () => view.turn(-step),
      ArrowUp: () => view.tilt(step),
      ArrowDown: () => view.tilt(-step),
      "+": () => view.zoomBy(1.15),
      "=": () => view.zoomBy(1.15),
      "-": () => view.zoomBy(1 / 1.15),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    move();
  };

  const dragHandlers = {
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  };

  const hint = (
    <p className="text-muted max-w-2xl text-sm leading-relaxed">
      Cars with a 3D model are drawn side by side at the same scale, so you can
      see how they compare in size and shape. Drag to turn them all together.
    </p>
  );

  let body: ReactNode;
  if (modelled.length === 0) {
    body = (
      <>
        <p className="text-muted max-w-2xl text-sm leading-relaxed">
          None of the cars you are comparing has a 3D model yet. Only{" "}
          {modelledOnSite.length} of the {catalogue.length} listings on AUTOVÉRA
          do, and no one is drawn in place of another.
        </p>
        <AddModelled
          list={modelledOnSite}
          selected={selected}
          canAdd={canAdd}
          onAdd={onAdd}
        />
      </>
    );
  } else if (webgl === false) {
    body = (
      <p className="text-muted flex max-w-2xl items-start gap-3 text-sm leading-relaxed">
        <TriangleAlert
          className="text-gold mt-0.5 size-4 shrink-0"
          strokeWidth={1.5}
        />
        Your browser or device has 3D graphics switched off or does not support
        them, so the cars cannot be shown in 3D. The table below has every
        figure.
      </p>
    );
  } else if (!shown) {
    body = (
      <>
        {hint}
        <div className="border-ivory/10 mt-7 flex flex-col items-start gap-5 border p-6 sm:flex-row sm:items-center sm:justify-between md:p-8">
          <p className="text-muted max-w-xl text-sm leading-relaxed">
            <span className="text-ivory">
              {modelled.length === 1
                ? "1 of these cars has"
                : `${modelled.length} of these ${selected.length} cars have`}{" "}
              a 3D model.
            </span>{" "}
            Showing {modelled.length === 1 ? "it" : "them"} downloads the 3D
            engine and about {formatFileSize(downloadBytes)} of models.
          </p>
          <Button onClick={show} disabled={webgl === null}>
            <Box className="size-4" strokeWidth={1.6} />
            Show in 3D
          </Button>
        </div>
        <AddModelled
          list={modelledOnSite}
          selected={selected}
          canAdd={canAdd}
          onAdd={onAdd}
        />
      </>
    );
  } else {
    body = (
      <>
        {hint}
        <div
          role="group"
          aria-label="Camera for all the cars"
          className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3"
        >
          <div className="border-ivory/12 flex max-w-full touch-pan-x [scrollbar-width:none] overflow-x-auto border [&::-webkit-scrollbar]:hidden">
            {EXTERIOR_VIEWS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => view.set(poseOf(item.id))}
                className={cn(
                  "text-silver hover:text-gold h-11 shrink-0 px-4 text-[0.65rem] font-semibold tracking-[0.18em] whitespace-nowrap uppercase transition-colors duration-300",
                  index > 0 && "border-ivory/12 border-l",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={turning}
              aria-label="Turn the cars by themselves"
              title={turning ? "Stop turning" : "Turn the cars by themselves"}
              onClick={() => setTurning((now) => !now)}
              className={cn(toolButton, turning && "border-gold/60 text-gold")}
            >
              {turning ? <Pause /> : <Play />}
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => view.zoomBy(1.2)}
              className={toolButton}
            >
              <Plus />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => view.zoomBy(1 / 1.2)}
              className={toolButton}
            >
              <Minus />
            </button>
            <button
              type="button"
              aria-label="Reset view"
              title="Reset view"
              onClick={() => view.set({ ...HOME_POSE })}
              className={toolButton}
            >
              <RotateCcw />
            </button>
          </div>
        </div>

        <div
          ref={region}
          role="group"
          tabIndex={0}
          aria-label={`The ${selected.length === 1 ? "car" : "cars"} in 3D, side by side. With the keyboard, the left and right arrow keys turn all of them, up and down tilt, and plus and minus zoom.`}
          onKeyDown={onKeyDown}
          className={cn(
            "focus-visible:outline-gold mt-5 grid grid-cols-1 gap-x-4 gap-y-8 focus-visible:outline-2 focus-visible:outline-offset-4",
            columns[selected.length] ?? columns[3],
          )}
        >
          {cars.map(({ vehicle, model }) =>
            model ? (
              <CarSlot
                key={vehicle.id}
                vehicle={vehicle}
                model={model}
                view={view}
                sizes={sizes}
                drag={dragHandlers}
              />
            ) : (
              <NoModel
                key={vehicle.id}
                vehicle={vehicle}
                count={modelledOnSite.length}
                total={catalogue.length}
              />
            ),
          )}
        </div>
        <AddModelled
          list={modelledOnSite}
          selected={selected}
          canAdd={canAdd}
          onAdd={onAdd}
        />
      </>
    );
  }

  return (
    <section
      aria-labelledby="compare-3d-title"
      className="border-ivory/10 mt-14 border-t pt-12"
    >
      <h2
        id="compare-3d-title"
        className="text-ivory font-serif text-3xl font-light md:text-4xl"
      >
        Side by side in <em className="text-gold">3D</em>
      </h2>
      <div className="mt-4">{body}</div>
    </section>
  );
}

type Model = NonNullable<ReturnType<typeof getExplorerModel>>;

/** One car with a model: its 3D picture and its caption. */
function CarSlot({
  vehicle,
  model,
  view,
  sizes,
  drag,
}: {
  vehicle: Vehicle;
  model: Model;
  view: ReturnType<typeof createSharedView>;
  sizes: Size[];
  /** Dragging on the picture turns all the cars together. */
  drag: Pick<
    ComponentProps<"div">,
    "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel"
  >;
}) {
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  return (
    <figure className="min-w-0">
      <div
        {...drag}
        className="bg-charcoal relative aspect-[4/3] cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing"
      >
        <LazyCompareStage
          path={model.path}
          view={view}
          sizes={sizes}
          onReady={onReady}
          errorFallback={
            <div className="text-muted flex h-full items-center justify-center p-6 text-center text-sm">
              The 3D model of the {vehicleName(vehicle)} could not be loaded.
            </div>
          }
          className="absolute! inset-0"
        />
        {!ready && (
          <div
            role="status"
            className="text-muted pointer-events-none absolute inset-0 flex items-center justify-center text-[0.65rem] tracking-[0.18em] uppercase"
          >
            Loading the 3D model…
          </div>
        )}
      </div>
      <figcaption className="mt-4">
        <p className="tracking-luxe text-gold truncate text-[0.65rem] font-semibold uppercase">
          {vehicle.brand}
        </p>
        <h3 className="text-ivory mt-1 font-serif text-xl leading-tight font-light md:text-2xl">
          {vehicle.model}
        </h3>
        <p className="text-silver mt-3 text-xs leading-relaxed">
          Shown in 3D: <span className="text-ivory">{model.name}</span>
          {model.matchesListing ? "" : ", not the exact car listed"}. Model size{" "}
          {sizeText(model.dimensions)}.
        </p>
        {model.differenceFromListing && (
          <p className="text-muted mt-1.5 text-xs leading-relaxed">
            {model.differenceFromListing}
          </p>
        )}
        <p className="text-muted mt-1.5 text-xs leading-relaxed">
          3D model: “{model.credit.title}” by {model.credit.author},{" "}
          {model.credit.license}.{" "}
          <Link
            href={`/inventory/${vehicle.slug}/explore#model-credit`}
            className="hover:text-gold underline underline-offset-2 transition-colors duration-300"
          >
            Credit and licence
          </Link>
        </p>
      </figcaption>
    </figure>
  );
}

/** A car without a model: its photo, and the plain fact. */
function NoModel({
  vehicle,
  count,
  total,
}: {
  vehicle: Vehicle;
  count: number;
  total: number;
}) {
  return (
    <figure className="min-w-0">
      <div className="bg-charcoal relative aspect-[4/3] overflow-hidden">
        <Image
          src={vehicle.images[0].src}
          alt=""
          fill
          sizes="(min-width: 768px) 30vw, 90vw"
          className="object-cover opacity-35"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
          <Box className="text-gold size-6" strokeWidth={1.2} />
          <p className="text-ivory text-sm">No 3D model of this car yet</p>
          <p className="text-muted text-xs leading-relaxed">
            Only {count} of {total} listings have one. The photo behind is the
            listing&apos;s own.
          </p>
        </div>
      </div>
      <figcaption className="mt-4">
        <p className="tracking-luxe text-gold truncate text-[0.65rem] font-semibold uppercase">
          {vehicle.brand}
        </p>
        <h3 className="text-ivory mt-1 font-serif text-xl leading-tight font-light md:text-2xl">
          {vehicle.model}
        </h3>
      </figcaption>
    </figure>
  );
}

/** Quick ways to add the cars that do have a model. */
function AddModelled({
  list,
  selected,
  canAdd,
  onAdd,
}: {
  list: Vehicle[];
  selected: Vehicle[];
  canAdd: boolean;
  onAdd: (id: string) => void;
}) {
  const others = list.filter(
    (vehicle) => !selected.some((chosen) => chosen.id === vehicle.id),
  );
  if (others.length === 0) return null;
  return (
    <div className="mt-8">
      <p className="text-muted text-xs">
        Cars with a 3D model
        {canAdd ? "" : " (the comparison is full: remove a car to add one)"}:
      </p>
      <ul className="mt-3 flex flex-wrap gap-3">
        {others.map((vehicle) => (
          <li key={vehicle.id}>
            <button
              type="button"
              disabled={!canAdd}
              onClick={() => onAdd(vehicle.id)}
              className="border-ivory/15 text-silver hover:border-gold/60 hover:text-gold inline-flex min-h-11 items-center gap-2 border px-4 text-xs transition-colors duration-300 disabled:pointer-events-none disabled:opacity-45"
            >
              <Plus className="size-3.5" strokeWidth={1.6} />
              <span className="sr-only">Add </span>
              {vehicleName(vehicle)}
              <span className="sr-only"> to the comparison</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
