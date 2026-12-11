import { create } from "zustand";
import { persist } from "zustand/middleware";
import { clearWishlist, setWishlistItem } from "@/lib/actions/saved";
import { useAccount } from "@/stores/account";

type WishlistState = {
  /** Vehicle ids, newest first. */
  ids: string[];
  /**
   * Whose account this list mirrors: a user id, or null for a list that
   * belongs to this browser only (nobody is signed in).
   */
  owner: string | null;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  /** Replaces the list, for example with the one loaded from an account. */
  replace: (ids: string[], owner: string | null) => void;
};

/*
  The wishlist.

  Signed out, it lives in this browser (localStorage) and nowhere else.
  Signed in, the account in the database is the real list and this is its
  copy: a change shows at once here and is then sent to the account. If the
  account cannot be reached, the change is undone and the visitor is told,
  so the page never claims something was saved when it was not.

  Signing in adds the browser's list to the account; signing out empties the
  copy. Both happen in src/lib/account/sync.ts.
*/
export const useWishlist = create<WishlistState>()(
  persist(
    (set, get) => {
      /** Sends one change to the account, and undoes it here if that fails. */
      async function push(id: string, saved: boolean) {
        const result = await setWishlistItem({ vehicleId: id, saved });
        if (result.ok) return;
        set((state) => ({
          ids: saved
            ? state.ids.filter((item) => item !== id)
            : state.ids.includes(id)
              ? state.ids
              : [id, ...state.ids],
        }));
        useAccount
          .getState()
          .say(`Your wishlist was not changed. ${result.message}`, "error");
      }

      return {
        ids: [],
        owner: null,
        toggle: (id) => {
          const saved = !get().ids.includes(id);
          set((state) => ({
            ids: saved
              ? [id, ...state.ids]
              : state.ids.filter((item) => item !== id),
          }));
          if (get().owner) void push(id, saved);
        },
        remove: (id) => {
          if (!get().ids.includes(id)) return;
          set((state) => ({ ids: state.ids.filter((item) => item !== id) }));
          if (get().owner) void push(id, false);
        },
        clear: () => {
          const before = get().ids;
          set({ ids: [] });
          if (!get().owner) return;
          void clearWishlist().then((result) => {
            if (result.ok) return;
            set({ ids: before });
            useAccount
              .getState()
              .say(`Your wishlist was not cleared. ${result.message}`, "error");
          });
        },
        replace: (ids, owner) => set({ ids, owner }),
      };
    },
    {
      name: "autovera-wishlist",
      version: 2,
      // Older saved data used a different shape; start clean rather than guess.
      migrate: () => ({ ids: [], owner: null }),
      // skipHydration: saved data is loaded after the page appears (see
      // ClientEffects), so the server and browser HTML always match.
      skipHydration: true,
      partialize: (state) => ({ ids: state.ids, owner: state.owner }),
    },
  ),
);
