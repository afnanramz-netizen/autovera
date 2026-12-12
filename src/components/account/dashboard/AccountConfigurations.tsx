"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Palette,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  DashboardHeader,
  EmptyState,
  ListSkeleton,
} from "@/components/account/dashboard/ui";
import { Button } from "@/components/ui/Button";
import { useHydrated } from "@/hooks/useHydrated";
import {
  cleanSelection,
  describeSelection,
  selectionToLinkQuery,
  type ConfiguratorCatalogue,
} from "@/lib/configurator/options";
import { configurationNameField } from "@/lib/validation/account";
import { useConfigurator } from "@/stores/configurator";
import type { SavedConfiguration, VehicleImage } from "@/types";

/*
  The visitor's saved configurations, inside the dashboard.

  The list is the same one the Configurator itself saves to and reads from
  (src/stores/configurator.ts): for a signed-in visitor that is their
  account in the database. Opening one sends its choices to the Configurator
  in the web address, exactly as the Configurator's own "share" link does,
  and that same address is what "Copy link" copies.

  Only choices the Configurator really offers for that car are ever shown:
  anything else in a saved row is ignored.
*/

export type ConfigurableCars = Record<
  string,
  {
    /** What the 3D model shows, e.g. "Porsche 911 Carrera 4S". */
    name: string;
    image: VehicleImage;
    catalogue: ConfiguratorCatalogue;
  }
>;

