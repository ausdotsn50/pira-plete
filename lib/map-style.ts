// The routes map's style for MapLibre (decision 0009): Protomaps' street map
// in its own colour version ("light", Dina's choice, 2026-10-25: green parks,
// blue water, coloured place names), with the chosen route drawn on top in
// our tokens so it stands out. The map component reads those token values
// from the CSS variables named in MAP_TOKENS, so globals.css stays the only
// place one of our colours is written.
import type {
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
  StyleSpecification,
} from "@maplibre/maplibre-gl-style-spec";
import { layers, namedFlavor } from "@protomaps/basemaps";

import type { RouteMapData } from "./route-map";

/** The token values our own layers use, as CSS colours. */
export type MapColours = {
  /** Stop fills, the halo around stop names, the inside of the board ring. */
  surface: string;
  /** The chosen route, the trip's stretch, stop outlines and stop names. */
  asphalt: string;
  /** The ring where you board, like the From marker. */
  civic: string;
  /** The trip's dashed centre line and the dot where you get off. */
  wheel: string;
};

/** The CSS variable each map colour comes from. */
export const MAP_TOKENS: Record<keyof MapColours, string> = {
  surface: "--surface",
  asphalt: "--asphalt",
  civic: "--civic",
  wheel: "--wheel",
};

/** The street map and its label fonts, in public/ (scripts/extract-tiles.mts). */
export const TILES_PATH = "/map/tacloban.pmtiles";

/**
 * What the tile file covers: Tacloban City's box (west, south, east, north),
 * reaching south to Palo and Tanauan so a route can be framed above a tall
 * sheet, and zoom 10 upwards (decision 0009). The map can't pan outside the box or
 * zoom out below 10, so it never shows ground the file has no streets for.
 * scripts/extract-tiles.test.ts checks these against the file itself.
 */
export const TILES_BOX: [number, number, number, number] = [
  124.891, 10.975, 125.088, 11.361,
];
export const TILES_MIN_ZOOM = 10;
const GLYPHS_PATH = "/map/fonts/{fontstack}/{range}.pbf";

const ATTRIBUTION =
  '<a href="https://protomaps.com">Protomaps</a> © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>';

// Street map layers that draw icons from a sprite sheet the map doesn't load
// (the app's only icons are Ionicons): one-way arrows, road number shields,
// and shops and other places of interest, which the map leaves out.
const LEFT_OUT = new Set(["roads_oneway", "roads_shields", "pois"]);

/**
 * The layers that draw a route. They start hidden: the map shows streets only
 * until a route is chosen, then shows that route alone (decision 0010).
 */
export const ROUTE_LAYER_IDS = ["route-lines", "stops", "stop-names"] as const;

/** Filters that keep one route's line, and the stops it passes. */
export function routeFilters(lptrpNo: number) {
  return {
    line: ["==", ["get", "lptrpNo"], lptrpNo] as ExpressionSpecification,
    stops: ["in", `,${lptrpNo},`, ["get", "routes"]] as ExpressionSpecification,
  };
}

/** How much of the route's line shows under a trip: the trip is the point. */
export const ROUTE_UNDER_TRIP_OPACITY = 0.35;

type LngLat = [lng: number, lat: number];

/**
 * A trip for the map's "trip" source: its stretch as a line, and a point
 * where you board and where you get off. No stretch draws nothing.
 */
export function tripFeatures(
  stretch: readonly LngLat[],
): GeoJSON.FeatureCollection {
  const first = stretch[0];
  const last = stretch.at(-1);
  if (!first || !last) return { type: "FeatureCollection", features: [] };
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: [...stretch] },
      },
      {
        type: "Feature",
        properties: { end: "board" },
        geometry: { type: "Point", coordinates: first },
      },
      {
        type: "Feature",
        properties: { end: "getOff" },
        geometry: { type: "Point", coordinates: last },
      },
    ],
  };
}

/**
 * The trip, as the trip boards draw it (decision 0012): the stretch dark and
 * wider than the route, a yellow dashed centre line, a blue ring where you
 * board and a yellow dot where you get off.
 */
