import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { tripBetween } from "./distance";
import { fare } from "./fare";
import { cheapestFirst, faresDiffer, farePeriods } from "./trip-options";
import { km } from "./types";

// Real fares from the current traditional PUJ table: 5 km is ₱16.00, 2 km
// is ₱14.00. The sorting tests below use route numbers only, with made-up
// ride lengths; the last test rides the real routes 7 and 9.
const priced = (rideKm: number) => {
  const price = fare(
    routeRepository.farePeriods(),
    km(rideKm),
    "traditional_puj",
    "2026-10-26",
  );
  if (!price) throw new Error(`no fare for ${rideKm} km`);
  return price;
};
const option = (lptrpNo: number, rideKm?: number) => ({
  route: { lptrp_no: lptrpNo },
  price: rideKm === undefined ? undefined : priced(rideKm),
});

describe("cheapestFirst", () => {
  it("puts the cheaper ride first", () => {
    const order = cheapestFirst([option(7, 5), option(9, 2)]);
    expect(order.map((o) => o.route.lptrp_no)).toEqual([9, 7]);
    expect(order.map((o) => o.price?.regular)).toEqual([1400, 1600]);
  });

  it("keeps LPTRP order when the fares are the same", () => {
    const order = cheapestFirst([option(9, 5), option(7, 5)]);
    expect(order.map((o) => o.route.lptrp_no)).toEqual([7, 9]);
  });

  it("puts a route with no fare yet last", () => {
    const order = cheapestFirst([option(7), option(9, 5)]);
    expect(order.map((o) => o.route.lptrp_no)).toEqual([9, 7]);
  });
});

describe("faresDiffer", () => {
  it("is true when one route costs less", () => {
    expect(faresDiffer([option(7, 5), option(9, 2)])).toBe(true);
  });

  it("is false when the fares are the same, or only one has a fare", () => {
    expect(faresDiffer([option(7, 5), option(9, 5)])).toBe(false);
    expect(faresDiffer([option(7, 5), option(12)])).toBe(false);
  });
});

// Route 9 is route 7's loop without the NIA stretch, and its own guide gives
// the same km from Robinsons as route 7's, so both serve Robinsons → SaveMore.
describe("a trip two routes serve", () => {
  const places = routeRepository.places();
  // Complete routes only, as production lists them for trips.
  const complete = routeRepository.listRoutes({ includeIncomplete: false });
  const rides = complete.flatMap((route) => {
    if (
      route.circuit_km === undefined ||
      !route.fare_guides.some(
        (guide) => guide.vehicle_class === "traditional_puj",
      )
    ) {
      return [];
    }
    const trip = tripBetween(
      routeRepository.routeStops(route),
      route.circuit_km,
      places,
      "robinsons-south",
      "savemore",
    );
    if (trip?.kind !== "ride") return [];
    const price = fare(
      routeRepository.farePeriods(),
      km(trip.pass.rideKm),
      "traditional_puj",
      "2026-10-26",
    );
    return [{ lptrp_no: route.lptrp_no, rideKm: trip.pass.rideKm, price }];
  });

  it("is ridden by routes 7 and 9, both complete", () => {
    expect(rides.map((ride) => ride.lptrp_no)).toEqual([7, 9]);
  });

  it("is 5 km and ₱16.00 on both, since both guides give the same km", () => {
    expect(rides.map((ride) => ride.rideKm)).toEqual([5, 5]);
    expect(rides.map((ride) => ride.price?.regular)).toEqual([1600, 1600]);
  });
});

// The landmarks of these two routes are all on a whole km, so the exact-km
// rule leaves every fare between them on its printed row.
describe.each([7, 9])("landmark fares on route %i", (lptrpNo) => {
  it("are the printed row of a whole km, for every pair", () => {
    const route = routeRepository
      .listRoutes({ includeIncomplete: false })
      .find((r) => r.lptrp_no === lptrpNo);
    if (
      !route?.circuit_km ||
      !route.fare_guides.some(
        (guide) => guide.vehicle_class === "traditional_puj",
      )
    ) {
      throw new Error(`no complete route ${lptrpNo}`);
    }
    const stops = routeRepository.routeStops(route);
    const ids = [...new Set(stops.map((stop) => stop.place_id))];
    let rides = 0;
    for (const from of ids) {
      for (const to of ids) {
        const trip = tripBetween(
          stops,
          route.circuit_km,
          routeRepository.places(),
          from,
          to,
        );
        if (trip?.kind !== "ride") continue;
        rides++;
        const price = fare(
          routeRepository.farePeriods(),
          trip.pass.rideKm,
          "traditional_puj",
          "2026-12-21",
        );
        const row = price?.period.table.find(
          (printed) => printed.km === trip.pass.rideKm,
        );
        expect(row, `${from} to ${to}`).toBeDefined();
        expect(price, `${from} to ${to}`).toMatchObject({
          regular: row?.regular,
          discounted: row?.discounted,
          calculated: false,
        });
      }
    }
    expect(rides).toBeGreaterThan(0);
  });
});

describe("farePeriods", () => {
  it("names a period once, however many fares it priced", () => {
    const periods = farePeriods([option(7, 5), option(9, 2), option(12)]);
    expect(periods).toHaveLength(1);
    expect(periods[0]?.id).toBe(priced(5).period.id);
  });
});
