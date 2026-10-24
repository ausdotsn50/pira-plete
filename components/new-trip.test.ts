import { describe, expect, it } from "vitest";

import { requestNewTrip, takeNewTripRequest } from "./new-trip";

describe("new trip request", () => {
  it("is taken once, then cleared", () => {
    expect(takeNewTripRequest()).toBe(false);
    requestNewTrip();
    expect(takeNewTripRequest()).toBe(true);
    expect(takeNewTripRequest()).toBe(false);
  });
});
