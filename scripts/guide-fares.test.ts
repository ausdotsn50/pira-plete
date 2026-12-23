import { describe, expect, it } from "vitest";

import { routeRepository } from "../lib/data";
import { km } from "../lib/types";
import {
  airconGuide7,
  guide10,
  guide7,
  guide8,
  guide9,
} from "./fare-guides.fixture";
import { checkGuide, checkPairs, sameLandmarks } from "./guide-fares.mts";

/** A route of data/ and its stops, as the app reads them. */
const dataOf = (lptrpNo: number) => {
  const route = routeRepository
    .listRoutes({ includeIncomplete: true })
    .find((candidate) => candidate.lptrp_no === lptrpNo)!;
  return { route, stops: routeRepository.routeStops(route) };
};

describe("checkGuide", () => {
  it("gives ₱20.75 and ₱16.50 for Airport to SaveMore, 8.8 km, at the 2022 rate", () => {
    const { fares } = checkGuide({ ...dataOf(10), guide: guide10 });
    expect(fares).toContainEqual({
      from: "DZR Airport",
      to: "Savemore",
      km: 8.8,
      regular: 2075,
      discounted: 1650,
    });
  });

  it.each([
    [7, guide7],
    [8, guide8],
    [9, guide9],
    [10, guide10],
  ])("finds nothing wrong with route %i", (lptrpNo, guide) => {
    const result = checkGuide({ ...dataOf(lptrpNo), guide });
    expect(result.problems).toEqual([]);
    expect(result.printErrors).toEqual([]);
  });

  it("finds a wrong km below 4 km, where every fare is the same", () => {
    const { route, stops } = dataOf(9);
    const moved = stops.map((stop) =>
      stop.chainage_km === 2 ? { ...stop, chainage_km: km(2.4) } : stop,
    );
    expect(checkGuide({ route, stops: moved, guide: guide9 }).problems).toEqual(
      [
        "Kalipayan Road (inbound) is at km 2.4 of the route, and at km 2 by the guide",
      ],
    );
  });

  it("finds a wrong km above 4 km, and the fare it changes", () => {
    const { route, stops } = dataOf(7);
    const moved = stops.map((stop) =>
      stop.chainage_km === 6 ? { ...stop, chainage_km: km(5) } : stop,
    );
    expect(checkGuide({ route, stops: moved, guide: guide7 }).problems).toEqual(
      [
        "Sto Niño Church (inbound) is at km 5 of the route, and at km 6 by the guide",
        "NIA to Sto Niño Church, regular: the guide prints ₱15.50, and the printed rate gives ₱13.75 for 5 km",
        "NIA to Sto Niño Church, discounted: the guide prints ₱12.50, and the printed rate gives ₱11.00 for 5 km",
      ],
    );
  });

  it("finds a km in the guide's own direction that differs", () => {
    const { route, stops } = dataOf(8);
    const moved = stops.map((stop) =>
      stop.chainage_km === 4.9 ? { ...stop, printed_km: 2 } : stop,
    );
    expect(checkGuide({ route, stops: moved, guide: guide8 }).problems).toEqual(
      [
        "Quezon Blvd (outbound) is written as km 2 of its direction, and the guide prints km 1",
      ],
    );
  });

  it("finds a wrong total for the loop", () => {
    const { route, stops } = dataOf(8);
    const { problems } = checkGuide({
      route: { ...route, circuit_km: km(6) },
      stops,
      guide: guide8,
    });
    expect(problems).toContain(
      "The loop is 6 km in the data, and 5.9 km by the guide",
    );
  });

  it("finds a landmark that only one of them has", () => {
    const { route, stops } = dataOf(8);
    const renamed = stops.map((stop) =>
      stop.place_id === "plaza-rizal"
        ? { ...stop, place_id: "city-hall" }
        : stop,
    );
    expect(
      checkGuide({ route, stops: renamed, guide: guide8 }).problems,
    ).toEqual([
      "Plaza Rizal (inbound) is in the guide and not in the data",
      "city-hall (inbound) is in the data and not in the guide",
    ]);
  });

  it("finds a guide that doesn't start where the route starts", () => {
    expect(checkGuide({ ...dataOf(8), guide: guide9 }).problems).toEqual([
      "No direction of the guide starts at new-bus-terminal, the start of the route",
    ]);
  });

  it("sets a known print error apart from the problems", () => {
    const result = checkGuide({ ...dataOf(7), guide: airconGuide7 });
    expect(result.problems).toEqual([]);
    expect(result.printErrors).toEqual([
      "Savemore to Robinsons, regular: the guide prints ₱16.20, and the printed rate gives ₱16.25 for 5 km",
    ]);
  });

  it("still finds another wrong fare on the km of a known print error", () => {
    const [outbound, inbound] = airconGuide7.directions;
    const misprinted = {
      ...airconGuide7,
      directions: [
        {
          rows: outbound!.rows.map((row) =>
            row.km === 5 ? { ...row, regular_printed: "16.30" } : row,
          ),
        },
        inbound!,
      ],
    };
    expect(checkGuide({ ...dataOf(7), guide: misprinted }).problems).toEqual([
      "Savemore to Robinsons, regular: the guide prints ₱16.30, and the printed rate gives ₱16.25 for 5 km",
    ]);
  });
});

