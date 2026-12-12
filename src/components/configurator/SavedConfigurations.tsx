"use client";

/*
  Lists of saved configurations.

  Saved configurations are kept with the visitor's account when they are
  signed in, and in this browser when they are not (see
  src/stores/configurator.ts). The pages that use these lists say which.
*/

import Link from "next/link";
import { ArrowUpRight, Trash2 } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import {
  cleanSelection,
  describeSelection,
  selectionToLinkQuery,
  type ConfiguratorCatalogue,
} from "@/lib/configurator/options";
import { cn } from "@/lib/utils";
import { useConfigurator } from "@/stores/configurator";
import type { SavedConfiguration } from "@/types";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const actionShape =
  "flex h-9 items-center gap-2 text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300";
const action = `text-gold hover:text-gold-soft ${actionShape}`;

/*
  The lists are drawn on the site's dark pages and on the Configurator's
  light Summary screen. "tone" picks the colours for each.
*/
type Tone = "dark" | "light";
const TONES = {
  dark: {
    line: "border-ivory/10",
    name: "text-ivory",
    detail: "text-muted",
    date: "text-muted/70",
    action,
    quiet: "text-silver hover:text-ivory",
    icon: "text-muted hover:text-gold",
  },
  light: {
    line: "border-black/10",
    name: "text-ink",
    detail: "text-ink-soft",
    date: "text-ink-soft/80",
    action: `text-gold-deep hover:text-ink ${actionShape}`,
    quiet: "text-ink-soft hover:text-ink",
    icon: "text-ink-soft hover:text-ink",
  },
} as const;

/** One saved configuration, with its main action and a two-step delete. */
export function SavedConfigurationRow({
  item,
  detail,
  tone = "dark",
  children,
}: {
  item: SavedConfiguration;
  /** What it changes, in one line. */
  detail: string;
  tone?: Tone;
  /** The main action: "Load" on the car's page, "Open" in the overview. */
  children: ReactNode;
}) {
  const remove = useConfigurator((state) => state.remove);
  const [confirming, setConfirming] = useState(false);
  const colours = TONES[tone];

  return (
    <li
      className={cn(
        "flex items-start justify-between gap-5 border-b py-4",
        colours.line,
      )}
    >
      <div className="min-w-0">
        <p className={cn("truncate text-sm", colours.name)}>{item.name}</p>
        <p className={cn("mt-1 text-xs leading-relaxed", colours.detail)}>
          {detail}
        </p>
        <p className={cn("mt-1 text-[0.68rem]", colours.date)}>
          Saved {dateFormat.format(new Date(item.savedAt))}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-5">
        {confirming ? (
          <>
            <button
              type="button"
              className={colours.action}
              onClick={() => remove(item.id)}
            >
              Delete
            </button>
            <button
              type="button"
              className={cn(
                "flex h-9 items-center text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300",
                colours.quiet,
              )}
              onClick={() => setConfirming(false)}
            >
              Keep
            </button>
          </>
        ) : (
          <>
            {children}
            <button
              type="button"
              aria-label={`Delete “${item.name}”`}
              title="Delete"
              className={cn(
                "flex size-9 items-center justify-center transition-colors duration-300",
                colours.icon,
              )}
              onClick={() => setConfirming(true)}
            >
              <Trash2 className="size-4" strokeWidth={1.5} />
            </button>
          </>
        )}
      </div>
    </li>
  );
}

/** The configurations saved for one car, on that car's Configurator page. */
export function SavedForVehicle({
  slug,
  catalogue,
  tone = "dark",
  onLoad,
}: {
  slug: string;
  catalogue: ConfiguratorCatalogue;
  tone?: Tone;
  onLoad: (item: SavedConfiguration) => void;
}) {
  const saved = useConfigurator((state) => state.saved);
  const mine = saved.filter((item) => item.vehicleSlug === slug);
  if (mine.length === 0) return null;

  return (
    <ul className={cn("mt-6 border-t", TONES[tone].line)}>
      {mine.map((item) => (
        <SavedConfigurationRow
          key={item.id}
          item={item}
          tone={tone}
          detail={describeSelection(
            catalogue,
            cleanSelection(catalogue, item.selection).selection,
          )}
        >
          <button
            type="button"
            className={TONES[tone].action}
            onClick={() => onLoad(item)}
          >
            Load
          </button>
        </SavedConfigurationRow>
      ))}
    </ul>
  );
}

/** Every saved configuration, for the Configurator's front page. */
export function SavedOverview({
  cars,
}: {
  /** The cars that can be configured, by listing slug. */
  cars: Record<string, { name: string; catalogue: ConfiguratorCatalogue }>;
}) {
  const hydrated = useHydrated(useConfigurator);
  const saved = useConfigurator((state) => state.saved);

  // Until the browser's saved data has loaded, say nothing either way.
  if (!hydrated) return <div className="h-24" aria-hidden />;

  if (saved.length === 0) {
    return (
      <p className="text-muted max-w-xl text-sm leading-relaxed">
        Nothing saved yet. Open a car above, choose its colours, and save the
        result from the Summary step.
      </p>
    );
  }

  return (
    <ul className="border-ivory/10 border-t">
      {saved.map((item) => {
        const car = cars[item.vehicleSlug];
        if (!car) {
          return (
            <SavedConfigurationRow
              key={item.id}
              item={item}
              detail="This car can no longer be configured."
            >
              {null}
            </SavedConfigurationRow>
          );
        }
        const selection = cleanSelection(
          car.catalogue,
          item.selection,
        ).selection;
        return (
          <SavedConfigurationRow
            key={item.id}
            item={item}
            detail={`${car.name} · ${describeSelection(car.catalogue, selection)}`}
          >
            <Link
              href={`/configurator/${item.vehicleSlug}?${selectionToLinkQuery(car.catalogue, selection)}`}
              className={action}
            >
              Open
              <ArrowUpRight className="size-3.5" strokeWidth={1.5} />
            </Link>
          </SavedConfigurationRow>
        );
      })}
    </ul>
  );
}

/** Says where the saved configurations are kept: an account or this browser. */
export function SavedWhere() {
  const hydrated = useHydrated(useConfigurator);
  const inAccount = useConfigurator((state) => state.savedOwner !== null);

  return (
    <p className="text-muted/80 mt-6 max-w-2xl text-xs leading-relaxed">
      {!hydrated ? (
        "\u00a0"
      ) : inAccount ? (
        <>
          Saved with your AUTOVÉRA account, so they are here wherever you sign
          in.{" "}
          <Link
            href="/account/configurations"
            className="text-silver hover:text-gold underline underline-offset-2 transition-colors"
          >
            Rename or manage them in your account
          </Link>
          .
        </>
      ) : (
        <>
          Saved in this browser, on this device only.{" "}
          <Link
            href="/login?next=/configurator"
            className="text-silver hover:text-gold underline underline-offset-2 transition-colors"
          >
            Sign in
          </Link>{" "}
          to keep them with your account instead.
        </>
      )}
    </p>
  );
}
