import { create } from "zustand";
import { persist } from "zustand/middleware";
import { renameConfiguration } from "@/lib/actions/dashboard";
import { deleteConfiguration, saveConfiguration } from "@/lib/actions/saved";
import { useAccount } from "@/stores/account";
import type { ConfigSelection, SavedConfiguration } from "@/types";

/** The most configurations kept on one device. The oldest make room. */
export const MAX_SAVED_CONFIGURATIONS = 24;

/** What happened when the visitor pressed Save. */
export type SaveOutcome =
  { ok: true; where: "device" | "account" } | { ok: false; message: string };

type ConfiguratorState = {
  /**
   * The configuration in progress for each car, by vehicle slug. It lets a
   * visitor leave the Configurator and find their choices again.
   */
  drafts: Record<string, ConfigSelection>;
  /** Configurations the visitor saved by name, newest first. */
  saved: SavedConfiguration[];
  /**
   * Whose account `saved` mirrors: a user id, or null when the list belongs
   * to this browser only (nobody is signed in).
   */
  savedOwner: string | null;
  setDraft: (vehicleSlug: string, selection: ConfigSelection) => void;
  save: (
    vehicleSlug: string,
    name: string,
    selection: ConfigSelection,
  ) => Promise<SaveOutcome>;
  remove: (id: string) => void;
  /** Gives a saved configuration another name. */
  rename: (id: string, name: string) => Promise<SaveOutcome>;
  /** Replaces the saved list, for example with an account's own. */
  replaceSaved: (saved: SavedConfiguration[], owner: string | null) => void;
};

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/*
  Configurator choices.

  The configuration in progress ("drafts") always stays in this browser.

  Saved configurations depend on who is using the site. Signed out, they
  are kept in this browser (localStorage) and nowhere else. Signed in, they
  are stored with the account in the database and this list is its copy;
  saving waits for the account to answer, so the page only says "saved"
  once it is true.

  Signing in adds the browser's own saved configurations to the account;
  signing out empties the copy. Both happen in src/lib/account/sync.ts.
*/
export const useConfigurator = create<ConfiguratorState>()(
  persist(
    (set, get) => ({
      drafts: {},
      saved: [],
      savedOwner: null,
      setDraft: (vehicleSlug, selection) =>
        set((state) => {
          const drafts = { ...state.drafts };
          // A car left as it came needs no draft.
          if (Object.keys(selection).length === 0) delete drafts[vehicleSlug];
          else drafts[vehicleSlug] = selection;
          return { drafts };
        }),
      save: async (vehicleSlug, name, selection) => {
        if (!get().savedOwner) {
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
          }));
          return { ok: true, where: "device" };
        }

        const result = await saveConfiguration({
          vehicleSlug,
          name,
          selection,
        }).catch(() => null);
        if (!result) {
          return {
            ok: false,
            message: "Your account could not be reached. Nothing was saved.",
          };
        }
        if (!result.ok) return { ok: false, message: result.message };
        set((state) => ({ saved: [result.data, ...state.saved] }));
        return { ok: true, where: "account" };
      },
      remove: (id) => {
        const before = get().saved;
        if (!before.some((item) => item.id === id)) return;
        set({ saved: before.filter((item) => item.id !== id) });
        if (!get().savedOwner) return;
        void deleteConfiguration({ id })
          .catch(() => null)
          .then((result) => {
            if (result?.ok) return;
            set({ saved: before });
            useAccount
              .getState()
              .say(
                `The configuration was not deleted. ${result?.message ?? "Your account could not be reached."}`,
                "error",
              );
          });
      },
      rename: async (id, name) => {
        const item = get().saved.find((entry) => entry.id === id);
        if (!item) {
          return {
            ok: false,
            message: "That configuration is no longer here.",
          };
        }
        const apply = (finalName: string) =>
          set((state) => ({
            saved: state.saved.map((entry) =>
              entry.id === id ? { ...entry, name: finalName } : entry,
            ),
          }));

        if (!get().savedOwner) {
          // One name per car, whatever the capital letters: the same rule
          // the account's database applies.
          const taken = get().saved.some(
            (entry) =>
              entry.id !== id &&
              entry.vehicleSlug === item.vehicleSlug &&
              entry.name.toLowerCase() === name.toLowerCase(),
          );
          if (taken) {
            return {
              ok: false,
              message:
                "You already have a configuration with that name for this car.",
            };
          }
          apply(name);
          return { ok: true, where: "device" };
        }

        // The name changes here only once the account has taken it.
        const result = await renameConfiguration({ id, name }).catch(
          () => null,
        );
        if (!result) {
          return {
            ok: false,
            message: "Your account could not be reached. Nothing was changed.",
          };
        }
        if (!result.ok) return { ok: false, message: result.message };
        apply(result.data.name);
        return { ok: true, where: "account" };
      },
      replaceSaved: (saved, owner) => set({ saved, savedOwner: owner }),
    }),
    {
      name: "autovera-configurator",
      version: 1,
      // skipHydration: saved data is loaded after the page appears (see
      // ClientEffects), so the server and browser HTML always match.
      skipHydration: true,
      partialize: (state) => ({
        drafts: state.drafts,
        saved: state.saved,
        savedOwner: state.savedOwner,
      }),
    },
  ),
);
