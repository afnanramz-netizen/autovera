"use client";

/*
  Lists of saved configurations.

  Saved configurations live in this browser only (see
  src/stores/configurator.ts). Nothing here talks to a server, and the pages
  that use these lists say so.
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
import { useConfigurator } from "@/stores/configurator";
import type { SavedConfiguration } from "@/types";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const action =
  "text-gold hover:text-gold-soft flex h-9 items-center gap-2 text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300";

/** One saved configuration, with its main action and a two-step delete. */
export function SavedConfigurationRow({
  item,
  detail,
  children,
}: {
  item: SavedConfiguration;
  /** What it changes, in one line. */
  detail: string;
  /** The main action: "Load" on the car's page, "Open" in the overview. */
  children: ReactNode;
}) {
  const remove = useConfigurator((state) => state.remove);
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="border-ivory/10 flex items-start justify-between gap-5 border-b py-4">
      <div className="min-w-0">
        <p className="text-ivory truncate text-sm">{item.name}</p>
        <p className="text-muted mt-1 text-xs leading-relaxed">{detail}</p>
        <p className="text-muted/70 mt-1 text-[0.68rem]">
          Saved {dateFormat.format(new Date(item.savedAt))}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-5">
        {confirming ? (
          <>
            <button
              type="button"
              className={action}
              onClick={() => remove(item.id)}
            >
              Delete
            </button>
            <button
              type="button"
              className="text-silver hover:text-ivory flex h-9 items-center text-[0.62rem] font-semibold tracking-[0.18em] uppercase transition-colors duration-300"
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
              className="text-muted hover:text-gold flex size-9 items-center justify-center transition-colors duration-300"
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
  onLoad,
}: {
  slug: string;
  catalogue: ConfiguratorCatalogue;
  onLoad: (item: SavedConfiguration) => void;
}) {
  const saved = useConfigurator((state) => state.saved);
  const mine = saved.filter((item) => item.vehicleSlug === slug);
  if (mine.length === 0) return null;

  return (
    <ul className="border-ivory/10 mt-6 border-t">
      {mine.map((item) => (
        <SavedConfigurationRow
          key={item.id}
          item={item}
          detail={describeSelection(
            catalogue,
            cleanSelection(catalogue, item.selection).selection,
          )}
        >
          <button type="button" className={action} onClick={() => onLoad(item)}>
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
