import { create } from "zustand";
import { persist } from "zustand/middleware";

export const MAX_COMPARE = 3;

type CompareState = {
  /** Vehicle ids in the order they were added (at most MAX_COMPARE). */
  ids: string[];
  toggle: (id: string) => void;
  add: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
};

// Comparison list, saved in the browser like the wishlist.
export const useCompare = create<CompareState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) =>
        set((state) => {
          if (state.ids.includes(id)) {
            return { ids: state.ids.filter((item) => item !== id) };
          }
          if (state.ids.length >= MAX_COMPARE) return state;
          return { ids: [...state.ids, id] };
        }),
      add: (id) =>
        set((state) =>
          state.ids.includes(id) || state.ids.length >= MAX_COMPARE
            ? state
            : { ids: [...state.ids, id] },
        ),
      remove: (id) =>
        set((state) => ({ ids: state.ids.filter((item) => item !== id) })),
      clear: () => set({ ids: [] }),
    }),
    { name: "autovera-compare", version: 1, skipHydration: true },
  ),
);
