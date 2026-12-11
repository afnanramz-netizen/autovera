import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ConfigSelection, SavedConfiguration } from "@/types";

/** The most configurations kept on one device. The oldest make room. */
export const MAX_SAVED_CONFIGURATIONS = 24;

type ConfiguratorState = {
  /**
   * The configuration in progress for each car, by vehicle slug. It lets a
   * visitor leave the Configurator and find their choices again.
   */
  drafts: Record<string, ConfigSelection>;
  /** Configurations the visitor saved by name, newest first. */
  saved: SavedConfiguration[];
  setDraft: (vehicleSlug: string, selection: ConfigSelection) => void;
  save: (vehicleSlug: string, name: string, selection: ConfigSelection) => void;
  remove: (id: string) => void;
};

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/*
  Configurator choices, kept in the browser (localStorage) for now, like the
  wishlist. Nothing is sent anywhere: a saved configuration exists on this
  device only.

  Later, `save` and `remove` will call Supabase for signed-in customers. The
  components only use the actions below, so they will not need to change.
*/
export const useConfigurator = create<ConfiguratorState>()(
  persist(
    (set) => ({
      drafts: {},
      saved: [],
      setDraft: (vehicleSlug, selection) =>
        set((state) => {
          const drafts = { ...state.drafts };
          // A car left as it came needs no draft.
          if (Object.keys(selection).length === 0) delete drafts[vehicleSlug];
          else drafts[vehicleSlug] = selection;
          return { drafts };
        }),
      save: (vehicleSlug, name, selection) =>
        set((state) => ({
          saved: [
            {
              id: newId(),
              vehicleSlug,
              name,
              selection,
              savedAt: new Date().toISOString(),
            },
            ...state.saved,
          ].slice(0, MAX_SAVED_CONFIGURATIONS),
        })),
      remove: (id) =>
        set((state) => ({
          saved: state.saved.filter((item) => item.id !== id),
        })),
    }),
    {
      name: "autovera-configurator",
      version: 1,
      // skipHydration: saved data is loaded after the page appears (see
      // ClientEffects), so the server and browser HTML always match.
      skipHydration: true,
      partialize: (state) => ({ drafts: state.drafts, saved: state.saved }),
    },
  ),
);
