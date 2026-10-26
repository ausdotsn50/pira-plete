"use client";

// The map itself: MapLibre drawing our tile file in the token colours, with
// the chosen route on top, and on a trip page the trip. Loaded only in the
// browser, through MapLoader. It lives in the map pages' shared layout, so it
// stays loaded from page to page and re-frames above whichever sheet the
// page shows.
import "maplibre-gl/dist/maplibre-gl.css";

import {
  addProtocol,
  AttributionControl,
  Map as MapLibreMap,
  setWorkerUrl,
  type GeoJSONSource,
  type LngLatBoundsLike,
  type PaddingOptions,
} from "maplibre-gl";
import { usePathname } from "next/navigation";
import { Protocol } from "pmtiles";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  mapStyle,
  ROUTE_LAYER_IDS,
  ROUTE_UNDER_TRIP_OPACITY,
  routeFilters,
  TILES_BOX,
  TILES_MIN_ZOOM,
  tripFeatures,
} from "@/lib/map-style";
import type { RouteMapData } from "@/lib/route-map";

import { chosenRoute, readMapColours } from "./map-loading";
import { onTripChange, shownTrip, type ShownTrip } from "./map-trip";

// Once per page load. pmtiles:// URLs read tiles out of our one file with
// range requests; the worker comes from public/ (scripts/copy-map-worker.mts).
const protocol = new Protocol();
addProtocol("pmtiles", protocol.tile);
setWorkerUrl("/map/maplibre-gl-worker.mjs");

/**
 * The closest the map frames anything: a short walk (Corner Sto Niño St to
 * Sto Niño Church is under half a km) still shows the streets around it.
 */
const FRAME_MAX_ZOOM = 16;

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
  // 40px at the sides: a trip's end markers stay clear of the screen edge.
  return { top, right: 40, bottom: Math.max(bottom, 0), left: 40 };
}

/** Whether the page's sheet is a tall list (the routes list). */
function tallSheet(): boolean {
  return shownSheet()?.getAttribute("data-map-sheet") === "tall";
}

/** The box around some points, west, south, east, north. */
function boxAround(points: readonly [number, number][]): LngLatBoundsLike {
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [
    Math.min(...lngs),
    Math.min(...lats),
    Math.max(...lngs),
    Math.max(...lats),
  ];
}

/**
 * What the map frames: the trip's ride, or else the chosen route, or else
 * the area all routes cover.
 */
function framed(
  data: RouteMapData,
  chosen: number | undefined,
  trip: ShownTrip | undefined,
): LngLatBoundsLike | undefined {
  if (trip?.kind === "ride" && trip.stretch.length > 0) {
    return boxAround(trip.stretch);
  }
  if (trip?.kind === "walk") return boxAround([trip.from, trip.to]);
  const line = data.routes.features.find(
    (feature) => feature.properties.lptrpNo === chosen,
  );
  return line ? boxAround(line.geometry.coordinates) : data.bounds;
}

/**
 * Streets only, or the chosen route's line and stops alone (decision 0010).
 * With a ride, the ride on top and the route faint under it; with a walk,
 * the walk alone (0012).
 */
function showRoute(
  map: MapLibreMap,
  chosen: number | undefined,
  trip: ShownTrip | undefined,
) {
  // The map redraws once the new data is in; nothing here waits for it.
  void (map.getSource("trip") as GeoJSONSource | undefined)?.setData(
    tripFeatures(trip),
  );
  map.setPaintProperty(
    "route-lines",
    "line-opacity",
    trip?.kind === "ride" ? ROUTE_UNDER_TRIP_OPACITY : 1,
  );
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
  /** The compass's arrow, rendered on the server (Ionicons `navigate`). */
  compassIcon: ReactNode;
};

export default function MapCanvas({
  data,
  onError,
  compassIcon,
}: MapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  // Set once the style has loaded: only then can layers be shown or hidden.
  const readyRef = useRef(false);
  // A trip page sets its trip in map-trip.ts; a route page names its route
  // in the address.
  const trip = useSyncExternalStore(onTripChange, shownTrip, () => undefined);
  const pathRoute = chosenRoute(usePathname());
  // A walk draws no route (decision 0008: never the loop's full circuit).
  const chosen =
    trip?.kind === "ride"
      ? trip.lptrpNo
      : trip?.kind === "walk"
        ? undefined
        : pathRoute;
  const shownRef = useRef({ chosen, trip });
  // Which way the map is turned, in whole degrees clockwise from north.
  const [bearing, setBearing] = useState(0);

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
        // Two fingers turn the map (the compass turns it back); a mouse
        // doesn't, and the map never tilts.
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      // No WebGL, for one.
      onError();
      return;
    }
    mapRef.current = map;
    map.touchPitch.disable();
    map.on("rotate", () => setBearing(Math.round(map.getBearing())));
    map.addControl(new AttributionControl({ compact: false }), "top-right");
    const first =
      framed(data, shownRef.current.chosen, shownRef.current.trip) ?? TILES_BOX;
    map.fitBounds(first, {
      padding: padding(map),
      maxZoom: FRAME_MAX_ZOOM,
      animate: false,
    });

    // Until the first draw, any error means there's no usable map.
    let loaded = false;
    map.once("load", () => {
      loaded = true;
      readyRef.current = true;
      showRoute(map, shownRef.current.chosen, shownRef.current.trip);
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

  // A new page or trip: show its route and trip, if it has them, and frame
  // them above the sheet.
  useEffect(() => {
    shownRef.current = { chosen, trip };
    const map = mapRef.current;
    if (!map) return;
    if (readyRef.current) showRoute(map, chosen, trip);
    // A list sheet with no route chosen: nothing new to show, so the view
    // stays where it was (the home's) as the list rises over it.
    if (!chosen && tallSheet()) return;
    const bounds = framed(data, chosen, trip);
    if (!bounds) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.fitBounds(bounds, {
      padding: padding(map),
      maxZoom: FRAME_MAX_ZOOM,
      duration: still ? 0 : 400,
    });
  }, [chosen, trip, data]);

  // maplibre-gl.css makes the map's own element position: relative, so it
  // fills a frame that's positioned here instead.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="size-full" />
      {/* Only while the map is turned, like most map apps: top right, under
          the credits, across from the Back button. */}
      {bearing !== 0 && (
        <button
          type="button"
          aria-label="Turn the map to face north"
          onClick={() => {
            const still = window.matchMedia(
              "(prefers-reduced-motion: reduce)",
            ).matches;
            mapRef.current?.easeTo({ bearing: 0, duration: still ? 0 : 300 });
          }}
          className="absolute top-12 right-4 z-10 flex size-tap items-center justify-center rounded-pill border border-line bg-surface"
        >
          {/* The arrow points north on screen. Ionicons' navigate points up
              and right, 45° clockwise, so it turns back 45° as well. */}
          <span
            aria-hidden="true"
            className="flex"
            style={{ transform: `rotate(${-45 - bearing}deg)` }}
          >
            {compassIcon}
          </span>
        </button>
      )}
    </div>
  );
}
