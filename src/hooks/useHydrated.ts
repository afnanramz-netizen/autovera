"use client";

import { useSyncExternalStore } from "react";

type PersistedStore = {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (listener: () => void) => () => void;
  };
};

/*
  True once a saved store (wishlist, compare) has loaded from localStorage.
  Until then components show a neutral or skeleton state. That keeps the
  first browser render identical to the server HTML (no hydration errors)
  and avoids flashing "your wishlist is empty" at someone who has saved cars.
*/
export function useHydrated(store: PersistedStore) {
  return useSyncExternalStore(
    (onChange) => store.persist.onFinishHydration(onChange),
    () => store.persist.hasHydrated(),
    () => false,
  );
}

const noop = () => () => {};

/** False on the server and during hydration, true afterwards. */
export function useIsClient() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}
