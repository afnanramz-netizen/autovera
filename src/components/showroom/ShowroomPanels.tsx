"use client";

/*
  The panels that float over the Virtual Showroom: the chosen car's details,
  the list of cars, the controls guide, the settings and the model credits.

  They are ordinary page elements laid over the 3D picture. None of them
  imports three.js.
*/

import type { ReactNode } from "react";
import { ArrowUpRight, Check, TriangleAlert, X } from "lucide-react";
import type { ShowroomCar } from "@/lib/showroom/cars";
import { cn } from "@/lib/utils";
import {
  SENSITIVITY_RANGE,
  type QualityChoice,
  type QualityLevel,
} from "@/stores/showroom";

const LABEL =
  "text-muted text-[0.65rem] font-semibold tracking-[0.2em] uppercase";
const GLASS = "border-ivory/12 bg-obsidian/88 border backdrop-blur-xl";

/* ---------- Shared parts ---------- */

/** A square icon button for the showroom's top bar. */
export function BarButton({
  label,
  active,
  onClick,
  className,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={cn(
        "flex h-10 min-w-10 items-center justify-center gap-2 border px-2.5 backdrop-blur-md transition-colors duration-300 md:h-11 md:min-w-11 [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:stroke-[1.5]",
        active
          ? "border-gold/70 bg-obsidian/75 text-gold"
          : "border-ivory/12 bg-obsidian/55 text-silver hover:border-gold/60 hover:text-gold",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** The frame every panel shares: a title, a close button and its content. */
function Panel({
  title,
  eyebrow,
  onClose,
  className,
  footer,
  children,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  className?: string;
  /** Stays in view below the content, however far the content scrolls. */
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={cn(GLASS, "pointer-events-auto flex flex-col", className)}
    >
      <header className="border-ivory/10 flex items-start justify-between gap-4 border-b px-5 py-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className={cn(LABEL, "text-gold mb-1.5")}>{eyebrow}</p>
          )}
          <h2 className="text-ivory font-serif text-2xl leading-tight font-light text-balance">
            {title}
          </h2>
        </div>
        <button
          type="button"
          aria-label={`Close ${title}`}
          onClick={onClose}
          className="text-silver hover:text-gold -mt-1 -mr-2 flex size-10 shrink-0 items-center justify-center transition-colors duration-300"
        >
          <X className="size-4" strokeWidth={1.5} />
        </button>
      </header>
      <div
        // Lets a long panel scroll with the wheel or a finger without the
        // smooth-scrolling library moving the page behind it.
        data-lenis-prevent
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5"
      >
        {children}
      </div>
      {footer && (
        <footer className="border-ivory/10 border-t px-5 py-4">{footer}</footer>
      )}
    </section>
  );
}

/* ---------- The chosen car ---------- */

export function VehiclePanel({
  car,
  bayNumber,
  failed,
  onClose,
  onOpen,
  className,
}: {
  car: ShowroomCar;
  /** The platform's number, counted from 1. */
  bayNumber: number;
  /** True when this car's 3D model could not be loaded. */
  failed: boolean;
  onClose: () => void;
  /** Leaves the showroom for one of the car's own pages. */
  onOpen: (href: string) => void;
  className?: string;
}) {
  const differs = car.difference !== null;
  return (
    <Panel
      title={car.name}
      eyebrow={`On display · Platform ${String(bayNumber).padStart(2, "0")}`}
      onClose={onClose}
      className={className}
      footer={
        // The two ways on from here stay in view while the details scroll.
        <div
          className={cn(
            "grid gap-2.5",
            car.customizeHref ? "grid-cols-2" : "grid-cols-1",
          )}
        >
          <ActionButton primary onClick={() => onOpen(car.inspectHref)}>
            Inspect Vehicle
          </ActionButton>
          {car.customizeHref && (
            <ActionButton onClick={() => onOpen(car.customizeHref ?? "")}>
              Customize Vehicle
            </ActionButton>
          )}
        </div>
      }
    >
      {failed && (
        <p
          role="status"
          className="border-gold/40 text-silver mb-5 flex gap-3 border px-3 py-3 text-xs leading-relaxed"
        >
          <TriangleAlert
            className="text-gold mt-0.5 size-4 shrink-0"
            strokeWidth={1.5}
          />
          This car&apos;s 3D model could not be loaded, so its platform is
          empty. Its details and pages are still available.
        </p>
      )}

      {differs && (
        <div className="mb-5">
          <p className="border-gold/40 text-gold inline-block border px-2.5 py-1.5 text-[0.65rem] font-semibold tracking-[0.18em] uppercase">
            Not the exact car in the listing
          </p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1 text-xs">
            <dt className={LABEL}>Shown in 3D</dt>
            <dd className="text-ivory">{car.name}</dd>
            <dt className={LABEL}>Listed as</dt>
            <dd className="text-silver/80">{car.listing.name}</dd>
          </dl>
          <p className="text-silver/80 mt-3 text-xs leading-relaxed">
            {car.difference}
          </p>
        </div>
      )}

      {/* The figures are the listing's, so they are named as the listing's. */}
      <h3 className={LABEL}>
        Listing specifications
        <span className="text-silver/70 tracking-normal normal-case">
          {" "}
          · {car.listing.name}, {car.listing.year}
        </span>
      </h3>
      <dl className="border-ivory/10 mt-3 border-t">
        {car.specs.map((spec) => (
          <div
            key={spec.label}
            className="border-ivory/10 flex items-baseline justify-between gap-6 border-b py-2.5"
          >
            <dt className="text-muted shrink-0 text-[0.68rem] tracking-[0.12em] uppercase">
              {spec.label}
            </dt>
            <dd className="text-ivory text-right text-sm">{spec.value}</dd>
          </div>
        ))}
        <div className="border-ivory/10 flex items-baseline justify-between gap-6 border-b py-2.5">
          <dt className="text-muted shrink-0 text-[0.68rem] tracking-[0.12em] uppercase">
            Demo price
          </dt>
          <dd className="text-ivory text-right text-sm">{car.price}</dd>
        </div>
      </dl>
      <p className="text-muted/90 mt-3 text-[0.68rem] leading-relaxed">
        {car.specsVerified
          ? "Figures checked against the manufacturer's published data."
          : "Demonstration specifications, not verified against the manufacturer's data."}{" "}
        The price is illustrative and not an offer of sale.
      </p>

      <h3 className={cn(LABEL, "mt-6")}>The 3D model</h3>
      <p className="text-silver/85 mt-2 text-xs leading-relaxed">
        {car.dimensions.length.toFixed(2)} m long,{" "}
        {car.dimensions.width.toFixed(2)} m wide and{" "}
        {car.dimensions.height.toFixed(2)} m high, measured from the model
        itself.
      </p>
      {car.notes.length > 0 && (
        <ul className="text-silver/75 mt-2 space-y-1 text-xs leading-relaxed">
          {car.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => onOpen(car.listing.href)}
        className="text-gold hover:text-gold-soft mt-5 flex h-10 items-center gap-2 text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300"
      >
        View the listing
        <ArrowUpRight className="size-3.5" strokeWidth={1.5} />
      </button>

      <p className="text-muted mt-3 text-[0.66rem] leading-relaxed">
        3D model: “{car.credit.title}” by {car.credit.author},{" "}
        {car.credit.license}.
      </p>
    </Panel>
  );
}

function ActionButton({
  primary,
  onClick,
  children,
}: {
  primary?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "ease-luxe flex h-12 items-center justify-center px-2 text-center text-[0.65rem] leading-tight font-semibold tracking-[0.16em] uppercase transition-colors duration-300",
        primary
          ? "bg-gold text-obsidian hover:bg-gold-soft"
          : "border-gold/60 text-gold hover:bg-gold hover:text-obsidian border",
      )}
    >
      {children}
    </button>
  );
}

/* ---------- The list of cars ---------- */

export function CollectionPanel({
  cars,
  selected,
  failed,
  onChoose,
  onClose,
  className,
}: {
  cars: ShowroomCar[];
  selected: number | null;
  failed: ReadonlySet<number>;
  onChoose: (index: number) => void;
  onClose: () => void;
  className?: string;
}) {
  return (
    <Panel
      title="The collection"
      eyebrow="Go to a car"
      onClose={onClose}
      className={className}
    >
      <ul className="border-ivory/10 -mt-2 border-b">
        {cars.map((car, index) => (
          <li key={car.slug} className="border-ivory/10 border-t">
            <button
              type="button"
              aria-current={selected === index ? "true" : undefined}
              onClick={() => onChoose(index)}
              className="group flex w-full items-center gap-4 py-3.5 text-left"
            >
              <span className="text-muted w-5 font-serif text-sm tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block font-serif text-lg leading-tight transition-colors duration-300",
                    selected === index
                      ? "text-gold"
                      : "text-ivory group-hover:text-gold",
                  )}
                >
                  {car.name}
                </span>
                <span className="text-muted mt-1 block text-[0.68rem] leading-snug">
                  {failed.has(index)
                    ? "3D model could not be loaded"
                    : car.difference
                      ? `Shown for the ${car.listing.name} listing`
                      : "The listed vehicle"}
                </span>
              </span>
              {selected === index && (
                <Check
                  className="text-gold size-4 shrink-0"
                  strokeWidth={1.5}
                />
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="text-muted mt-4 text-[0.68rem] leading-relaxed">
        Choosing a car takes you to its platform. Each car is named for what its
        3D model shows.
      </p>
    </Panel>
  );
}

/* ---------- The controls ---------- */

const KEYBOARD_CONTROLS: [keys: string, action: string][] = [
  ["W A S D", "Walk"],
  ["↑ ↓", "Walk forward and back"],
  ["← →", "Turn left and right"],
  ["Drag", "Look around"],
  ["Shift", "Walk faster"],
  ["Click a car, or E", "See its details"],
  ["M", "Look with the mouse, without dragging"],
  ["F", "Full screen"],
  ["Esc", "Close a panel, release the mouse"],
];

const TOUCH_CONTROLS: [keys: string, action: string][] = [
  ["Left stick", "Walk"],
  ["Drag the picture", "Look around"],
  ["Tap a car", "See its details"],
];

/** The list of controls. `touch` puts the touch controls first. */
export function ControlList({ touch }: { touch: boolean }) {
  const groups = [
    { title: "Keyboard and mouse", rows: KEYBOARD_CONTROLS },
    { title: "Touch screen", rows: TOUCH_CONTROLS },
  ];
  if (touch) groups.reverse();
  return (
    <div className="grid gap-8 sm:grid-cols-2">
      {groups.map((group) => (
        <div key={group.title}>
          <h3 className={cn(LABEL, "text-gold")}>{group.title}</h3>
          <dl className="border-ivory/10 mt-3 border-t">
            {group.rows.map(([keys, action]) => (
              <div
                key={keys}
                className="border-ivory/10 flex items-baseline justify-between gap-5 border-b py-2.5"
              >
                <dt className="text-ivory shrink-0 text-xs font-semibold tracking-[0.08em]">
                  {keys}
                </dt>
                <dd className="text-silver/80 text-right text-xs">{action}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

export function GuidePanel({
  touch,
  first,
  onClose,
}: {
  touch: boolean;
  /** True the first time, when the guide opens by itself. */
  first: boolean;
  onClose: () => void;
}) {
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <Panel
        title="How to move"
        eyebrow={first ? "Welcome" : "Controls"}
        onClose={onClose}
        className="max-h-full w-full max-w-2xl"
      >
        <ControlList touch={touch} />
        <p className="text-muted mt-6 text-xs leading-relaxed">
          Walk up to a car and its platform lights up in gold. Open its details
          to inspect it in 3D or change its colours.
        </p>
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bg-gold text-obsidian hover:bg-gold-soft tracking-luxe h-11 px-8 text-[0.68rem] font-semibold uppercase transition-colors duration-300"
          >
            {first ? "Begin" : "Close"}
          </button>
        </div>
      </Panel>
    </div>
  );
}

/* ---------- Settings ---------- */

const QUALITY_CHOICES: { id: QualityChoice; label: string; note: string }[] = [
  {
    id: "auto",
    label: "Automatic",
    note: "Picks for this device, and steps down if movement is not smooth.",
  },
  {
    id: "high",
    label: "High",
    note: "Sharpest picture, mirror floor, a spotlight on each car.",
  },
  {
    id: "balanced",
    label: "Balanced",
    note: "A softer picture and a smaller floor reflection.",
  },
  {
    id: "low",
    label: "Low",
    note: "No floor mirror or spotlights. For phones and older laptops.",
  },
];

const LEVEL_NAME: Record<QualityLevel, string> = {
  high: "High",
  balanced: "Balanced",
  low: "Low",
};

export function SettingsPanel({
  quality,
  level,
  sensitivity,
  mouseLook,
  canMouseLook,
  onQuality,
  onSensitivity,
  onMouseLook,
  onClose,
  className,
}: {
  quality: QualityChoice;
  /** What is in use now. Differs from `quality` when that is "auto". */
  level: QualityLevel;
  sensitivity: number;
  mouseLook: boolean;
  /** False on a device with no mouse to look with. */
  canMouseLook: boolean;
  onQuality: (quality: QualityChoice) => void;
  onSensitivity: (value: number) => void;
  onMouseLook: () => void;
  onClose: () => void;
  className?: string;
}) {
  return (
    <Panel title="Settings" onClose={onClose} className={className}>
      <fieldset>
        <legend className={LABEL}>Picture quality</legend>
        <div className="border-ivory/10 mt-3 border-t">
          {QUALITY_CHOICES.map((choice) => {
            const chosen = quality === choice.id;
            return (
              <label
                key={choice.id}
                className="border-ivory/10 flex cursor-pointer items-start gap-3.5 border-b py-3"
              >
                <input
                  type="radio"
                  name="showroom-quality"
                  value={choice.id}
                  checked={chosen}
                  onChange={() => onQuality(choice.id)}
                  className="accent-gold mt-1"
                />
                <span>
                  <span
                    className={cn(
                      "block text-sm",
                      chosen ? "text-gold" : "text-ivory",
                    )}
                  >
                    {choice.label}
                    {choice.id === "auto" && chosen && (
                      <span className="text-muted">
                        {" "}
                        · now {LEVEL_NAME[level]}
                      </span>
                    )}
                  </span>
                  <span className="text-muted mt-0.5 block text-[0.7rem] leading-snug">
                    {choice.note}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="mt-6 block">
        <span className="flex items-baseline justify-between">
          <span className={LABEL}>Look sensitivity</span>
          <span className="text-ivory text-xs tabular-nums">
            {sensitivity.toFixed(1)}×
          </span>
        </span>
        <input
          type="range"
          min={SENSITIVITY_RANGE.min}
          max={SENSITIVITY_RANGE.max}
          step={SENSITIVITY_RANGE.step}
          value={sensitivity}
          onChange={(event) => onSensitivity(Number(event.target.value))}
          className="accent-gold mt-3 w-full"
        />
        <span className="text-muted mt-1.5 block text-[0.7rem] leading-snug">
          How far the view turns when you move the mouse or your finger.
        </span>
      </label>

      {canMouseLook && (
        <div className="mt-6">
          <p className={LABEL}>Mouse look</p>
          <button
            type="button"
            aria-pressed={mouseLook}
            onClick={onMouseLook}
            className="border-gold/60 text-gold hover:bg-gold hover:text-obsidian mt-3 h-11 w-full border text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300"
          >
            {mouseLook ? "Release the mouse" : "Look with the mouse"}
          </button>
          <span className="text-muted mt-1.5 block text-[0.7rem] leading-snug">
            The view follows the mouse without dragging. Press Esc to get the
            pointer back.
          </span>
        </div>
      )}
    </Panel>
  );
}

/* ---------- Credits ---------- */

export function CreditsPanel({
  cars,
  onOpen,
  onClose,
  className,
}: {
  cars: ShowroomCar[];
  onOpen: (href: string) => void;
  onClose: () => void;
  className?: string;
}) {
  return (
    <Panel
      title="3D model credits"
      eyebrow="With thanks"
      onClose={onClose}
      className={className}
    >
      <ul className="space-y-4">
        {cars.map((car) => (
          <li key={car.slug} className="text-xs leading-relaxed">
            <p className="text-ivory">{car.name}</p>
            <p className="text-silver/80 mt-0.5">
              “{car.credit.title}” by {car.credit.author}, {car.credit.license}.
            </p>
            <button
              type="button"
              onClick={() => onOpen(`${car.inspectHref}#model-credit`)}
              className="text-silver hover:text-gold mt-1 underline decoration-white/25 underline-offset-4 transition-colors duration-300"
            >
              Full credit, licence and changes
            </button>
          </li>
        ))}
      </ul>
      <p className="text-muted mt-5 text-[0.68rem] leading-relaxed">
        The room itself is drawn by AUTOVÉRA. It uses no downloaded models or
        photographs.
      </p>
    </Panel>
  );
}
