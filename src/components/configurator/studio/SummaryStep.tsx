"use client";

/*
  Step 04, Summary: everything chosen for the car on one light page, and
  what can be done with it. Save it, load a saved one, or share a link.

  A saved configuration goes to the visitor's account when they are signed
  in, and stays in this browser when they are not. The page says which. A
  share link simply carries the choices in the web address.

  Honesty rules for this page:
  - Every card shows a real choice from this car's own options. A step the
    3D model cannot offer is listed as "not available", with the reason.
  - The price and the performance figures belong to the listing. They are
    demonstration data and are labelled as such.
  - There are no performance upgrades and no option prices in AUTOVÉRA's
    data, so none are shown, and the page says so.
*/

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, Copy, Share2 } from "lucide-react";
import {
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { CSSProperties, FormEvent, ReactNode, Ref } from "react";
import {
  chosenChoice,
  cleanSelection,
  describeSelection,
  selectionToLinkQuery,
  type ConfigOption,
  type ConfiguratorCatalogue,
} from "@/lib/configurator/options";
import {
  stepLabel,
  type StudioPlan,
  type StudioStepId,
} from "@/lib/configurator/steps";
import { formatPrice } from "@/lib/format";
import { cardPath } from "@/lib/share/configuration";
import { cn } from "@/lib/utils";
import {
  MAX_SAVED_CONFIGURATIONS,
  useConfigurator,
} from "@/stores/configurator";
import type { ConfigSelection } from "@/types";
import { SavedForVehicle } from "../SavedConfigurations";
import { Swatch, WheelDisc } from "./parts";
import { originOf, type StepOrigin } from "./StudioHeader";

/** What the listing says about the car. Demonstration data, labelled as such. */
export type ListingFigures = {
  name: string;
  href: string;
  /** In US dollars. */
  price: number;
  figures: { label: string; value: string }[];
  /** Whether the figures were checked, and what they describe. */
  note: string;
};

/** The part of the Summary the studio's header may use. */
export type SummaryHandle = {
  /** Saves the configuration, under the name typed in the form if any. */
  save: () => void;
};

const NAME_LENGTH = 40;
const noop = () => () => {};

const eyebrow =
  "text-ink-soft text-[0.65rem] font-semibold tracking-[0.22em] uppercase";
const field =
  "text-ink placeholder:text-ink-soft/70 bg-paper-raised h-11 w-full min-w-0 border border-black/15 px-3.5 text-sm";
const solidButton =
  "bg-ink text-paper hover:bg-black flex h-11 shrink-0 items-center justify-center gap-2.5 px-5 text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300";
const outlineButton =
  "text-ink hover:bg-ink hover:text-paper flex h-11 shrink-0 items-center justify-center gap-2.5 border border-black/30 px-5 text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300";
const small = "text-ink-soft text-[0.7rem] leading-relaxed";

/** The order in which a block arrives, for its entrance. */
const order = (value: number) => ({ "--studio-order": value }) as CSSProperties;

export function SummaryStep({
  slug,
  name,
  differs,
  catalogue,
  plan,
  selection,
  ready,
  listing,
  brakesUnavailable,
  onEdit,
  onLoad,
  onSaved,
  onDetails,
  ref,
}: {
  slug: string;
  /** What the 3D model shows. */
  name: string;
  /** True when the 3D model is not the exact car in the listing. */
  differs: boolean;
  catalogue: ConfiguratorCatalogue;
  plan: StudioPlan;
  selection: ConfigSelection;
  /** False until the choices remembered in this browser have loaded. */
  ready: boolean;
  listing: ListingFigures;
  /** Why this car has no brake options, or null when it has them. */
  brakesUnavailable: string | null;
  /** Opens a step, to change something. */
  onEdit: (step: StudioStepId, origin: StepOrigin) => void;
  /** Replaces every choice with a saved configuration's. */
  onLoad: (selection: ConfigSelection) => void;
  /** Told when the configuration has been saved. */
  onSaved: () => void;
  onDetails: () => void;
  ref?: Ref<SummaryHandle>;
}) {
  const save = useConfigurator((state) => state.save);
  const saved = useConfigurator((state) => state.saved);
  // True when saved configurations are kept with a signed-in account.
  const inAccount = useConfigurator((state) => state.savedOwner !== null);
  const [saving, setSaving] = useState(false);

  const linkField = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  // Only the browser knows the site's own address and what it can do.
  const origin = useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );
  const canShare = useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
  const link = `${origin}/configurator/${slug}?${selectionToLinkQuery(catalogue, selection)}`;
  const describeChoices = describeSelection(catalogue, selection);

  /** "Configuration 3": the first number this car has not used yet. */
  function freeName() {
    const used = new Set(
      saved
        .filter((item) => item.vehicleSlug === slug)
        .map((item) => item.name.toLowerCase()),
    );
    let number = 1;
    while (used.has(`configuration ${number}`)) number += 1;
    return `Configuration ${number}`;
  }

  async function saveNow() {
    if (saving) return;
    const given = title.trim().slice(0, NAME_LENGTH);
    const finalName = given || freeName();
    setSaving(true);
    setSaveNote(null);
    const outcome = await save(slug, finalName, selection);
    setSaving(false);
    // Only say "saved" once it is true.
    if (!outcome.ok) {
      setSaveNote(`Not saved. ${outcome.message}`);
      return;
    }
    setTitle("");
    setSaveNote(
      outcome.where === "account"
        ? `Saved as “${finalName}” to your account.`
        : `Saved as “${finalName}” on this device.`,
    );
    onSaved();
  }
  useImperativeHandle(ref, () => ({ save: () => void saveNow() }));

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void saveNow();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setShareNote("Link copied.");
    } catch {
      // No permission to copy: select it, so one key press copies it.
      linkField.current?.select();
      setShareNote(
        "The link could not be copied automatically. It is selected above: copy it from there.",
      );
    }
  }

  async function shareLink() {
    try {
      await navigator.share({
        title: `${name} · AUTOVÉRA Configurator`,
        url: link,
      });
    } catch {
      // The visitor closed the share sheet: nothing to report.
    }
  }

  const paint = plan.exterior.options.find((option) => option.id === "paint");
  const seats = plan.interior.options.find((option) => option.id === "seats");

  /** The little picture on an option's card. */
  function thumbnail(option: ConfigOption) {
    const choice = chosenChoice(option, selection);
    if (option.id === "wheels" || option.id === "wheel-design") {
      return <WheelDisc colour={choice.swatch} className="size-12" />;
    }
    // A finish is drawn in the colour it lies on.
    const base =
      option.id === "finish"
        ? paint
        : option.id === "seat-finish"
          ? seats
          : null;
    return (
      <span className="block size-12 shrink-0 border border-black/15">
        <Swatch
          colour={base ? chosenChoice(base, selection).swatch : choice.swatch}
          sheen={option.kind === "finish" ? choice.id : "paint"}
          shape="block"
        />
      </span>
    );
  }

  const sections: { id: StudioStepId; name: string; missing?: string }[] = [
    { id: "exterior", name: "Exterior" },
    { id: "wheels", name: "Wheels" },
    { id: "interior", name: "Interior" },
  ];

  return (
    <section
      aria-labelledby="studio-summary-title"
      data-cover="right"
      data-lenis-prevent
      // On a wide screen it is a sheet of paper of its own beside the car,
      // so the car can never show through the text while it moves aside.
      className="studio-rise bg-paper relative z-30 px-5 pt-8 pb-14 sm:px-8 lg:absolute lg:top-[4.5rem] lg:right-0 lg:bottom-0 lg:w-[min(46rem,53%)] lg:overflow-y-auto lg:overscroll-contain lg:border-l lg:border-black/[0.07] lg:px-10 lg:pt-6 lg:pb-10"
    >
      <div className="studio-rise" style={order(3)}>
        <p className={eyebrow}>Your configuration</p>
        <h2
          id="studio-summary-title"
          className="text-ink mt-3 font-serif text-4xl leading-[1.05] font-light"
        >
          {name}
        </h2>
        <p className={cn(small, "mt-3 max-w-lg")}>
          A visual preview on a 3D model. The colours are AUTOVÉRA demonstration
          colours, not manufacturer paint codes. Nothing here is an order.
          {differs && " The 3D model is not the exact car in the listing."}
        </p>
      </div>

      {/* What was chosen, step by step. */}
      {sections.map((section, position) => {
        const step = plan[section.id];
        return (
          <div
            key={section.id}
            className="studio-rise mt-8"
            style={order(4 + position)}
          >
            <div className="flex items-center justify-between gap-4 border-b border-black/10 pb-2.5">
              <h3 className="text-ink text-[0.65rem] font-semibold tracking-[0.22em] uppercase">
                {stepLabel(section.id)}
              </h3>
              {step.options.length > 0 && (
                <button
                  type="button"
                  onClick={(event) => onEdit(section.id, originOf(event))}
                  className="text-gold-deep hover:text-ink -my-2 flex h-9 items-center text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300"
                >
                  Edit {section.name}
                </button>
              )}
            </div>

            {step.options.length > 0 ? (
              <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {step.options.map((option) => {
                  const choice = chosenChoice(option, selection);
                  return (
                    <SpecCard
                      key={option.id}
                      label={option.label}
                      // Blank until the saved choices have loaded.
                      value={ready ? choice.label : ""}
                      detail={
                        !ready
                          ? undefined
                          : choice.original
                            ? "Original"
                            : choice.description
                      }
                    >
                      {thumbnail(option)}
                    </SpecCard>
                  );
                })}
                {section.id === "wheels" && brakesUnavailable && (
                  <SpecCard
                    label="Brakes"
                    value="Not available"
                    detail={brakesUnavailable}
                    muted
                  />
                )}
              </dl>
            ) : (
              <dl className="mt-3 grid gap-2.5">
                <SpecCard
                  label={section.name}
                  value="Not available for this model"
                  detail={step.unavailable ?? undefined}
                  muted
                />
              </dl>
            )}
          </div>
        );
      })}

      {/* The listing's own figures. */}
      <div className="studio-rise mt-10" style={order(7)}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-2.5">
          <h3 className="text-ink text-[0.65rem] font-semibold tracking-[0.22em] uppercase">
            The listed vehicle
          </h3>
          <p className="border-gold-deep/50 text-gold-deep border px-2 py-1 text-[0.65rem] font-semibold tracking-[0.18em] uppercase">
            Demonstration listing
          </p>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <SpecCard
            label="Demo price"
            value={formatPrice(listing.price)}
            detail={listing.name}
            className="col-span-2 sm:col-span-3"
            large
          />
          {listing.figures.map((figure) => (
            <SpecCard
              key={figure.label}
              label={figure.label}
              value={figure.value}
              className={cn(figure.value.length > 16 && "col-span-2")}
            />
          ))}
        </dl>
        <p className={cn(small, "mt-3")}>
          {listing.note} The price is illustrative, for demonstration only, and
          is not an offer of sale. The options above carry no prices.
        </p>
        <p className={cn(small, "mt-2")}>
          <span className="text-ink font-semibold">Performance upgrades:</span>{" "}
          none are offered. AUTOVÉRA has no upgrade data for this car, so none
          is shown.
        </p>
        <div className="mt-4 flex flex-wrap gap-x-7 gap-y-1">
          <Link
            href={listing.href}
            className="text-gold-deep hover:text-ink flex h-9 items-center gap-2 text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300"
          >
            View the full listing
            <ArrowUpRight className="size-3.5" strokeWidth={1.5} />
          </Link>
          <button
            type="button"
            onClick={onDetails}
            className="text-gold-deep hover:text-ink flex h-9 items-center text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300"
          >
            3D model details and credit
          </button>
        </div>
      </div>

      {/* Save. */}
      <div className="studio-rise mt-10" style={order(8)}>
        <h3 className="text-ink border-b border-black/10 pb-2.5 text-[0.65rem] font-semibold tracking-[0.22em] uppercase">
          Save
        </h3>
        <form onSubmit={onSubmit} className="mt-4 flex gap-2.5">
          <label htmlFor="config-name" className="sr-only">
            Name for this configuration
          </label>
          <input
            id="config-name"
            type="text"
            value={title}
            maxLength={NAME_LENGTH}
            autoComplete="off"
            placeholder="Name (optional)"
            onChange={(event) => setTitle(event.target.value)}
            className={field}
          />
          <button type="submit" disabled={saving} className={solidButton}>
            {saving ? "Saving" : "Save"}
          </button>
        </form>
        <p
          role="status"
          className={cn(
            "text-gold-deep mt-3 text-xs font-medium",
            !saveNote && "hidden",
          )}
        >
          {saveNote}
        </p>
        <p className={cn(small, "mt-3")}>
          {inAccount ? (
            <>
              Saved with your AUTOVÉRA account, so it is there wherever you sign
              in. An account holds up to 50.
            </>
          ) : (
            <>
              Saved in this browser, on this device only. Clearing the
              browser&apos;s data removes it. Up to {MAX_SAVED_CONFIGURATIONS}{" "}
              are kept.{" "}
              <Link
                href={`/login?next=${encodeURIComponent(`/configurator/${slug}`)}`}
                className="text-gold-deep hover:text-ink underline underline-offset-2"
              >
                Sign in
              </Link>{" "}
              to keep your configurations with your account instead.
            </>
          )}
        </p>
        <SavedForVehicle
          slug={slug}
          catalogue={catalogue}
          tone="light"
          onLoad={(item) => {
            onLoad(cleanSelection(catalogue, item.selection).selection);
            setSaveNote(`“${item.name}” is now shown on the car.`);
            // The link below now describes a different configuration.
            setShareNote(null);
          }}
        />
      </div>

      {/* Share. */}
      <div className="studio-rise mt-10" style={order(9)}>
        <h3 className="text-ink border-b border-black/10 pb-2.5 text-[0.65rem] font-semibold tracking-[0.22em] uppercase">
          Share
        </h3>
        <label htmlFor="config-link" className="sr-only">
          Link to this configuration
        </label>
        <input
          ref={linkField}
          id="config-link"
          type="text"
          readOnly
          value={link}
          onFocus={(event) => event.target.select()}
          className={cn(field, "text-ink-soft mt-4 text-xs")}
        />
        <div className="mt-2.5 flex flex-wrap gap-2.5">
          <button type="button" onClick={copyLink} className={solidButton}>
            {shareNote === "Link copied." ? (
              <Check className="size-3.5" strokeWidth={2} />
            ) : (
              <Copy className="size-3.5" strokeWidth={1.5} />
            )}
            Copy link
          </button>
          {canShare && (
            <button type="button" onClick={shareLink} className={outlineButton}>
              <Share2 className="size-3.5" strokeWidth={1.5} />
              Share
            </button>
          )}
        </div>
        <p
          role="status"
          className={cn(
            "text-gold-deep mt-3 text-xs font-medium",
            !shareNote && "hidden",
          )}
        >
          {shareNote}
        </p>
        <p className={cn(small, "mt-3")}>
          The link carries the choices themselves, in the web address. Whoever
          opens it sees this car with these colours. Nothing is uploaded.
        </p>
        {/* Closed until opened, so the picture is only drawn when it is asked for. */}
        <details className="mt-4 border-t border-black/10 pt-3">
          <summary className="text-ink hover:text-gold-deep flex min-h-8 cursor-pointer items-center text-[0.65rem] font-semibold tracking-[0.2em] uppercase transition-colors duration-300">
            The picture the link shows
          </summary>
          <p className={cn(small, "mt-3")}>
            Chat apps and social networks show this picture when the link is
            posted. It shows your choices, not the 3D car, and names the
            model&apos;s author.
          </p>
          <Image
            // Drawn by the site for these exact choices: it cannot be resized
            // or cached by the image service.
            unoptimized
            src={cardPath(slug, selectionToLinkQuery(catalogue, selection))}
            alt={`Preview picture of the shared link: ${name}. ${describeChoices}`}
            width={1200}
            height={630}
            className="mt-3 h-auto w-full max-w-sm border border-black/10"
          />
        </details>
      </div>
    </section>
  );
}

/** One fact about the configuration: a small label, a value, a picture. */
function SpecCard({
  label,
  value,
  detail,
  muted = false,
  large = false,
  className,
  children,
}: {
  label: string;
  value: string;
  detail?: string;
  /** For something the model cannot offer. */
  muted?: boolean;
  large?: boolean;
  className?: string;
  /** The picture, at the right. */
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[5.25rem] items-center gap-4 border px-4 py-3.5",
        muted
          ? "border-dashed border-black/15"
          : "bg-paper-raised/70 border-black/12",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <dt className="text-ink-soft text-[0.65rem] font-semibold tracking-[0.2em] uppercase">
          {label}
        </dt>
        <dd
          className={cn(
            "mt-1.5 min-h-6 font-serif leading-tight",
            large ? "text-3xl" : "text-xl",
            muted ? "text-ink-soft" : "text-ink",
          )}
        >
          {value}
        </dd>
        {detail && (
          <dd className="text-ink-soft mt-1 text-[0.66rem] leading-snug">
            {detail}
          </dd>
        )}
      </div>
      {children}
    </div>
  );
}
