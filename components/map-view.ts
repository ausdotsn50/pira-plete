// What a page's map controls can do to the map, and which way it faces. The
// map lives in the map pages' shared layout and the controls in a page's
// sheet, so MapCanvas puts its handle here once it loads, and MapControls
// reads it. No React here, so it can be tested on its own.

/** What the controls ask of the map. */
export type MapHandle = {
  zoomIn: () => void;
  zoomOut: () => void;
  faceNorth: () => void;
};

let handle: MapHandle | undefined;
let bearing = 0;
let failed = false;
const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};

/** The map's handle while it's showing; undefined before and without it. */
export function setMapHandle(next: MapHandle | undefined) {
  handle = next;
  tell();
}
export const mapHandle = () => handle;

/** The map couldn't start or load, so it won't show on this page load. */
export function setMapFailed() {
  failed = true;
  tell();
}
export const mapFailed = () => failed;

/** Which way the map faces, in whole degrees clockwise from north. */
export function setBearing(next: number) {
  if (next === bearing) return;
  bearing = next;
  tell();
}
export const mapBearing = () => bearing;

/** Hear when the handle, the bearing or a failure changes; returns the way to stop. */
export function onMapViewChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
