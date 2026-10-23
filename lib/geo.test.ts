import { describe, expect, it } from "vitest";

import { distanceKm } from "./geo";

describe("distanceKm", () => {
  it("is 0 from a point to itself", () => {
    const savemore = { lat: 11.246738, lng: 125.001241 };
    expect(distanceKm(savemore, savemore)).toBe(0);
  });

  it("gives about 111.2 km for one degree of latitude", () => {
    expect(
      distanceKm({ lat: 11, lng: 125 }, { lat: 12, lng: 125 }),
    ).toBeCloseTo(111.195, 2);
  });

  it("shrinks a degree of longitude away from the equator", () => {
    // At 60° north, a degree of longitude is half what it is at the equator.
    const atEquator = distanceKm({ lat: 0, lng: 125 }, { lat: 0, lng: 126 });
    const at60 = distanceKm({ lat: 60, lng: 125 }, { lat: 60, lng: 126 });
    expect(at60 / atEquator).toBeCloseTo(0.5, 2);
  });

  it("is the same both ways", () => {
    const nia = { lat: 11.190731, lng: 125.003436 };
    const savemore = { lat: 11.246738, lng: 125.001241 };
    expect(distanceKm(nia, savemore)).toBe(distanceKm(savemore, nia));
  });
});
