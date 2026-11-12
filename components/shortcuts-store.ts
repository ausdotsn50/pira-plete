"use client";

// Recent trips and saved places on this phone (UC11): localStorage behind
// try/catch, so a private window or blocked storage only means an empty
// list. Nothing is sent anywhere.
import { useSyncExternalStore } from "react";

import { NO_SHORTCUTS, parseShortcuts, type Shortcuts } from "@/lib/shortcuts";

const KEY = "pira-plete:shortcuts:v1";
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cached: Shortcuts = NO_SHORTCUTS;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** The stored shortcuts, the same object until they change. */
function snapshot(): Shortcuts {
  const raw = readRaw();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parseShortcuts(raw);
  }
  return cached;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changed them.
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Applies a change and saves it. Returns false when storage is blocked. */
export function updateShortcuts(change: (current: Shortcuts) => Shortcuts) {
  const next = change(snapshot());
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  for (const listener of listeners) listener();
  return true;
}

/**
 * The shortcuts on this phone. The server and the first render see none, so
 * the page never depends on storage to show.
 */
export function useShortcuts(): Shortcuts {
  return useSyncExternalStore(subscribe, snapshot, () => NO_SHORTCUTS);
}
