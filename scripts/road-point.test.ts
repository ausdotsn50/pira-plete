import { describe, expect, it } from "vitest";

import { pointOnRoad, type Position } from "./road-point.mts";

/** A point so many metres east and north of a corner in the city. */
const at = (east: number, north: number): Position => [
  125 + east / (111320 * Math.cos((11.24 * Math.PI) / 180)),
  11.24 + north / 110574,
];
const metres = (km: number) => Math.round(km * 1000);

describe("pointOnRoad", () => {
  // A highway 1 km long going north, and an office 367 m east of its middle.
  const highway = [at(0, 0), at(0, 1000)];

  it("puts the pin on the road beside the place, not on the place", () => {
    const pin = pointOnRoad(highway, at(367, 500));
    expect(pin.position).toEqual([125, Number(at(0, 500)[1].toFixed(6))]);
    expect(metres(pin.km)).toBe(500);
    expect(metres(pin.offKm)).toBe(367);
  });

  it("stops at the end of the road for a place beyond it", () => {
    const pin = pointOnRoad(highway, at(30, 1200));
    expect(metres(pin.km)).toBe(1000);
  });

  // Out along a street 600 m long, a turn, and back on a parallel street 40 m
  // to the east. A shop on the east street is nearer the way back.
  const loop = [at(0, 0), at(0, 600), at(40, 600), at(40, 0)];
  const shop = at(50, 300);

  it("takes the nearest pass when no km is given", () => {
    const pin = pointOnRoad(loop, shop);
    expect(metres(pin.km)).toBe(940);
    expect(metres(pin.offKm)).toBe(10);
  });

  it("takes the pass near the km of the landmark when one is given", () => {
    const pin = pointOnRoad(loop, shop, { km: 0.3, withinKm: 0.2 });
    expect(metres(pin.km)).toBe(300);
    expect(metres(pin.offKm)).toBe(50);
  });

  it("keeps the pin inside the part of the road near the km", () => {
    const pin = pointOnRoad(highway, at(0, 900), { km: 0.5, withinKm: 0.2 });
    expect(metres(pin.km)).toBe(700);
  });
});
