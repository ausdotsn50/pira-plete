// A route shows in production only when it has all four parts:
//   1. its route plan structure (LPTRP street sequence)
//   2. fare guide stops with km
//   3. a route line that passes its checks (T8 to T11, lib/route-line.ts)
//   4. a fare period for the vehicle type of one of its fare guides
// and a fare guide total within 2 km of the route plan's length (ADR 0022),
// and no stop at a draft pin: a pin a script placed that nobody has accepted
// by eye yet (ADR 0018), and a line a person has checked by eye: a line the
// router guessed can pass every check and still take the wrong street.
// Part 1 is guaranteed by RouteSchema: a route record can't exist without its
// street sequence. The other three live in other files, so any of them can
// be missing.
import type { Dataset } from "./dataset";
import { kmOverLimit, lineProblems, toMetre } from "./route-line";
import type { Route } from "./schema";
import { km, type Km } from "./types";

/** How far the fare guide's total may be from the route plan's length. */
export const MAX_GUIDE_PLAN_DIFFERENCE_KM = km(2);

export type MissingPart =
  | "matrix_stops"
  | "matching_lengths"
  | "route_line"
  | "checked_line"
  | "fare_period"
  | "accepted_pins";

/**
 * How far apart the fare guide's total and the route plan's length are, with
 * `overKm` when that is over the limit and stops the route. A difference
 * within the limit is only a flag on the route, which scripts/build-routes.mts
 * writes. Undefined when the route has no fare guide in data/.
 */
export function lengthDifference(
  route: Pick<Route, "circuit_km" | "official_length_km">,
): { km: Km; overKm?: Km } | undefined {
  if (route.circuit_km === undefined) return undefined;
  const difference = toMetre(
    Math.abs(route.circuit_km - route.official_length_km),
  );
  const overKm = kmOverLimit(difference, MAX_GUIDE_PLAN_DIFFERENCE_KM);
  return overKm === undefined ? { km: difference } : { km: difference, overKm };
}

/** What a route still needs before it can show in production. Empty when it's complete. */
export function missingParts(route: Route, dataset: Dataset): MissingPart[] {
  const missing: MissingPart[] = [];

  const stops = dataset.routeStops.filter(
    (stop) => stop.lptrp_no === route.lptrp_no,
  );
  // A trip needs two stops, and the circuit to measure between them.
  if (route.circuit_km === undefined || stops.length < 2) {
    missing.push("matrix_stops");
  }

  if (lengthDifference(route)?.overKm !== undefined) {
    missing.push("matching_lengths");
  }

  const line = dataset.lines.find(
    (candidate) => candidate.properties.lptrp_no === route.lptrp_no,
  );
  if (!line || lineProblems(route, line, stops, dataset.places).length > 0) {
    missing.push("route_line");
  } else if (line.properties.path_confidence === "router_guess") {
    // The line passes its checks, but nobody has looked at it on the map.
    missing.push("checked_line");
  }

  // A trip option needs a fare guide and a rate for the same vehicle type
  // (ADR 0017). One such type is enough for the route to show.
  if (
    !route.fare_guides.some((guide) =>
      dataset.fares.some(
        (period) => period.vehicle_class === guide.vehicle_class,
      ),
    )
  ) {
    missing.push("fare_period");
  }

  const drafted = stops.some(
    (stop) =>
      dataset.places.find((place) => place.id === stop.place_id)?.coords
        ?.source === "draft",
  );
  if (drafted) missing.push("accepted_pins");

  return missing;
}

export const isComplete = (route: Route, dataset: Dataset): boolean =>
  missingParts(route, dataset).length === 0;
