"use client";

/*
  The 3D Configurator for one car: /configurator/<car>

  The page is two things side by side (stacked on a phone or tablet):
  - the 3D view, which is the Explorer's own view (VehicleExplorer) showing
    the colours and finishes chosen so far, and
  - the options panel (ConfiguratorPanel).

  This component owns what joins them: the visitor's choices.

  Where the choices live:
  - In the Configurator store (src/stores/configurator.ts), which remembers
    them in the browser, one set per car.
  - In the web address, e.g. ?paint=midnight-blue&finish=matte, so the page
    can be shared. A link wins over what the browser remembered.
*/

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ExplorerHeading,
  VehicleExplorer,
  type ExplorerHandle,
  type ExplorerStatus,
  type VehicleExplorerProps,
} from "@/components/explorer/VehicleExplorer";
import { useHydrated } from "@/hooks/useHydrated";
import {
  replaceLocationSearch,
  useLocationSearch,
} from "@/hooks/useLocationSearch";
import {
  appearanceFor,
  cleanSelection,
  sameSelection,
  selectionFromQuery,
  selectionToQuery,
  type ConfigCategory,
  type ConfiguratorCatalogue,
} from "@/lib/configurator/options";
import { useConfigurator } from "@/stores/configurator";
import type { ConfigSelection } from "@/types";
import { ConfiguratorPanel, type PanelTab } from "./ConfiguratorPanel";

type VehicleConfiguratorProps = {
  /** The listing's slug. Choices are remembered per car under this name. */
  slug: string;
  /** What this car's 3D model can change. Built from the vehicle data. */
  catalogue: ConfiguratorCatalogue;
  /** Everything the 3D view needs to show the car. */
  viewer: Pick<
    VehicleExplorerProps,
    | "name"
    | "path"
    | "fileBytes"
    | "interiorViews"
    | "difference"
    | "identity"
    | "wheelLabel"
    | "credit"
    | "listing"
  >;
};

const PAGE_LABEL = "Configurator";

export function VehicleConfigurator({
  slug,
  catalogue,
  viewer,
}: VehicleConfiguratorProps) {
  const hydrated = useHydrated(useConfigurator);
  const remembered = useConfigurator((state) => state.drafts[slug]);
  const search = useLocationSearch();

  const explorer = useRef<ExplorerHandle>(null);
  const [tab, setTab] = useState<PanelTab>(
    catalogue.categories[0]?.id ?? "summary",
  );
  const [status, setStatus] = useState<ExplorerStatus>("loading");

  // What was remembered may be older than today's options: keep what fits.
  const selection = useMemo(
    () => cleanSelection(catalogue, remembered).selection,
    [catalogue, remembered],
  );
  const appearance = useMemo(
    () => appearanceFor(catalogue, selection),
    [catalogue, selection],
  );
  // Options in the opened link that this car does not have.
  const ignoredFromLink = useMemo(
    () => (search ? selectionFromQuery(catalogue, search).ignored : 0),
    [catalogue, search],
  );

  /*
    Keeps the web address and the remembered choices in step.

    It runs before the browser paints, so a shared link opens with its own
    choices at once instead of flashing the previous ones. It reads the
    address and the store directly (not through this component's variables)
    because both can be newer than the last time React drew the page.
  */
  useLayoutEffect(() => {
    if (!hydrated) return;
    const store = useConfigurator;
    const current = () =>
      cleanSelection(catalogue, store.getState().drafts[slug]).selection;
    const writeAddress = () => {
      const inAddress = selectionFromQuery(catalogue, window.location.search);
      if (sameSelection(inAddress.selection, current())) return;
      replaceLocationSearch(
        selectionToQuery(current(), window.location.search),
      );
    };

    const opened = selectionFromQuery(catalogue, window.location.search);
    if (opened.found) {
      // A link wins over what this browser remembered for the car.
      if (!sameSelection(opened.selection, current())) {
        store.getState().setDraft(slug, opened.selection);
      }
    } else {
      writeAddress();
    }
    // From here on, the address follows every change.
    return store.subscribe(writeAddress);
  }, [hydrated, catalogue, slug]);

  /** Points the camera at what a category changes, unless it already is. */
  const lookAt = useCallback((category: ConfigCategory | undefined) => {
    if (!category) return;
    explorer.current?.show(category.camera.go, {
      unlessIn: category.camera.accept,
    });
  }, []);

  const change = useCallback(
    (next: ConfigSelection) => useConfigurator.getState().setDraft(slug, next),
    [slug],
  );

  function openTab(next: PanelTab) {
    setTab(next);
    lookAt(catalogue.categories.find((category) => category.id === next));
  }

  function choose(
    category: ConfigCategory,
    optionId: string,
    choiceId: string,
  ) {
    change(
      cleanSelection(catalogue, { ...selection, [optionId]: choiceId })
        .selection,
    );
    lookAt(category);
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_27rem] xl:grid-cols-[minmax(0,1fr)_30rem]">
      {/* On a phone the 3D view is small: the car's name goes above it. */}
      <header className="px-6 pt-26 pb-5 md:hidden">
        <ExplorerHeading
          name={viewer.name}
          listing={viewer.listing}
          pageLabel={PAGE_LABEL}
          differs={viewer.difference !== null}
          linked
        />
      </header>

      <VehicleExplorer
        {...viewer}
        ref={explorer}
        variant="configurator"
        pageLabel={PAGE_LABEL}
        appearance={appearance}
        onStatus={setStatus}
      />

      <ConfiguratorPanel
        slug={slug}
        catalogue={catalogue}
        // Until the saved choices have loaded, show the car as it came.
        selection={selection}
        ready={hydrated}
        tab={tab}
        onTab={openTab}
        onChoose={choose}
        onReplace={change}
        ignoredFromLink={ignoredFromLink}
        previewStatus={status}
        viewer={viewer}
      />
    </div>
  );
}
