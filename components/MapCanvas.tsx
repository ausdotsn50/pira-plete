"use client";

// The map itself: MapLibre drawing our tile file in the token colours, with
// the chosen route on top. Loaded only in the browser, through MapLoader. It lives
// in the map pages' shared layout, so it stays loaded from page to page and
// re-frames the routes above whichever sheet the page shows.
import "maplibre-gl/dist/maplibre-gl.css";

import {
  addProtocol,
  AttributionControl,
  Map as MapLibreMap,
  setWorkerUrl,
  type LngLatBoundsLike,
  type PaddingOptions,
} from "maplibre-gl";
import { usePathname } from "next/navigation";
import { Protocol } from "pmtiles";
import { useEffect, useRef } from "react";

import {
  mapStyle,
  ROUTE_LAYER_IDS,
  routeFilters,
  TILES_BOX,
  TILES_MIN_ZOOM,
} from "@/lib/map-style";
import type { RouteMapData } from "@/lib/route-map";

import { chosenRoute, readMapColours } from "./map-loading";

// Once per page load. pmtiles:// URLs read tiles out of our one file with
// range requests; the worker comes from public/ (scripts/copy-map-worker.mts).
const protocol = new Protocol();
addProtocol("pmtiles", protocol.tile);
setWorkerUrl("/map/maplibre-gl-worker.mjs");

/**
 * The sheet the page shows (the element marked data-map-sheet). Next.js
 * keeps recent pages in the document, hidden, so a page left earlier still
 * has its sheet there: only the one with a box on screen counts.
 */
function shownSheet(): Element | undefined {
  return [...document.querySelectorAll("[data-map-sheet]")].find(
    (sheet) => sheet.getClientRects().length > 0,
  );
}

/**
 * Room around the routes: under the floating buttons at the top, and above
 * the sheet the page shows and any button floating on its edge, like the
 * home's "Browse routes".
 */
function padding(map: MapLibreMap): PaddingOptions {
  const frame = map.getContainer().getBoundingClientRect();
  const sheet = shownSheet();
  // A tall sheet is a list, not a view of the map: frame as if it were the
  // home's small sheet, so a fresh load still shows the city at the top.
  const covered = !sheet
    ? 0
    : tallSheet()
      ? frame.height * 0.2
      : Math.max(frame.bottom - sheet.getBoundingClientRect().top, 0);
  // A tall sheet leaves little map: keep at least 120px for the routes, or
  // the routes can't fit and MapLibre leaves the view wherever it was.
  const top = 72;
  const bottom = Math.min(covered + 72, frame.height - top - 120);
  return { top, right: 24, bottom: Math.max(bottom, 0), left: 24 };
}

/** Whether the page's sheet is a tall list (the routes list). */
function tallSheet(): boolean {
  return shownSheet()?.getAttribute("data-map-sheet") === "tall";
}

/** What the map frames: the chosen route, or the area all routes cover. */
function framed(
  data: RouteMapData,
  chosen: number | undefined,
): LngLatBoundsLike | undefined {
  const line = data.routes.features.find(
    (feature) => feature.properties.lptrpNo === chosen,
  );
  if (!line) return data.bounds;
  const lngs = line.geometry.coordinates.map(([lng]) => lng);
  const lats = line.geometry.coordinates.map(([, lat]) => lat);
  return [
    Math.min(...lngs),
    Math.min(...lats),
    Math.max(...lngs),
    Math.max(...lats),
  ];
}

/** Streets only, or the chosen route's line and stops alone (decision 0010). */
function showRoute(map: MapLibreMap, chosen: number | undefined) {
  for (const id of ROUTE_LAYER_IDS) {
    map.setLayoutProperty(id, "visibility", chosen ? "visible" : "none");
  }
  if (!chosen) return;
  const filters = routeFilters(chosen);
  map.setFilter("route-lines", filters.line);
  map.setFilter("stops", filters.stops);
  map.setFilter("stop-names", filters.stops);
}

type MapCanvasProps = {
  data: RouteMapData;
  /** Called if the map can't start or its street map doesn't load. */
  onError: () => void;
};

export default function MapCanvas({ data, onError }: MapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  // Set once the style has loaded: only then can layers be shown or hidden.
  const readyRef = useRef(false);
  const chosen = chosenRoute(usePathname());
  const chosenRef = useRef(chosen);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const origin = window.location.origin;
    const styles = getComputedStyle(document.documentElement);

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: element,
        style: mapStyle({
          origin,
          colours: readMapColours((variable) =>
            styles.getPropertyValue(variable),
          ),
          data,
        }),
        attributionControl: false,
        // Only where the tile file has streets (decision 0009): no panning
        // past Tacloban City, no zooming out to blank ground.
        maxBounds: TILES_BOX,
        minZoom: TILES_MIN_ZOOM,
        // North stays up, like the lists in the sheets.
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      // No WebGL, for one.
      onError();
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new AttributionControl({ compact: false }), "top-right");
    const first = framed(data, chosenRef.current) ?? TILES_BOX;
    map.fitBounds(first, { padding: padding(map), animate: false });

    // Until the first draw, any error means there's no usable map.
    let loaded = false;
    map.once("load", () => {
      loaded = true;
      readyRef.current = true;
      showRoute(map, chosenRef.current);
    });
    map.on("error", () => {
      if (!loaded) onError();
    });

    return () => {
      readyRef.current = false;
      mapRef.current = null;
      map.remove();
    };
  }, [data, onError]);

  // A new page: show its route, if it has one, and frame it above the sheet.
  useEffect(() => {
    chosenRef.current = chosen;
    const map = mapRef.current;
    if (!map) return;
    if (readyRef.current) showRoute(map, chosen);
    // A list sheet with no route chosen: nothing new to show, so the view
    // stays where it was (the home's) as the list rises over it.
    if (!chosen && tallSheet()) return;
    const bounds = framed(data, chosen);
    if (!bounds) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.fitBounds(bounds, { padding: padding(map), duration: still ? 0 : 400 });
  }, [chosen, data]);

  // maplibre-gl.css makes the map's own element position: relative, so it
  // fills a frame that's positioned here instead.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="size-full" />
    </div>
  );
}