export function ConfigurationsHeader() {
  return (
    <DashboardHeader
      eyebrow="Configurations"
      title={
        <>
          Your <em className="text-gold">configurations</em>
        </>
      }
      description="The cars you configured and saved. Open one to carry on where you left it."
    >
      <Button href="/configurator">Open Configurator</Button>
    </DashboardHeader>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const action =
  "text-silver hover:text-gold flex h-10 items-center gap-2 text-[0.65rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300 disabled:opacity-50";

function Row({
  item,
  car,
}: {
  item: SavedConfiguration;
  car: ConfigurableCars[string] | undefined;
}) {
  const remove = useConfigurator((state) => state.remove);
  const rename = useConfigurator((state) => state.rename);
  const [mode, setMode] = useState<"view" | "rename" | "delete">("view");
  const [name, setName] = useState(item.name);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ error: boolean; text: string } | null>(
    null,
  );

  const selection = car
    ? cleanSelection(car.catalogue, item.selection).selection
    : {};
  const href = car
    ? `/configurator/${item.vehicleSlug}?${selectionToLinkQuery(car.catalogue, selection)}`
    : null;
  const fieldId = `rename-${item.id}`;

  // Renaming and the "delete?" question replace the buttons that opened
  // them. When either closes, the keyboard goes back to its button.
  const renameButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const cameFrom = useRef<"rename" | "delete" | null>(null);
  useEffect(() => {
    if (mode === "delete") keepButton.current?.focus();
    if (mode !== "view") {
      cameFrom.current = mode;
      return;
    }
    if (cameFrom.current === "rename") renameButton.current?.focus();
    if (cameFrom.current === "delete") deleteButton.current?.focus();
    cameFrom.current = null;
  }, [mode]);

  async function saveName(event: FormEvent) {
    event.preventDefault();
    const parsed = configurationNameField.safeParse(name);
    if (!parsed.success) {
      setNote({ error: true, text: parsed.error.issues[0].message });
      return;
    }
    if (parsed.data === item.name) {
      setMode("view");
      setNote(null);
      return;
    }
    setBusy(true);
    setNote(null);
    const outcome = await rename(item.id, parsed.data);
    setBusy(false);
    if (!outcome.ok) {
      setNote({ error: true, text: outcome.message });
      return;
    }
    setMode("view");
    setNote({ error: false, text: "Renamed." });
  }

  async function copyLink() {
    if (!href) return;
    try {
      await navigator.clipboard.writeText(
        new URL(href, window.location.origin).toString(),
      );
      setNote({ error: false, text: "Link copied." });
    } catch {
      setNote({
        error: true,
        text: "The link could not be copied. Open the configuration and copy its address instead.",
      });
    }
  }

  return (
    <li className="border-ivory/10 bg-card/40 flex flex-col border sm:flex-row">
      <div className="bg-charcoal relative aspect-[16/9] shrink-0 overflow-hidden sm:aspect-auto sm:w-48">
        {car && (
          <Image
            src={car.image.src}
            alt={car.image.alt}
            fill
            sizes="(min-width: 640px) 192px, 100vw"
            className="object-cover"
          />
        )}
      </div>

      <div className="min-w-0 flex-1 p-5 md:p-6">
        {mode === "rename" ? (
          <form onSubmit={saveName} noValidate>
            <label
              htmlFor={fieldId}
              className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase"
            >
              Name of this configuration
            </label>
            <div className="mt-2.5 flex flex-wrap gap-3">
              <input
                id={fieldId}
                value={name}
                maxLength={60}
                autoFocus
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
                aria-invalid={note?.error || undefined}
                aria-describedby={`${fieldId}-note`}
                className="text-ivory bg-obsidian/40 border-ivory/15 hover:border-ivory/30 focus:border-gold h-11 min-w-0 flex-1 basis-48 border px-4 text-sm transition-colors duration-300 outline-none"
              />
              <Button type="submit" disabled={busy}>
                {busy ? "Saving" : "Save"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setName(item.name);
                  setNote(null);
                  setMode("view");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <h2 className="text-ivory font-serif text-2xl leading-tight font-light break-words">
            {item.name}
          </h2>
        )}

        <p className="text-silver mt-2 text-sm leading-relaxed">
          {car
            ? `${car.name} · ${describeSelection(car.catalogue, selection)}`
            : "This car can no longer be configured."}
        </p>
        <p className="text-muted/80 mt-1.5 text-xs">
          Saved {dateFormat.format(new Date(item.savedAt))}
        </p>

        <div className="border-ivory/10 mt-4 flex flex-wrap items-center gap-x-6 border-t pt-2">
          {mode === "delete" ? (
            <>
              <span className="text-silver text-xs">
                Delete this configuration?
              </span>
              <button
                type="button"
                className={`${action} text-red-200 hover:text-red-100`}
                onClick={() => remove(item.id)}
              >
                Yes, delete it
              </button>
              <button
                ref={keepButton}
                type="button"
                className={action}
                onClick={() => setMode("view")}
              >
                Keep it
              </button>
            </>
          ) : (
            <>
              {href && (
                <Link href={href} className={`${action} text-gold`}>
                  Open in Configurator
                  <ArrowUpRight className="size-3.5" strokeWidth={1.5} />
                </Link>
              )}
              {href && (
                <button
                  type="button"
                  className={action}
                  onClick={() => void copyLink()}
                >
                  {note?.text === "Link copied." ? (
                    <Check className="size-3.5" strokeWidth={1.5} />
                  ) : (
                    <Copy className="size-3.5" strokeWidth={1.5} />
                  )}
                  Copy link
                </button>
              )}
              {mode === "view" && (
                <button
                  ref={renameButton}
                  type="button"
                  aria-label={`Rename “${item.name}”`}
                  className={action}
                  onClick={() => {
                    setName(item.name);
                    setNote(null);
                    setMode("rename");
                  }}
                >
                  <Pencil className="size-3.5" strokeWidth={1.5} />
                  Rename
                </button>
              )}
              <button
                ref={deleteButton}
                type="button"
                aria-label={`Delete “${item.name}”`}
                className={`${action} sm:ml-auto`}
                onClick={() => {
                  setNote(null);
                  setMode("delete");
                }}
              >
                <Trash2 className="size-3.5" strokeWidth={1.5} />
                Delete
              </button>
            </>
          )}
        </div>
        <p
          id={`${fieldId}-note`}
          aria-live="polite"
          className={
            note?.error
              ? "text-xs leading-relaxed text-red-300"
              : "text-muted text-xs leading-relaxed"
          }
        >
          {note?.text}
        </p>
      </div>
    </li>
  );
}

const PAGE = 10;

export function AccountConfigurations({ cars }: { cars: ConfigurableCars }) {
  const hydrated = useHydrated(useConfigurator);
  const saved = useConfigurator((state) => state.saved);
  const [shown, setShown] = useState(PAGE);

  if (!hydrated) return <ListSkeleton rows={2} />;

  if (saved.length === 0) {
    return (
      <div className="mt-10">
        <EmptyState
          icon={<Palette className="size-10" strokeWidth={1} />}
          title="Nothing saved yet"
          action={{ label: "Open Configurator", href: "/configurator" }}
        >
          Open a car in the Configurator, choose its colours, and save the
          result from the Summary step. It is then kept here with your account.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <p aria-live="polite" className="text-muted mt-8 text-sm">
        <span className="text-ivory font-serif text-2xl">{saved.length}</span>{" "}
        saved {saved.length === 1 ? "configuration" : "configurations"}
      </p>

      <ul className="mt-6 space-y-5">
        {saved.slice(0, shown).map((item) => (
          <Row key={item.id} item={item} car={cars[item.vehicleSlug]} />
        ))}
      </ul>

      {saved.length > shown && (
        <div className="mt-10 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShown((count) => count + PAGE)}
          >
            Show More ({saved.length - shown} left)
          </Button>
        </div>
      )}

      <p className="text-muted/80 mt-10 max-w-2xl text-xs leading-relaxed">
        A link opens the Configurator with these choices for whoever follows it.
        It carries the choices only, never anything about your account. The
        colours are AUTOVÉRA demonstration colours, not manufacturer paint
        codes.
      </p>
    </>
  );
}
