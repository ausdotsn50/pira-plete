// The trip the map draws. The map lives in the map pages' shared layout, so
// a trip page can't hand it props: the page's MapTrip sets the trip here
// while it shows, and the map reads it (decision 0012). No React here, so it
// can be tested on its own.

import type { MapTrip } from "@/lib/map-style";

/** A ride along a route, or the walk for a wrong-way trip. */
export type ShownTrip = MapTrip;
/** A ride along a route: what each card of a route picker draws. */
export type ShownRide = Extract<MapTrip, { kind: "ride" }>;

let shown: ShownTrip | undefined;
const listeners = new Set<() => void>();

/** Draw this trip, or none. */
export function showTrip(trip: ShownTrip | undefined) {
  shown = trip;
  for (const listener of listeners) listener();
}

/** The trip being drawn, if any. */
export const shownTrip = () => shown;

/** Hear when the trip changes; returns the way to stop. */
export function onTripChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
