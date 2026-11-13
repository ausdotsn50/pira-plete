// Pick on map (UC01, UC05): the pin stays still over the map and the map
// moves under it. The map lives in the map pages' shared layout, so the
// pick page and the map talk through here: the page says where its pin's
// tip is on screen, and the map says which spot is under it. No React here,
// so it can be tested on its own.
import type { LatLng } from "@/lib/geo";
import type { Landmark } from "@/lib/search";

/** Where the pin's tip is, in the window's coordinates; undefined while not picking. */
let pinPoint: { x: number; y: number } | undefined;
let spot: LatLng | undefined;
const listeners = new Set<() => void>();
const tell = () => {
  for (const listener of listeners) listener();
};

/** The pick page's pin is showing with its tip here, or gone (undefined). */
export function setPinPoint(point: { x: number; y: number } | undefined) {
  pinPoint = point;
  if (!point) spot = undefined;
  tell();
}
export const pickPinPoint = () => pinPoint;

/** The map's spot under the pin, as the map moves. */
export function setPickedSpot(next: LatLng | undefined) {
  if (next?.lat === spot?.lat && next?.lng === spot?.lng) return;
  spot = next;
  tell();
}
export const pickedSpot = () => spot;

export function onPickChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Which field the search was filling when "Pick on map" was tapped. */
export type PickRequest = {
  field: "from" | "to";
  from?: Landmark;
  /** The button's words when it isn't setting a field ("Set Home"). */
  action?: string;
};

let request: PickRequest = { field: "from" };
let picked: { field: "from" | "to"; landmark: Landmark } | undefined;

/** Set by the search as it opens Pick on map. */
export function requestPick(next: PickRequest) {
  request = next;
}
export const pickRequest = () => request;

/** The place the commuter chose on the map, for the search to fill in. */
export function choosePicked(landmark: Landmark) {
  picked = { field: request.field, landmark };
}

/** The place chosen on the map, once: the search fills it in and it's gone. */
export function takePicked() {
  const found = picked;
  picked = undefined;
  return found;
}
