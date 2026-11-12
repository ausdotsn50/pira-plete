// The name labels on a trip's two end points. MapLibre keeps each beside its
// point as the map moves; lib/end-labels.ts picks the side, and it picks again
// when the map stops, since what's clear changes with the view.
import { Marker, type Map as MapLibreMap } from "maplibre-gl";

import { placeEndLabels, type Box } from "@/lib/end-labels";
import type { EndLabel, LngLat, MapTrip } from "@/lib/map-style";

/** The floating Back button's corner, with a little room around it. */
const BACK_BUTTON: Box = { left: 0, top: 0, right: 68, bottom: 68 };

/**
 * A label's element. Decorative: the page's heading names the trip for screen
 * readers. Taps go through to the map, so it can still be dragged from here.
 * Filled in ink like the ride's line, so it reads as part of the trip and not
 * as one of the white cards in the sheet below. The name stays on one line, with
 * room for about 19 letters ("Redemptorist Church"), then cuts off with "…".
 */
function labelElement({ role, name }: EndLabel) {
  const element = document.createElement("div");
  element.setAttribute("aria-hidden", "true");
  element.tabIndex = -1;
  element.className =
    "pointer-events-none w-max max-w-40 rounded-field bg-ink px-2.5 py-1";
  const roleLine = document.createElement("div");
  roleLine.className = "caption text-action-subtext";
  roleLine.textContent = role;
  const nameLine = document.createElement("div");
  nameLine.className = "label truncate text-on-fill";
  nameLine.textContent = name;
  element.append(roleLine, nameLine);
  return element;
}

const pathOf = (trip: MapTrip): readonly LngLat[] =>
  trip.kind === "ride" ? trip.stretch : [trip.from, trip.to];

/**
 * Shows a trip's labels on this map. `freeArea` is the part of the map a label
 * may sit in, in the map's own pixels.
 */
export function endLabels(map: MapLibreMap, freeArea: () => Box) {
  let shown: { marker: Marker; element: HTMLElement; at: LngLat }[] = [];
  let path: readonly LngLat[] = [];

  const place = () => {
    if (shown.length === 0) return;
    const sized = shown.map(({ element }) => ({
      width: element.offsetWidth,
      height: element.offsetHeight,
    }));
    const placed = placeEndLabels({
      ends: shown.map(({ at }, index) => ({
        at: map.project(at),
        size: sized[index] ?? { width: 0, height: 0 },
      })),
      line: path.map((point) => map.project(point)),
      area: freeArea(),
      avoid: [BACK_BUTTON],
    });
    shown.forEach(({ marker }, index) => {
      const label = placed[index];
      if (label) marker.setOffset(label.offset);
    });
  };

  const clear = () => {
    for (const { marker } of shown) marker.remove();
    shown = [];
  };

  map.on("moveend", place);

  return {
    /** Replaces the labels with this trip's, if it has any. */
    show(trip: MapTrip | undefined) {
      clear();
      const first = trip && pathOf(trip)[0];
      const last = trip && pathOf(trip).at(-1);
      if (!trip?.highlight || !first || !last) return;
      path = pathOf(trip);
      const { start, finish } = trip.highlight;
      shown = [
        { label: start, at: first },
        { label: finish, at: last },
      ].map(({ label, at }) => {
        const element = labelElement(label);
        const marker = new Marker({ element }).setLngLat(at).addTo(map);
        return { marker, element, at };
      });
      place();
    },
    remove() {
      map.off("moveend", place);
      clear();
    },
  };
}
