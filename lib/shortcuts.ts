// Recent trips and saved places (UC11), kept only on this phone. The rules
// live here, without React or the browser, so they can be tested;
// components/shortcuts-store.ts reads and writes them to localStorage.

/** A trip looked up before, by its two landmarks' ids. */
export type RecentTrip = { from: string; to: string };

/** A landmark the commuter saved under a name of their own, such as "Home". */
export type SavedPlace = { placeId: string; label: string };

export type Shortcuts = {
  recent: readonly RecentTrip[];
  saved: readonly SavedPlace[];
};

/** At most this many recent trips are kept (the UC11 rule). */
export const MAX_RECENT = 5;
/** A saved place's name is kept short, so it fits on one row. */
export const MAX_LABEL = 30;

export const NO_SHORTCUTS: Shortcuts = { recent: [], saved: [] };

const sameTrip = (a: RecentTrip, b: RecentTrip) =>
  a.from === b.from && a.to === b.to;

/** The trip at the top of the recent list, once, keeping at most 5. */
export function addRecent(shortcuts: Shortcuts, trip: RecentTrip): Shortcuts {
  if (trip.from === trip.to) return shortcuts;
  const rest = shortcuts.recent.filter((other) => !sameTrip(other, trip));
  return {
    ...shortcuts,
    recent: [{ from: trip.from, to: trip.to }, ...rest].slice(0, MAX_RECENT),
  };
}

export function removeRecent(
  shortcuts: Shortcuts,
  trip: RecentTrip,
): Shortcuts {
  return {
    ...shortcuts,
    recent: shortcuts.recent.filter((other) => !sameTrip(other, trip)),
  };
}

/** The places in the recent trips, once each, newest first. */
export function recentPlaceIds(recent: readonly RecentTrip[]): string[] {
  return [...new Set(recent.flatMap((trip) => [trip.from, trip.to]))];
}

/**
 * The second line of a saved place: the landmark's name under a name of the
 * commuter's own, or its routes when it was saved under its own name.
 */
export function savedDetail(
  label: string,
  place: { name: string; routes?: readonly string[]; detail?: string },
): string | undefined {
  return label === place.name
    ? (place.detail ?? place.routes?.join(", "))
    : place.name;
}

/** A name as it's saved: spaces tidied and cut to 30 characters. */
export function cleanLabel(label: string): string {
  return label.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL).trim();
}

/**
 * Saves a place under a name. A place is saved once: saving it again
 * renames it. A name is used once too: "Home" moves to the new place.
 * Newest first. An empty name saves nothing.
 */
export function savePlace(shortcuts: Shortcuts, place: SavedPlace): Shortcuts {
  const label = cleanLabel(place.label);
  if (!label) return shortcuts;
  const sameLabel = (other: SavedPlace) =>
    other.label.toLocaleLowerCase() === label.toLocaleLowerCase();
  const rest = shortcuts.saved.filter(
    (other) => other.placeId !== place.placeId && !sameLabel(other),
  );
  return { ...shortcuts, saved: [{ placeId: place.placeId, label }, ...rest] };
}

export function removeSaved(shortcuts: Shortcuts, placeId: string): Shortcuts {
  return {
    ...shortcuts,
    saved: shortcuts.saved.filter((other) => other.placeId !== placeId),
  };
}

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

/**
 * What was stored, read back. Anything that isn't a recent trip or a saved
 * place is dropped, so an old or edited value can't break the search page.
 */
export function parseShortcuts(raw: string | null | undefined): Shortcuts {
  if (!raw) return NO_SHORTCUTS;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return NO_SHORTCUTS;
  }
  if (typeof value !== "object" || value === null) return NO_SHORTCUTS;
  const { recent, saved } = value as Record<string, unknown>;
  let result: Shortcuts = NO_SHORTCUTS;
  if (Array.isArray(saved)) {
    // Oldest first, so savePlace's newest-first order comes out as stored.
    for (const item of [...(saved as unknown[])].reverse()) {
      const { placeId, label } = (item ?? {}) as Record<string, unknown>;
      if (isText(placeId) && isText(label)) {
        result = savePlace(result, { placeId, label });
      }
    }
  }
  if (Array.isArray(recent)) {
    for (const item of [...(recent as unknown[])].reverse()) {
      const { from, to } = (item ?? {}) as Record<string, unknown>;
      if (isText(from) && isText(to)) result = addRecent(result, { from, to });
    }
  }
  return result;
}
