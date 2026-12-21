import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { shortestLoopKm } from "./plan-length";

const loopOf = (lptrpNo: number) => {
  const route = routeRepository
    .listRoutes({ includeIncomplete: true })
    .find((candidate) => candidate.lptrp_no === lptrpNo)!;
  return {
    planKm: route.official_length_km,
    loopKm: shortestLoopKm(route, {
      stops: routeRepository.routeStops(route),
      places: routeRepository.places(),
      osmPlaces: routeRepository.osmPlaces().places,
    }),
  };
};

describe("shortestLoopKm", () => {
  it("shows that route 14's 15.16 km is too short for its loop", () => {
    // No pinned stops: the terminal's barangay, Camansihay, places it.
    const { planKm, loopKm } = loopOf(14);
    expect(planKm).toBe(15.16);
    expect(loopKm).toBeGreaterThan(17);
    expect(loopKm).toBeLessThan(18.5);
  });

  it("fits route 7's 14.22 km, from its pinned stops", () => {
    const { planKm, loopKm } = loopOf(7);
    expect(loopKm).toBeGreaterThan(12);
    expect(loopKm).toBeLessThan(planKm);
  });

  it("says nothing about a route the data doesn't place", () => {
    expect(
      shortestLoopKm(
        { street_sequence: ["Imelda Village", "Imelda Village"] },
        { stops: [], places: [], osmPlaces: [] },
      ),
    ).toBeUndefined();
  });
});
