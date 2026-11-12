import { describe, expect, it, vi } from "vitest";

import {
  choosePicked,
  onPickChange,
  pickedSpot,
  pickRequest,
  requestPick,
  setPickedSpot,
  setPinPoint,
  takePicked,
} from "./map-pick";

const robinsons = { id: "robinsons-south", name: "Robinsons" };

describe("map-pick", () => {
  it("hands the chosen place to the field the search was filling, once", () => {
    requestPick({ field: "to", from: robinsons });
    expect(pickRequest()).toEqual({ field: "to", from: robinsons });
    choosePicked({ id: "savemore", name: "Savemore" });
    expect(takePicked()).toEqual({
      field: "to",
      landmark: { id: "savemore", name: "Savemore" },
    });
    expect(takePicked()).toBeUndefined();
  });

  it("tells listeners when the spot moves, and not when it stays", () => {
    const listener = vi.fn();
    const stop = onPickChange(listener);
    setPickedSpot({ lat: 11.2, lng: 125 });
    setPickedSpot({ lat: 11.2, lng: 125 });
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it("forgets the spot when the pin goes", () => {
    setPinPoint({ x: 195, y: 300 });
    setPickedSpot({ lat: 11.2, lng: 125.01 });
    setPinPoint(undefined);
    expect(pickedSpot()).toBeUndefined();
  });
});
