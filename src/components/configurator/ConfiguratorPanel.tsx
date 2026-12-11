"use client";

/*
  The Configurator's options panel: the steps (Exterior, Paint finish,
  Wheels, Brakes, Interior, Summary) and the choices inside each one.

  It only draws what it is given. Which steps and choices exist comes from
  the catalogue built for this car (src/lib/configurator/options.ts), so a
  car without brake calipers simply has no Brakes step.
*/

import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";
import { useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import {
  ExplorerSmallPrint,
  type ExplorerStatus,
  type VehicleExplorerProps,
} from "@/components/explorer/VehicleExplorer";
import {
  allOptions,
  chosenChoice,
  type ConfigCategory,
  type ConfigCategoryId,
  type ConfigChoice,
  type ConfigOption,
  type ConfiguratorCatalogue,
} from "@/lib/configurator/options";
import { cn } from "@/lib/utils";
import type { ConfigSelection } from "@/types";
import { ConfigurationSummary } from "./ConfigurationSummary";

export type PanelTab = ConfigCategoryId | "summary";

type ConfiguratorPanelProps = {
  slug: string;
  catalogue: ConfiguratorCatalogue;
  selection: ConfigSelection;
  /** False until the choices remembered in this browser have loaded. */
  ready: boolean;
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  onChoose: (
    category: ConfigCategory,
    optionId: string,
    choiceId: string,
  ) => void;
  /** Replaces every choice at once: reset, or loading a saved configuration. */
  onReplace: (selection: ConfigSelection) => void;
  /** How many options of the opened link did not fit this car. */
  ignoredFromLink: number;
  previewStatus: ExplorerStatus;
  viewer: Pick<
    VehicleExplorerProps,
    "name" | "difference" | "identity" | "credit"
  >;
};

export function ConfiguratorPanel({
  slug,
  catalogue,
  selection,
  ready,
  tab,
  onTab,
  onChoose,
  onReplace,
  ignoredFromLink,
  previewStatus,
  viewer,
}: ConfiguratorPanelProps) {
  const root = useRef<HTMLElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  const tabs: { id: PanelTab; label: string }[] = [
    ...catalogue.categories.map(({ id, label }) => ({ id, label })),
    { id: "summary", label: "Summary" },
  ];
  const index = Math.max(
    0,
    tabs.findIndex((item) => item.id === tab),
  );
  const category = catalogue.categories.find((item) => item.id === tab);
  const changes = Object.keys(selection).length;
  const noPreview =
    previewStatus === "failed" || previewStatus === "unsupported";

  /** Opens a step from the foot of the panel, and brings its top into view. */
  function step(next: PanelTab) {
    onTab(next);
    root.current?.scrollIntoView({ block: "start" });
  }

  function onStripKey(event: KeyboardEvent) {
    const move =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (move === 0) return;
    event.preventDefault();
    const next = tabs[(index + move + tabs.length) % tabs.length];
    onTab(next.id);
    strip.current
      ?.querySelector<HTMLElement>(`#config-tab-${next.id}`)
      ?.focus();
  }

  return (
    <aside
      ref={root}
      aria-label={`Options for the ${viewer.name}`}
      className={cn(
        "border-ivory/10 px-6 pt-9 pb-16 md:px-10 lg:border-l lg:px-8 lg:pt-28 xl:px-10",
        // Where "bring the top into view" stops: just below the 3D view,
        // which stays on screen above the panel on a phone or tablet.
        "scroll-mt-[calc(5rem+max(42svh,17rem))] md:scroll-mt-[max(56svh,26rem)] lg:scroll-mt-0 [@media(max-height:560px)]:scroll-mt-20",
      )}
    >
      <div className="flex items-end justify-between gap-6">
        <div>
          <h2 className="text-ivory font-serif text-3xl leading-tight font-light">
            Your configuration
          </h2>
          <p className="text-muted mt-2 text-xs" aria-live="polite">
            {changes === 0
              ? "As the 3D model comes"
              : `${changes} ${changes === 1 ? "change" : "changes"} from the original`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onReplace({})}
          disabled={changes === 0}
          className="text-silver hover:text-gold disabled:text-muted/50 flex h-11 shrink-0 items-center gap-2.5 text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300 disabled:pointer-events-none"
        >
          <RotateCcw className="size-3.5" strokeWidth={1.5} />
          Reset
        </button>
      </div>

      {ignoredFromLink > 0 && (
        <p
          role="status"
          className="border-gold/40 text-silver mt-6 border px-4 py-3 text-xs leading-relaxed"
        >
          Part of this link did not fit this car and was left out. Everything
          else is shown as the link describes.
        </p>
      )}
      {noPreview && (
        <p
          role="status"
          className="border-gold/40 text-silver mt-6 border px-4 py-3 text-xs leading-relaxed"
        >
          The 3D view is not available right now, so changes cannot be seen on
          the car. Your choices are still recorded in the summary.
        </p>
      )}

      {/* The steps: every one in sight, three to a row. */}
      <div
        ref={strip}
        role="tablist"
        aria-label="Configuration steps"
        onKeyDown={onStripKey}
        className="mt-8 grid grid-cols-3 gap-x-4"
      >
        {tabs.map((item, position) => {
          const open = item.id === tab;
          return (
            <button
              key={item.id}
              id={`config-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={open}
              aria-controls="config-step"
              tabIndex={open ? 0 : -1}
              onClick={() => onTab(item.id)}
              className={cn(
                "border-ivory/10 relative flex h-16 flex-col justify-center gap-1.5 border-b text-left text-[0.62rem] leading-tight font-semibold tracking-[0.16em] uppercase transition-colors duration-300",
                open ? "text-gold" : "text-silver hover:text-ivory",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "text-[0.58rem] font-normal tabular-nums transition-colors duration-300",
                  open ? "text-gold/70" : "text-muted/70",
                )}
              >
                {String(position + 1).padStart(2, "0")}
              </span>
              {item.label}
              <span
                aria-hidden
                className={cn(
                  "bg-gold ease-luxe absolute inset-x-0 -bottom-px h-px origin-left transition-transform duration-500",
                  open ? "scale-x-100" : "scale-x-0",
                )}
              />
            </button>
          );
        })}
      </div>

      <div
        id="config-step"
        role="tabpanel"
        aria-labelledby={`config-tab-${tab}`}
        // A new step fades in. The key restarts the animation per step.
        key={tab}
        className="animate-[page-fade_0.5s_var(--ease-luxe)_both] pt-8 motion-reduce:animate-none"
      >
        {category ? (
          <>
            <p className="text-silver/80 text-sm leading-relaxed">
              {category.intro}
            </p>
            <div className="mt-8 space-y-10">
              {category.options.map((option) => (
                <OptionBlock
                  key={option.id}
                  slug={slug}
                  option={option}
                  chosen={chosenChoice(option, selection)}
                  tint={tintFor(option, catalogue, selection)}
                  // Before the saved choices have loaded, nothing is marked
                  // as chosen, so no wrong choice flashes up.
                  ready={ready}
                  onChoose={(choiceId) =>
                    onChoose(category, option.id, choiceId)
                  }
                />
              ))}
            </div>
          </>
        ) : (
          <ConfigurationSummary
            slug={slug}
            name={viewer.name}
            catalogue={catalogue}
            selection={selection}
            onEdit={onTab}
            onLoad={onReplace}
          />
        )}
      </div>

      {/* Back and next, so nobody has to scroll up to the steps again. */}
      <div className="border-ivory/10 mt-12 flex items-center justify-between gap-4 border-t pt-6">
        {index > 0 ? (
          <StepButton onClick={() => step(tabs[index - 1].id)}>
            <ArrowLeft className="size-3.5" strokeWidth={1.5} />
            {tabs[index - 1].label}
          </StepButton>
        ) : (
          <span />
        )}
        {index < tabs.length - 1 && (
          <StepButton forward onClick={() => step(tabs[index + 1].id)}>
            {tabs[index + 1].label}
            <ArrowRight className="size-3.5" strokeWidth={1.5} />
          </StepButton>
        )}
      </div>

      {catalogue.unavailable.length > 0 && (
        <section className="mt-12">
          <h3 className="text-muted text-[0.62rem] font-semibold tracking-[0.2em] uppercase">
            Not available for this model
          </h3>
          <dl className="mt-4 space-y-4">
            {catalogue.unavailable.map((item) => (
              <div key={item.label}>
                <dt className="text-ivory text-sm">{item.label}</dt>
                <dd className="text-muted mt-1 text-xs leading-relaxed">
                  {item.reason}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* The credit the model's licence asks for, wherever it is shown. */}
      <div className="border-ivory/10 mt-12 border-t pt-8">
        <ExplorerSmallPrint
          identity={viewer.identity}
          difference={viewer.difference}
          credit={viewer.credit}
          linked
        />
      </div>
    </aside>
  );
}

/**
 * The colour a finish is previewed in: the one chosen in the colour option
 * it belongs to (the paint finishes in the chosen paint colour).
 */
function tintFor(
  option: ConfigOption,
  catalogue: ConfiguratorCatalogue,
  selection: ConfigSelection,
) {
  if (!option.tintFrom) return undefined;
  const source = allOptions(catalogue).find(
    (item) => item.id === option.tintFrom,
  );
  return source ? chosenChoice(source, selection).swatch : undefined;
}

/* ---------- One option: a title, its choices, and its small print ---------- */

function OptionBlock({
  slug,
  option,
  chosen,
  tint,
  ready,
  onChoose,
}: {
  slug: string;
  option: ConfigOption;
  chosen: ConfigChoice;
  /** Overrides the colour of every swatch. Used for finishes. */
  tint?: string;
  ready: boolean;
  onChoose: (choiceId: string) => void;
}) {
  const titleId = `config-${option.id}-title`;
  const group = `${slug}-${option.id}`;

  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h3
          id={titleId}
          className="text-muted text-[0.62rem] font-semibold tracking-[0.2em] uppercase"
        >
          {option.label}
        </h3>
        <p className="text-ivory min-h-5 text-right text-sm">
          {ready && chosen.label}
        </p>
      </div>

      {option.kind === "colour" ? (
        <div
          role="radiogroup"
          aria-labelledby={titleId}
          className="mt-5 grid grid-cols-4 gap-x-3 gap-y-5"
        >
          {option.choices.map((choice) => {
            const selected = ready && choice.id === chosen.id;
            return (
              <label
                key={choice.id}
                className="group relative block cursor-pointer"
              >
                <input
                  type="radio"
                  name={group}
                  value={choice.id}
                  checked={selected}
                  onChange={() => onChoose(choice.id)}
                  className="peer sr-only"
                />
                <span
                  className={cn(
                    "relative block h-12 border outline-1 outline-offset-[3px] transition-[border-color,outline-color] duration-300 peer-focus-visible:outline-2",
                    selected
                      ? "border-ivory/40 outline-gold outline"
                      : "border-ivory/15 group-hover:border-ivory/45 peer-focus-visible:outline-gold outline-transparent peer-focus-visible:outline",
                  )}
                  style={{ backgroundColor: choice.swatch }}
                >
                  <Sheen kind="paint" />
                  {selected && (
                    <span className="bg-obsidian/85 text-gold absolute right-1 bottom-1 flex size-4 items-center justify-center">
                      <Check className="size-3" strokeWidth={2} />
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "mt-2 block text-[0.64rem] leading-tight transition-colors duration-300",
                    selected
                      ? "text-ivory"
                      : "text-muted group-hover:text-silver",
                  )}
                >
                  {choice.label}
                </span>
                {choice.original && (
                  <span className="text-gold/80 mt-1 block text-[0.52rem] font-semibold tracking-[0.16em] uppercase">
                    Original
                  </span>
                )}
              </label>
            );
          })}
        </div>
      ) : (
        <div
          role="radiogroup"
          aria-labelledby={titleId}
          className="mt-5 space-y-2.5"
        >
          {option.choices.map((choice) => {
            const selected = ready && choice.id === chosen.id;
            return (
              <label
                key={choice.id}
                className={cn(
                  "group has-[:focus-visible]:outline-gold flex cursor-pointer items-center gap-4 border px-4 py-3.5 transition-colors duration-300 has-[:focus-visible]:outline has-[:focus-visible]:outline-1 has-[:focus-visible]:outline-offset-[3px]",
                  selected
                    ? "border-gold/70 bg-ivory/[0.03]"
                    : "border-ivory/12 hover:border-ivory/35",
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
                  className="border-ivory/15 relative block size-11 shrink-0 border"
                  style={{ backgroundColor: tint ?? choice.swatch }}
                >
                  <Sheen kind={choice.id} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="text-ivory flex flex-wrap items-baseline gap-x-3 text-sm">
                    {choice.label}
                    {choice.original && (
                      <span className="text-gold/80 text-[0.52rem] font-semibold tracking-[0.16em] uppercase">
                        Original
                      </span>
                    )}
                  </span>
                  {choice.description && (
                    <span className="text-muted mt-1 block text-xs leading-relaxed">
                      {choice.description}
                    </span>
                  )}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center border transition-colors duration-300",
                    selected
                      ? "border-gold text-gold"
                      : "border-ivory/20 text-transparent",
                  )}
                >
                  <Check className="size-3" strokeWidth={2} />
                </span>
              </label>
            );
          })}
        </div>
      )}

      {option.note && (
        <p className="text-muted/80 mt-5 text-xs leading-relaxed">
          {option.note}
        </p>
      )}
    </section>
  );
}

/*
  A hint of how light falls on a swatch, drawn on top of its colour. It is
  only a drawing aid for the small squares: the real finish is on the car.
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

function Sheen({ kind }: { kind: string }) {
  return (
    <span
      aria-hidden
      className="absolute inset-0"
      style={{ backgroundImage: SHEENS[kind] ?? SHEENS.paint }}
    />
  );
}

function StepButton({
  forward,
  onClick,
  children,
}: {
  forward?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-11 items-center gap-3 text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300",
        forward
          ? "border-gold/60 text-gold hover:bg-gold hover:text-obsidian border px-5"
          : "text-silver hover:text-gold",
      )}
    >
      {children}
    </button>
  );
}
