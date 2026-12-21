// What each LPTRP route still needs before it shows in production (ADR
// 0018): one row per route, with its missing parts, the limits it is over and
// by how many km (ADR 0021, ADR 0022), and a warning when its length in the
// route plan is too short to be the whole loop. Reads data/ through
// lib/data.ts, as the app does.
//
//   pnpm data:status
import { register } from "node:module";

register("./lib-imports.mts", import.meta.url);

const { routeRepository } = await import("../lib/data");
const { lengthDifference, MAX_GUIDE_PLAN_DIFFERENCE_KM } =
  await import("../lib/completeness");
const { lineProblems } = await import("../lib/route-line");
const { shortestLoopKm } = await import("../lib/plan-length");

const WORDS = {
  matrix_stops: "stops with km",
  matching_lengths: "a fare guide and a route plan that agree on the length",
  route_line: "a line that passes T8 to T11",
  checked_line: "a line checked by eye (trace again with --checked-by-eye)",
  fare_period: "a fare class and period",
  accepted_pins: "accepted pins",
} as const;

const routes = routeRepository.listRoutes({ includeIncomplete: true });
let complete = 0;
for (const route of routes) {
  const missing = routeRepository.missingParts(route);
  console.log(`${String(route.lptrp_no).padStart(2)} ${route.name}`);
  const loopKm = shortestLoopKm(route, {
    stops: routeRepository.routeStops(route),
    places: routeRepository.places(),
    osmPlaces: routeRepository.osmPlaces().places,
  });
  if (loopKm !== undefined && route.official_length_km < loopKm) {
    console.log(
      `     length: the route plan's ${route.official_length_km} km is too short for the whole loop (at least ${loopKm.toFixed(1)} km)`,
    );
  }
  const difference = lengthDifference(route);
  if (difference && difference.km > 0) {
    const { km, overKm } = difference;
    console.log(
      `     ${overKm === undefined ? "flag" : "stop"}: the fare guide's ${route.circuit_km} km and the route plan's ${route.official_length_km} km are ${km} km apart (${overKm === undefined ? "within" : `${overKm} km over`} the ${MAX_GUIDE_PLAN_DIFFERENCE_KM} km limit)`,
    );
  }
  if (missing.length === 0) {
    complete += 1;
    console.log("     complete: shows in production");
    continue;
  }
  console.log(`     needs ${missing.map((part) => WORDS[part]).join(", ")}`);
  // Why the line fails, when it has one.
  const line = routeRepository.routeLine(route);
  if (missing.includes("route_line") && line) {
    const stops = routeRepository.routeStops(route);
    for (const problem of lineProblems(
      route,
      line,
      stops,
      routeRepository.places(),
    )) {
      console.log(`       ${problem}`);
    }
  }
}
console.log(`\n${complete} of ${routes.length} routes are complete.`);
