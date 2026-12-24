// Every LPTRP route's status, as data/ gives it today: what each route still
// needs before it shows in production (ADR 0018). A data
// rebuild that changes any route's status fails here, so a route never drops
// out of production, or gets into it, without someone meaning it. When a
// route's work is done, update its row in the same change.
// `pnpm data:status` prints the same parts, with the limits each route is over.
import { describe, expect, it } from "vitest";

import { lengthDifference, type MissingPart } from "./completeness";
import { routeRepository } from "./data";

const NOTHING_YET: MissingPart[] = [
  "matrix_stops",
  "route_line",
  "fare_period",
];

const EXPECTED: Record<number, MissingPart[]> = {
  1: NOTHING_YET,
  2: NOTHING_YET,
  3: NOTHING_YET,
  4: NOTHING_YET,
  5: NOTHING_YET,
  6: NOTHING_YET,
  7: [],
  // Routes 8 and 10 come from their fare guides (ADR 0017). Route 8's line
  // passes T8 to T11 and waits for a check by eye. Route 10 has draft pins
  // and a line that still fails T8 to T11.
  8: ["checked_line"],
  9: [],
  10: ["route_line", "accepted_pins"],
  11: NOTHING_YET,
  12: NOTHING_YET,
  13: NOTHING_YET,
  14: NOTHING_YET,
  15: NOTHING_YET,
  16: NOTHING_YET,
  17: NOTHING_YET,
  18: NOTHING_YET,
  19: NOTHING_YET,
  20: NOTHING_YET,
};

describe("every route's status", () => {
  const routes = routeRepository.listRoutes({ includeIncomplete: true });

  it("lists all 20 LPTRP routes", () => {
    expect(routes.map((route) => route.lptrp_no)).toEqual(
      Object.keys(EXPECTED).map(Number),
    );
  });

  it.each(routes.map((route) => [route.lptrp_no, route] as const))(
    "route %i still needs what it did",
    (lptrpNo, route) => {
      expect(routeRepository.missingParts(route)).toEqual(EXPECTED[lptrpNo]);
    },
  );

  // A difference within 2 km doesn't stop a route, but it is never silent.
  const differing = routes.flatMap((route) => {
    const difference = lengthDifference(route);
    return difference && difference.km > 0
      ? [[route.lptrp_no, route] as const]
      : [];
  });

  it.each(differing)(
    "route %i has a flag with both of its lengths",
    (_, route) => {
      const both = [route.circuit_km, route.official_length_km];
      expect(
        route.flags.filter((flag) =>
          both.every((length) => flag.includes(` ${length} km`)),
        ),
      ).toHaveLength(1);
    },
  );
});
