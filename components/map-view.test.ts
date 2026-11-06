import { describe, expect, it, vi } from "vitest";

import {
  mapBearing,
  mapFailed,
  mapHandle,
  onMapViewChange,
  setBearing,
  setMapFailed,
  setMapHandle,
} from "./map-view";

describe("the map's view, for its controls", () => {
  it("holds the map's handle while it shows, and tells the controls", () => {
    const heard = vi.fn();
    const stop = onMapViewChange(heard);
    const handle = { zoomIn: vi.fn(), zoomOut: vi.fn(), faceNorth: vi.fn() };
    setMapHandle(handle);
    expect(mapHandle()).toBe(handle);
    setMapHandle(undefined);
    expect(mapHandle()).toBeUndefined();
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
  });

  it("tells a page when the map fails, which still loading isn't", () => {
    const heard = vi.fn();
    const stop = onMapViewChange(heard);
    expect(mapHandle()).toBeUndefined();
    expect(mapFailed()).toBe(false);
    setMapFailed();
    expect(mapFailed()).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
  });

  it("tells them when the map turns, and only then", () => {
    const heard = vi.fn();
    const stop = onMapViewChange(heard);
    setBearing(-24);
    setBearing(-24);
    expect(mapBearing()).toBe(-24);
    expect(heard).toHaveBeenCalledTimes(1);
    setBearing(0);
    stop();
  });
});
