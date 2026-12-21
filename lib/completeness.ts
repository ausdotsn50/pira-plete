// A route shows in production only when it has all four parts:
//   1. its LPTRP structure (street sequence)
//   2. matrix stops with km
//   3. a route line that passes its checks (T8 to T11, lib/route-line.ts)
//   4. a fare period for its vehicle class
// and no stop at a draft pin: a pin a script placed that nobody has accepted
// by eye yet (ADR 0018), and a line a person has checked by eye: a line the
// router guessed can pass every check and still take the wrong street.
// Part 1 is guaranteed by RouteSchema: a route record can't exist without its
// street sequence. The other three live in other files, so any of them can
// be missing.
import type { Dataset } from "./dataset";
import { lineProblems } from "./route-line";
import type { Route } from "./schema";

export type MissingPart =
  | "matrix_stops"
  | "route_line"
  | "checked_line"
  | "fare_period"
  | "accepted_pins";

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

  const line = dataset.lines.find(
    (candidate) => candidate.properties.lptrp_no === route.lptrp_no,
  );
  if (!line || lineProblems(route, line, stops, dataset.places).length > 0) {
    missing.push("route_line");
  } else if (line.properties.path_confidence === "router_guess") {
    // The line passes its checks, but nobody has looked at it on the map.
    missing.push("checked_line");
  }

  // No fare class yet (no matrix has proven it) means no fare period.
  if (
    route.vehicle_class === undefined ||
    !dataset.fares.some(
      (period) => period.vehicle_class === route.vehicle_class,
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
