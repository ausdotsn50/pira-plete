"use client";

// The map's buttons (board 24, decision 0013): zoom in, zoom out and the
// compass, one dark stack. They work the map through map-view.ts, and show
// only once the map has loaded: without a map they'd do nothing.
import { useSyncExternalStore, type ReactNode } from "react";

import { mapBearing, mapHandle, onMapViewChange } from "./map-view";

type MapControlsProps = {
  /** The icons, rendered on the server: Ionicons add, remove and navigate. */
  zoomInIcon: ReactNode;
  zoomOutIcon: ReactNode;
  compassIcon: ReactNode;
};

const BUTTON =
  "flex size-13 items-center justify-center rounded-pill bg-ink text-on-fill";

export function MapControls({
  zoomInIcon,
  zoomOutIcon,
  compassIcon,
}: MapControlsProps) {
  const handle = useSyncExternalStore(
    onMapViewChange,
    mapHandle,
    () => undefined,
  );
  const bearing = useSyncExternalStore(onMapViewChange, mapBearing, () => 0);
  if (!handle) return null;
  return (
    <div role="group" aria-label="Map controls" className="flex flex-col gap-3">
      <button
        type="button"
        aria-label="Zoom in"
        onClick={handle.zoomIn}
        className={BUTTON}
      >
        {zoomInIcon}
      </button>
      <button
        type="button"
        aria-label="Zoom out"
        onClick={handle.zoomOut}
        className={BUTTON}
      >
        {zoomOutIcon}
      </button>
      {/* Always showing: the arrow points north on screen, turning with the
          map. Ionicons' navigate points up and right, 45° clockwise, so it
          turns back 45° as well. A tap faces the map north again. */}
      <button
        type="button"
        aria-label="Compass: turn the map to face north"
        onClick={handle.faceNorth}
        className={BUTTON}
      >
        <span
          aria-hidden="true"
          className="flex"
          style={{ transform: `rotate(${-45 - bearing}deg)` }}
        >
          {compassIcon}
        </span>
      </button>
    </div>
  );
}
