// The routes map's style for MapLibre (decision 0009): Protomaps' street map
// recoloured from the design tokens (design system README, Maps), with the
// routes drawn on top. The map component reads the token values from the CSS
// variables named in MAP_TOKENS, so globals.css stays the only place a colour
// is written.
import type {
  ExpressionSpecification,
  LayerSpecification,
  StyleSpecification,
} from "@maplibre/maplibre-gl-style-spec";
import { layers, namedFlavor, type Flavor } from "@protomaps/basemaps";

import type { RouteMapData } from "./route-map";

/** The token values the map uses, as CSS colours. */
export type MapColours = {
  /** Land, and every kind of land use (hidden). */
  concrete: string;
  /** Water. */
  bay: string;
  /** Roads, stop fills and the halo around labels. */
  surface: string;
  /** Road edges and boundaries. */
  line: string;
  /** Buildings: a shade darker than the land. */
  lineCard: string;
  /** Street and place names. */
  kerb: string;
  /** The chosen route, stop outlines and stop names. */
  asphalt: string;
};

/** The CSS variable each map colour comes from. */
export const MAP_TOKENS: Record<keyof MapColours, string> = {
  concrete: "--concrete",
  bay: "--bay",
  surface: "--surface",
  line: "--line",
  lineCard: "--line-card",
  kerb: "--kerb",
  asphalt: "--asphalt",
};

/** The street map and its label fonts, in public/ (scripts/extract-tiles.mts). */
export const TILES_PATH = "/map/tacloban.pmtiles";

/**
 * What the tile file covers: Tacloban City's box (west, south, east, north)
 * and zoom 10 upwards (decision 0009). The map can't pan outside the box or
 * zoom out below 10, so it never shows ground the file has no streets for.
 * scripts/extract-tiles.test.ts checks these against the file itself.
 */
export const TILES_BOX: [number, number, number, number] = [
  124.891, 11.175, 125.088, 11.361,
];
export const TILES_MIN_ZOOM = 10;
const GLYPHS_PATH = "/map/fonts/{fontstack}/{range}.pbf";

const ATTRIBUTION =
  '<a href="https://protomaps.com">Protomaps</a> © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>';

// Street map layers that draw icons from a sprite sheet the map doesn't load
// (the app's only icons are Ionicons): one-way arrows, road number shields,
// and shops and other places of interest, which the map leaves out.
const LEFT_OUT = new Set(["roads_oneway", "roads_shields", "pois"]);

// Road surfaces that aren't a tunnel or a bridge.
const ROADS = new Set([
  "other",
  "minor_service",
  "minor_a",
  "minor_b",
  "link",
  "major",
  "highway",
  "pier",
  "runway",
]);
const FONTS = new Set(["regular", "bold", "italic"]);

/** The token for one of the street map's colours, by its name in the flavor. */
function tokenFor(key: string, colours: MapColours): string {
  if (key === "water") return colours.bay;
  if (key.endsWith("_halo")) return colours.surface;
  // city_label, roads_label_minor and the like.
  if (key.includes("_label")) return colours.kerb;
  if (key.includes("casing") || key === "boundaries" || key === "railway") {
    return colours.line;
  }
  if (key === "buildings") return colours.lineCard;
  if (
    ROADS.has(key) ||
    key.startsWith("tunnel_") ||
    key.startsWith("bridges_")
  ) {
    return colours.surface;
  }
  // The land, and every kind of land use: parks, schools, beaches and so on.
  return colours.concrete;
}

/** Protomaps' light flavor with every colour swapped for a token. */
export function tokenFlavor(colours: MapColours): Flavor {
  const light = namedFlavor("light");
  const recoloured = Object.fromEntries(
    Object.entries(light)
      .filter(([key, value]) => typeof value === "string" && !FONTS.has(key))
      .map(([key]) => [key, tokenFor(key, colours)]),
  );
  const landcover = light.landcover && {
    ...light.landcover,
    ...Object.fromEntries(
      Object.keys(light.landcover).map((key) => [key, colours.concrete]),
    ),
  };
  return { ...light, ...recoloured, landcover, pois: undefined };
}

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
 * The whole style: the street map from this site's `origin`, recoloured, with
 * the routes and stops in `data` on top.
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
  const street = layers("protomaps", tokenFlavor(colours), { lang: "en" })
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
    },
    layers: [
      ...street.slice(0, firstLabel),
      route.lines,
      ...street.slice(firstLabel),
      ...route.stops,
    ],
  };
}
