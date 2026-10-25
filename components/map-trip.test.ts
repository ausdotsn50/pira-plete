import { describe, expect, it, vi } from "vitest";

import { onTripChange, showTrip, shownTrip } from "./map-trip";

describe("the trip on the map", () => {
  const robinsonsToSavemore = {
    kind: "ride" as const,
    lptrpNo: 7,
    stretch: [
      [125.0016, 11.2213],
      [125.0052, 11.2381],
    ] as [number, number][],
  };

  it("holds the trip a page shows, and tells the map", () => {
    const heard = vi.fn();
    const stop = onTripChange(heard);
    showTrip(robinsonsToSavemore);
    expect(shownTrip()).toBe(robinsonsToSavemore);
    showTrip(undefined);
    expect(shownTrip()).toBeUndefined();
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    showTrip(robinsonsToSavemore);
    expect(heard).toHaveBeenCalledTimes(2);
    showTrip(undefined);
  });
});
