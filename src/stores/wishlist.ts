import { create } from "zustand";
import { persist } from "zustand/middleware";

type WishlistState = {
  /** Vehicle ids, newest first. */
  ids: string[];
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
};

/*
  Wishlist kept in the browser (localStorage) for now.
  Later the same three actions will call Supabase for signed-in customers,
  so the components that use this store will not need to change.
*/
export const useWishlist = create<WishlistState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) =>
        set((state) => ({
          ids: state.ids.includes(id)
            ? state.ids.filter((item) => item !== id)
            : [id, ...state.ids],
        })),
      remove: (id) =>
        set((state) => ({ ids: state.ids.filter((item) => item !== id) })),
      clear: () => set({ ids: [] }),
    }),
    {
      name: "autovera-wishlist",
      version: 2,
      // Older saved data used a different shape; start clean rather than guess.
      migrate: () => ({ ids: [] }),
      // skipHydration: saved data is loaded after the page appears (see
      // ClientEffects), so the server and browser HTML always match.
      skipHydration: true,
    },
  ),
);
