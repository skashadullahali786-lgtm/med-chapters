"use client";

import { useSyncExternalStore } from "react";

/*
 * Hydration-safe reads of browser-only state (localStorage and media queries).
 *
 * The server and the first client render see the fallback; React then re-renders
 * with the browser value. This replaces "useEffect(() => setState(read()), [])",
 * which renders twice and is flagged by react-hooks/set-state-in-effect.
 *
 * Storage can be unavailable (private mode, blocked site data), so writes are also
 * kept in memory for the current page: the UI keeps working without persistence.
 */

const memory = new Map<string, string | null>();
const listeners = new Set<() => void>();

function subscribeStorage(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function readStoredValue(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStoredValue(key: string, value: string | null) {
  memory.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* Storage is optional. */
  }
  listeners.forEach((listener) => listener());
}

/** Raw string stored under `key`, or null on the server, before hydration, or when absent. */
export function useStoredValue(key: string): string | null {
  return useSyncExternalStore(
    subscribeStorage,
    () => readStoredValue(key),
    () => null,
  );
}

/** Whether `query` matches; `fallback` on the server and during hydration. */
export function useMediaQuery(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (listener) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", listener);
      return () => list.removeEventListener("change", listener);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

/** False on the server and during hydration, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