describe("checkPairs", () => {
  const places = routeRepository.places();
  const periods = routeRepository.farePeriods();
  const tripDate = "2026-09-28";
  const vehicleClass = "traditional_puj" as const;

  it("gives ₱23.50 and ₱19.00 for Airport to SaveMore from 28 September 2026", () => {
    const { rides, problems } = checkPairs({
      ...dataOf(10),
      guide: guide10,
      places,
      periods,
      tripDate,
      vehicleClass,
    });
    expect(problems).toEqual([]);
    expect(rides).toContainEqual({
      from: "DZR Airport",
      to: "SaveMore",
      km: 8.8,
      regular: 2350,
      discounted: 1900,
    });
  });

  it("covers every pair of landmarks, and gives a backward trip no fare", () => {
    const { rides, wrongWay, problems } = checkPairs({
      ...dataOf(8),
      guide: guide8,
      places: [], // Without pins, no trip is backward.
      periods,
      tripDate,
      vehicleClass,
    });
    expect(problems).toEqual([]);
    expect(wrongWay).toBe(0);
    expect(rides).toHaveLength(5 * 4);

    // SaveMore back to Sto Niño Church is a walk, not 13 km round the loop.
    const route7 = checkPairs({
      ...dataOf(7),
      guide: guide7,
      places,
      periods,
      tripDate,
      vehicleClass,
    });
    expect(route7.rides.length + route7.wrongWay).toBe(9 * 8);
    expect(
      route7.rides.filter(
        (ride) => ride.from === "SaveMore" && ride.to === "Santo Niño Parish",
      ),
    ).toEqual([]);
  });

  it("finds a pair whose fare isn't the one for the guide's km", () => {
    const { route, stops } = dataOf(7);
    const moved = stops.map((stop) =>
      stop.chainage_km === 6 ? { ...stop, chainage_km: km(5.5) } : stop,
    );
    const { problems } = checkPairs({
      route,
      stops: moved,
      guide: guide7,
      places,
      periods,
      tripDate,
      vehicleClass,
    });
    expect(problems).toContain(
      "National Irrigation Administration Regional Office VIII to Santo Niño Parish: ₱17.00 and ₱13.50 for 5.5 km, and the guide's 6 km gives ₱18.00 and ₱14.50",
    );
  });

  it("finds a wrong row in the table of the current rate", () => {
    const wrongTable = periods.map((period) => ({
      ...period,
      table: period.table.map((row) =>
        row.km === 7
          ? { ...row, discounted: 1650 as typeof row.discounted }
          : row,
      ),
    }));
    const { problems } = checkPairs({
      ...dataOf(7),
      guide: guide7,
      places,
      periods: wrongTable,
      tripDate,
      vehicleClass,
    });
    expect(problems).toContain(
      "SaveMore to National Irrigation Administration Regional Office VIII: ₱20.00 and ₱16.50 for 7 km, and the guide's 7 km gives ₱20.00 and ₱16.00",
    );
  });

  it("finds a route whose vehicle type has no current rate", () => {
    const { problems } = checkPairs({
      ...dataOf(9),
      guide: guide9,
      places,
      periods: [],
      tripDate,
      vehicleClass,
    });
    expect(problems).toContain(
      "Robinsons Place Tacloban to SaveMore: no rate for 5 km on 2026-09-28",
    );
  });
});

describe("sameLandmarks", () => {
  it("matches two guides of one route, whatever their vehicle types", () => {
    expect(sameLandmarks(guide7, airconGuide7)).toBe(true);
  });

  it("matches one place under two spellings", () => {
    const [toRobinsons, toDowntown] = guide9.directions;
    const respelled = {
      ...guide9,
      directions: [
        {
          rows: toRobinsons!.rows.map((row) =>
            row.landmark === "Robinsons Marasbaras"
              ? { ...row, landmark: "Robinsons" }
              : row,
          ),
        },
        toDowntown!,
      ],
    };
    expect(sameLandmarks(guide9, respelled)).toBe(true);
  });

  it("doesn't match a guide that ends somewhere else", () => {
    expect(sameLandmarks(guide7, guide9)).toBe(false);
  });
});
