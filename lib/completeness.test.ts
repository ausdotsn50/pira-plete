// The first check on a route's documents (ADR 0021, ADR 0022): the total of its
// fare guide against its length in the route plan. The km of routes 3, 5 and
// 13 are the ones in their documents; data/ has no guide for them yet.
import { describe, expect, it } from "vitest";

import { lengthDifference, missingParts } from "./completeness";
import { parseDataset } from "./dataset";
import { completeDataset, route7 } from "./test-fixtures";

const withLengths = (circuit_km: number, official_length_km: number) => {
  const dataset = parseDataset({
    ...completeDataset(),
    routes: [{ ...route7, circuit_km, official_length_km }],
  });
  return { route: dataset.routes[0]!, dataset };
};

describe("the fare guide's total against the route plan's length", () => {
  it.each([
    ["route 3", 20.9, 19.2, 1.7],
    ["route 13", 15, 13.22, 1.78],
    ["exactly 2 km, with the guide longer", 16.4, 14.4, 2],
    ["exactly 2 km, with the plan longer", 14.1, 16.1, 2],
  ])("lets %s through", (_, guideKm, planKm, km) => {
    const { route, dataset } = withLengths(guideKm, planKm);
    expect(lengthDifference(route)).toEqual({ km });
    expect(missingParts(route, dataset)).not.toContain("matching_lengths");
  });

  it("stops route 5: 15 km in the guide and 6.96 km in the route plan", () => {
    const { route, dataset } = withLengths(15, 6.96);
    expect(lengthDifference(route)).toEqual({ km: 8.04, overKm: 6.04 });
    expect(missingParts(route, dataset)).toContain("matching_lengths");
  });

  it("stops a route whose only problem is the difference", () => {
    // The line is 14.02 km, so it matches the guide and passes T10.
    const { route, dataset } = withLengths(14, 16.01);
    expect(missingParts(route, dataset)).toEqual(["matching_lengths"]);
  });

  it("has nothing to compare on a route without a fare guide", () => {
    const dataset = parseDataset({
      ...completeDataset(),
      routes: [{ ...route7, circuit_km: undefined }],
      routeStops: [],
    });
    expect(lengthDifference(dataset.routes[0]!)).toBeUndefined();
    expect(missingParts(dataset.routes[0]!, dataset)).not.toContain(
      "matching_lengths",
    );
  });
});
