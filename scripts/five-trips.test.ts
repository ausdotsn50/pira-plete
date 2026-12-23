// The five trips of each route, as rides in the app. What a person compares
// with the screen must be a trip that the app gives a fare for.
import { describe, expect, it } from "vitest";

import { routeRepository } from "../lib/data";
import { stopsOnPass, tripBetween } from "../lib/distance";
import { km } from "../lib/types";
import { checkTrips, FIVE_TRIPS } from "./five-trips.mts";

const places = routeRepository.places();
const periods = routeRepository.farePeriods();
const routes = routeRepository
  .listRoutes({ includeIncomplete: true })
  .map((route) => ({ route, stops: routeRepository.routeStops(route) }))
  .filter(({ stops }) => stops.length > 0);
const dataOf = (lptrpNo: number) =>
  routes.find(({ route }) => route.lptrp_no === lptrpNo)!;

describe("the five trips", () => {
  it("are kept for every route that has landmarks", () => {
    expect(Object.keys(FIVE_TRIPS).map(Number)).toEqual(
      routes.map(({ route }) => route.lptrp_no),
    );
  });

  it.each(routes.map((data) => [data.route.lptrp_no, data] as const))(
    "are the trips that the SOP asks for on route %i",
    (lptrpNo, { route, stops }) => {
      const [under, over, toDowntown, back, through] = FIVE_TRIPS[lptrpNo]!;
      const terminal = stops[0]!.place_id;
      expect(under.km).toBeLessThan(4);
      // Route 8 has no ride over 4 km.
      if (lptrpNo === 8) expect(over.kind).toBe("another pair");
      else expect(over.km).toBeGreaterThan(4);
      expect([toDowntown.from, toDowntown.to]).toEqual([terminal, "savemore"]);
      expect([back.from, back.to]).toEqual(["savemore", terminal]);

      const trip = tripBetween(
        stops,
        route.circuit_km!,
        places,
        through.from,
        through.to,
      )!;
      expect(
        stopsOnPass(stops, trip.pass, route.circuit_km!)
          .slice(1, -1)
          .map((stop) => stop.place_id),
      ).toContain("savemore");
    },
  );

  it.each([8, 10])("use a part km on route %i, as its guide does", (no) => {
    expect(FIVE_TRIPS[no]!.some(({ km }) => !Number.isInteger(km))).toBe(true);
  });
});

describe("checkTrips", () => {
  const tripDate = "2026-09-28";
  const vehicleClass = "traditional_puj" as const;

  it.each(routes.map((data) => [data.route.lptrp_no, data] as const))(
    "finds all five on route %i, at the km written down",
    (_, data) => {
      const { problems, rides } = checkTrips({
        ...data,
        places,
        periods,
        tripDate,
        vehicleClass,
      });
      expect(problems).toEqual([]);
      expect(rides).toHaveLength(5);
    },
  );

  it("gives the km and both fares to compare with the screen", () => {
    const { rides } = checkTrips({
      ...dataOf(10),
      places,
      periods,
      tripDate,
      vehicleClass,
    });
    expect(rides[2]).toEqual({
      kind: "full trip to downtown",
      from: "DZR Airport",
      to: "SaveMore",
      path: "/trip/dzr-airport/savemore/10-traditional",
      km: 8.8,
      regular: 2350,
      discounted: 1900,
    });
  });

  it("finds a trip whose km in the app isn't the one written down", () => {
    const { route, stops } = dataOf(9);
    const moved = stops.map((stop) =>
      stop.place_id === "savemore" ? { ...stop, chainage_km: km(4.5) } : stop,
    );
    expect(
      checkTrips({
        route,
        stops: moved,
        places,
        periods,
        tripDate,
        vehicleClass,
      }).problems,
    ).toContain(
      "Robinsons Place Tacloban to SaveMore is 4.5 km in the app, not 5 km",
    );
  });

  it("finds a trip that the app gives no fare", () => {
    const { route, stops } = dataOf(9);
    const cut = stops.filter((stop) => stop.place_id !== "savemore");
    expect(
      checkTrips({ route, stops: cut, places, periods, tripDate, vehicleClass })
        .problems,
    ).toContain(
      "Robinsons Place Tacloban to SaveMore is not a ride in the app",
    );
  });

  it("finds a route with no trips written down yet", () => {
    const { route, stops } = dataOf(9);
    expect(
      checkTrips({
        route: { ...route, lptrp_no: 14 },
        stops,
        places,
        periods,
        tripDate,
        vehicleClass,
      }).problems,
    ).toEqual(["No five trips are written down in scripts/five-trips.mts"]);
  });
});
