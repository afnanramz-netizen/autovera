"use client";

/*
  The last step of the Configurator: what was chosen, and what can be done
  with it. Save it (in this browser), load a saved one, or share a link.

  Nothing here reaches a server. A saved configuration stays on this device,
  and a share link simply carries the choices in the web address.
*/

import { Check, Copy, Share2 } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import {
  chosenChoice,
  cleanSelection,
  selectionToLinkQuery,
  type ConfiguratorCatalogue,
} from "@/lib/configurator/options";
import { cn } from "@/lib/utils";
import {
  MAX_SAVED_CONFIGURATIONS,
  useConfigurator,
} from "@/stores/configurator";
import type { ConfigSelection } from "@/types";
import type { PanelTab } from "./ConfiguratorPanel";
import { SavedForVehicle } from "./SavedConfigurations";

const NAME_LENGTH = 40;
const noop = () => () => {};

const label =
  "text-muted text-[0.62rem] font-semibold tracking-[0.2em] uppercase";
const field =
  "border-ivory/15 text-ivory placeholder:text-muted/60 h-11 w-full min-w-0 border bg-transparent px-3.5 text-sm";
const solidButton =
  "bg-gold text-obsidian hover:bg-gold-soft flex h-11 shrink-0 items-center justify-center gap-2.5 px-5 text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300";
const outlineButton =
  "border-gold/60 text-gold hover:bg-gold hover:text-obsidian flex h-11 shrink-0 items-center justify-center gap-2.5 border px-5 text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300";

export function ConfigurationSummary({
  slug,
  name,
  catalogue,
  selection,
  onEdit,
  onLoad,
}: {
  slug: string;
  /** What the 3D model shows, for the share message. */
  name: string;
  catalogue: ConfiguratorCatalogue;
  selection: ConfigSelection;
  /** Opens a step, to change something. */
  onEdit: (tab: PanelTab) => void;
  /** Replaces every choice with a saved configuration's. */
  onLoad: (selection: ConfigSelection) => void;
}) {
  const save = useConfigurator((state) => state.save);
  const savedCount = useConfigurator((state) => state.saved.length);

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

  function onSave(event: FormEvent) {
    event.preventDefault();
    const given = title.trim().slice(0, NAME_LENGTH);
    const finalName = given || `Configuration ${savedCount + 1}`;
    save(slug, finalName, selection);
    setTitle("");
    setSaveNote(`Saved as “${finalName}” on this device.`);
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

  return (
    <div className="space-y-12">
      <section>
        <p className="text-silver/80 text-sm leading-relaxed">
          Everything chosen for this car. Choose a step to change it.
        </p>
        <div className="mt-8 space-y-8">
          {catalogue.categories.map((category) => (
            <div key={category.id}>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-gold text-[0.62rem] font-semibold tracking-[0.2em] uppercase">
                  {category.label}
                </h3>
                <button
                  type="button"
                  onClick={() => onEdit(category.id)}
                  aria-label={`Change ${category.label}`}
                  className="text-muted hover:text-gold -my-2 py-2 text-[0.6rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300"
                >
                  Change
                </button>
              </div>
              <dl className="border-ivory/10 mt-3 border-t">
                {category.options.map((option) => {
                  const choice = chosenChoice(option, selection);
                  return (
                    <div
                      key={option.id}
                      className="border-ivory/10 flex items-center justify-between gap-5 border-b py-3"
                    >
                      <dt className="text-muted text-xs">{option.label}</dt>
                      <dd className="text-ivory flex items-center gap-3 text-right text-sm">
                        {option.kind === "colour" && (
                          <span
                            aria-hidden
                            className="border-ivory/25 size-4 shrink-0 border"
                            style={{ backgroundColor: choice.swatch }}
                          />
                        )}
                        {choice.label}
                        {choice.original && (
                          <span className="text-muted text-[0.52rem] font-semibold tracking-[0.16em] uppercase">
                            Original
                          </span>
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          ))}
        </div>
        <p className="text-muted/80 mt-6 text-xs leading-relaxed">
          This is a visual preview on a 3D model. The colours are AUTOVÉRA
          demonstration colours, not manufacturer paint codes. Nothing here is
          an order, and the options carry no prices.
        </p>
      </section>

      <section>
        <h3 className={label}>Save</h3>
        <form onSubmit={onSave} className="mt-4 flex gap-3">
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
          <button type="submit" className={solidButton}>
            Save
          </button>
        </form>
        <p
          role="status"
          className={cn("text-gold mt-3 text-xs", !saveNote && "hidden")}
        >
          {saveNote}
        </p>
        <p className="text-muted/80 mt-4 text-xs leading-relaxed">
          Saved in this browser, on this device only. AUTOVÉRA has no customer
          accounts yet, so nothing is uploaded or synced to other devices.
          Clearing the browser&apos;s data removes it. Up to{" "}
          {MAX_SAVED_CONFIGURATIONS} are kept.
        </p>
        <SavedForVehicle
          slug={slug}
          catalogue={catalogue}
          onLoad={(item) => {
            onLoad(cleanSelection(catalogue, item.selection).selection);
            setSaveNote(`“${item.name}” is now shown on the car.`);
            // The link above now describes a different configuration.
            setShareNote(null);
          }}
        />
      </section>

      <section>
        <h3 className={label}>Share</h3>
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
          className={cn(field, "text-silver mt-4 text-xs")}
        />
        <div className="mt-3 flex flex-wrap gap-3">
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
          className={cn("text-gold mt-3 text-xs", !shareNote && "hidden")}
        >
          {shareNote}
        </p>
        <p className="text-muted/80 mt-4 text-xs leading-relaxed">
          The link carries the choices themselves, in the web address. Whoever
          opens it sees this car with these colours. Nothing is uploaded.
        </p>
      </section>
    </div>
  );
}
