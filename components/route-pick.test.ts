import { describe, expect, it } from "vitest";

import { addressFor, pickedRoute } from "./route-pick";

// Robinsons to Savemore: route 7 and route 9 both ride it, 7 first.
const served = [7, 9];

describe("pickedRoute", () => {
  it("shows the cheapest when the address picks none", () => {
    expect(pickedRoute("", served)).toBe(7);
  });

  it("shows the route the address picks", () => {
    expect(pickedRoute("?route=9", served)).toBe(9);
  });

  it("ignores a route that doesn't serve this trip, or isn't a number", () => {
    expect(pickedRoute("?route=12", served)).toBe(7);
    expect(pickedRoute("?route=nine", served)).toBe(7);
  });
});

describe("addressFor", () => {
  const trip = "https://pira-plete.vercel.app/trip/robinsons-south/savemore";

  it("puts a picked route in the address", () => {
    expect(addressFor(trip, 9, served)).toBe(
      "/trip/robinsons-south/savemore?route=9",
    );
  });

  it("leaves the cheapest out, so the plain link stays the same", () => {
    expect(addressFor(`${trip}?route=9`, 7, served)).toBe(
      "/trip/robinsons-south/savemore",
    );
  });
});
