// The trip the map draws. The map lives in the map pages' shared layout, so
// a trip page can't hand it props: the page's MapTrip sets the trip here
// while it shows, and the map reads it (decision 0012). No React here, so it
// can be tested on its own.

/** Longitude, latitude. */
type LngLat = [lng: number, lat: number];

export type ShownTrip = {
  /** The route that rides it, drawn faint under the trip. */
  lptrpNo: number;
  /** The ride along the route's line, from boarding to getting off. */
  stretch: LngLat[];
};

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