function tripLayers(colours: MapColours) {
  const isLine: ExpressionSpecification = [
    "==",
    ["geometry-type"],
    "LineString",
  ];
  const lines: LayerSpecification[] = [
    {
      id: "trip-line",
      type: "line",
      source: "trip",
      filter: isLine,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": colours.asphalt, "line-width": 8 },
    },
    {
      id: "trip-dash",
      type: "line",
      source: "trip",
      filter: isLine,
      layout: { "line-join": "round" },
      paint: {
        "line-color": colours.wheel,
        "line-width": 2,
        "line-dasharray": [2, 2],
      },
    },
  ];
  const ends: LayerSpecification = {
    id: "trip-ends",
    type: "circle",
    source: "trip",
    filter: ["==", ["geometry-type"], "Point"],
    paint: {
      "circle-radius": 8,
      "circle-color": [
        "match",
        ["get", "end"],
        "board",
        colours.surface,
        colours.wheel,
      ],
      "circle-stroke-color": [
        "match",
        ["get", "end"],
        "board",
        colours.civic,
        colours.asphalt,
      ],
      "circle-stroke-width": ["match", ["get", "end"], "board", 4, 2],
    },
  };
  return { lines, ends };
}

/** The chosen route, under the street names, and its stops, over everything. */
function routeLayers(colours: MapColours) {
  const lines: LayerSpecification = {
    id: "route-lines",
    type: "line",
    source: "routes",
    layout: { "line-join": "round", "line-cap": "round", visibility: "none" },
    paint: { "line-color": colours.asphalt, "line-width": 5 },
  };
  const stops: LayerSpecification[] = [
    {
      id: "stops",
      type: "circle",
      source: "stops",
      layout: { visibility: "none" },
      // Full size (H07) from zoom 13, where a whole route fits a phone and its
      // stops are named; smaller when the whole city shows, so they don't
      // pile up on the line.
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 11, 3, 13, 6.5],
        "circle-color": colours.surface,
        "circle-stroke-color": colours.asphalt,
        "circle-stroke-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          11,
          1.5,
          13,
          2.5,
        ],
      },
    },
    {
      id: "stop-names",
      type: "symbol",
      source: "stops",
      minzoom: 13,
      layout: {
        visibility: "none",
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Medium"],
        "text-size": 13,
        "text-variable-anchor": ["left", "right", "top", "bottom"],
        "text-radial-offset": 0.9,
      },
      paint: {
        "text-color": colours.asphalt,
        "text-halo-color": colours.surface,
        "text-halo-width": 1.5,
      },
    },
  ];
  return { lines, stops };
}

/**
 * The whole style: the street map from this site's `origin`, in Protomaps'
 * colour version, with the routes and stops in `data` on top.
 */
export function mapStyle({
  origin,
  colours,
  data,
}: {
  origin: string;
  colours: MapColours;
  data: RouteMapData;
}): StyleSpecification {
  const street = layers("protomaps", namedFlavor("light"), { lang: "en" })
    .filter((layer) => !LEFT_OUT.has(layer.id))
    .map((layer) => {
      // Town dots are icons too, but only below zoom 8, which the map never shows.
      if (layer.type !== "symbol" || !layer.layout) return layer;
      const layout = { ...layer.layout };
      delete layout["icon-image"];
      return { ...layer, layout };
    });
  const firstLabel = street.findIndex((layer) => layer.type === "symbol");
  const route = routeLayers(colours);
  const trip = tripLayers(colours);
  const noTrip: GeoJSONSourceSpecification = {
    type: "geojson",
    data: tripFeatures([]),
  };

  return {
    version: 8,
    glyphs: origin + GLYPHS_PATH,
    sources: {
      protomaps: {
        type: "vector",
        url: `pmtiles://${origin}${TILES_PATH}`,
        attribution: ATTRIBUTION,
      },
      routes: { type: "geojson", data: data.routes },
      stops: { type: "geojson", data: data.stops },
      // Filled by the map while a trip page shows.
      trip: noTrip,
    },
    layers: [
      ...street.slice(0, firstLabel),
      route.lines,
      ...trip.lines,
      ...street.slice(firstLabel),
      ...route.stops,
      trip.ends,
    ],
  };
}
