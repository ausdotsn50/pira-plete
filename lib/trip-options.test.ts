import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { fare } from "./fare";
import { cheapestFirst, farePeriods } from "./trip-options";
import { km } from "./types";

// Real fares from the current traditional PUJ table: 5 km is ₱16.00, 2 km
// is ₱14.00. Route 9 isn't in data/ yet, so it stands in by number only.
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

describe("farePeriods", () => {
  it("names a period once, however many fares it priced", () => {
    const periods = farePeriods([option(7, 5), option(9, 2), option(12)]);
    expect(periods).toHaveLength(1);
    expect(periods[0]?.id).toBe(priced(5).period.id);
  });
});
