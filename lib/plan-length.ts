// Whether a route's length in the route plan can be its whole loop. The plan
// doesn't say if a length is the loop or one way, and some are too short to be
// the loop: route 14's is 15.16 km, and its terminal is 9 km from downtown in a
// straight line. `pnpm data:status` prints those routes.
import { distanceKm, type LatLng } from "./geo";
import type { OsmPlace, Place, Route, RouteStop } from "./schema";
import { km, type Km } from "./types";

// The landmark that stands for downtown, where every fare guide starts.
const DOWNTOWN_ID = "savemore";

type Sources = {
  stops: readonly RouteStop[];
  places: readonly Place[];
  osmPlaces: readonly OsmPlace[];
};

/**
 * The least a route's loop can measure, in km: twice the straight line to its
 * far end and back. Uses the two pinned stops farthest apart, and, for a
 * terminal named after a barangay, the place there nearest to downtown.
 * Undefined when the data places neither.
 */
export function shortestLoopKm(
  route: Pick<Route, "street_sequence">,
  { stops, places, osmPlaces }: Sources,
): Km | undefined {
  const pinOf = (id: string): LatLng | undefined =>
    places.find((place) => place.id === id)?.coords;

  const pins = stops.flatMap((stop) => pinOf(stop.place_id) ?? []);
  const oneWay: number[] = pins.flatMap((a) =>
    pins.map((b) => distanceKm(a, b)),
  );

  const downtown = pinOf(DOWNTOWN_ID);
  // "Camansihay (Knightsridge Subdivision)" is in barangay Camansihay. The
  // plan writes "Sta. Elena" where the map writes "Santa Elena".
  const terminal = route.street_sequence[0]!.replace(/^Sta\. /, "Santa ");
  const there = osmPlaces.filter(
    (place) =>
      place.city === "Tacloban City" &&
      place.barangay !== undefined &&
      `${terminal} `.startsWith(`${place.barangay} `),
  );
  if (downtown && there.length > 0) {
    oneWay.push(Math.min(...there.map((place) => distanceKm(place, downtown))));
  }

  const farthest = Math.max(0, ...oneWay);
  return farthest > 0 ? km(2 * farthest) : undefined;
}
