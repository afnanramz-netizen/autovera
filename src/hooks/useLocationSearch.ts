"use client";

import { useSyncExternalStore } from "react";

/*
  The part of the web address after the "?", for example
  "?paint=midnight-blue&finish=matte".

  The Configurator keeps a visitor's choices there, so the address can be
  copied and sent to someone. Changing it with `replaceLocationSearch` does
  not load a new page and does not add a step to the Back button.
*/

const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}

/** The current "?..." of the address, or null while on the server. */
export function useLocationSearch() {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => null,
  );
}

/** Replaces the "?..." of the address. Pass "" to remove it. */
export function replaceLocationSearch(query: string) {
  const { pathname, hash } = window.location;
  window.history.replaceState(
    null,
    "",
    `${pathname}${query ? `?${query}` : ""}${hash}`,
  );
  for (const listener of listeners) listener();
}
