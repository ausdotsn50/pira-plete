// The routes map's style for MapLibre (decision 0009): Protomaps' street map
// in its colour version ("light", Dina's choice, 2026-10-25), with its land,
// water and greens in our Bay and sand tokens (decision 0013), and the chosen
// route drawn on top in our tokens so it stands out. The map component reads
// those token values from the CSS variables named in MAP_TOKENS, so
// globals.css stays the only place one of our colours is written.
import type {
  ExpressionSpecification,
  GeoJSONSourceSpecification,
  LayerSpecification,
  StyleSpecification,
} from "@maplibre/maplibre-gl-style-spec";
import { layers, namedFlavor, type Flavor } from "@protomaps/basemaps";

import placeKinds from "./place-kinds.json";
import type { RouteMapData } from "./route-map";

/** The token values our own layers use, as CSS colours. */
export type MapColours = {
  /** Stop fills, the halo around stop names, the inside of the board ring. */
  surface: string;
  /** The chosen route, the trip's stretch, stop outlines and stop names. */
  ink: string;
  /** The ring where you board, like the From marker. */
  action: string;
  /** The trip's dashed centre line and the dot where you get off. */
  accent: string;
  /** The names of the places on the map. */
  muted: string;
  /** The ground: land, and built-up areas. */
  land: string;
  /** The sea, rivers and ponds. */
  water: string;
  /** Parks, woods, grass and fields. */
  park: string;
};

/** The CSS variable each map colour comes from. */
export const MAP_TOKENS: Record<keyof MapColours, string> = {
  surface: "--surface",
  ink: "--ink",
  action: "--action",
  accent: "--accent",
  muted: "--muted",
  land: "--concrete",
  water: "--bay",
  park: "--park",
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
/** Our place icons, built from Ionicons (scripts/build-map-icons.mts). */
const SPRITE_PATH = "/map/places";

const ATTRIBUTION =
  '<a href="https://protomaps.com">Protomaps</a> © <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>';

// Street map layers that draw icons from a sprite sheet the map doesn't load
// (the app's only icons are Ionicons): one-way arrows and road number shields.
// Protomaps' own places are one of these too, and show few kinds of place: a
// pharmacy or a bank never appears. placesLayer draws them all instead.
const LEFT_OUT = new Set(["roads_oneway", "roads_shields", "pois"]);

/** Each kind of place's icon in the sprite, or the plain pin. */
function placeIcon(): ExpressionSpecification {
  return [
    "match",
    ["get", "kind"],
    ...Object.entries(placeKinds.icons).flatMap(([icon, kinds]) => [
      kinds,
      `place-${icon}`,
    ]),
    `place-${placeKinds.default_icon}`,
  ] as unknown as ExpressionSpecification;
}

/**
 * The places on the map, like any map app: a circle with an icon for what it
 * is, its name beside it, and more of them the closer you zoom. The tiles rank
 * each place with min_zoom; this shows them one zoom sooner, since a phone
 * screen is small. Where they crowd, the bigger ones win, and an icon can stay
 * without its name.
 */
function placesLayer(colours: MapColours): LayerSpecification {
  return {
    id: "places",
    type: "symbol",
    source: "protomaps",
    "source-layer": "pois",
    minzoom: 13,
    filter: [
      "all",
      ["has", "name"],
      ["!", ["in", ["get", "kind"], ["literal", placeKinds.not_destinations]]],
      [">=", ["zoom"], ["-", ["get", "min_zoom"], 1]],
    ],
    layout: {
      "symbol-sort-key": ["get", "min_zoom"],
      "icon-image": placeIcon(),
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Regular"],
      "text-size": 12,
      "text-max-width": 8,
      "text-variable-anchor": ["left", "right"],
      "text-radial-offset": 1.1,
      "text-justify": "auto",
      "text-optional": true,
    },
    paint: {
      "text-color": colours.muted,
      "text-halo-color": colours.surface,
      "text-halo-width": 1.5,
    },
  };
}

/**
 * The layers that draw a route. They stay hidden until there's a route to show
 * (decisions 0010 and 0012): a route page shows its route alone, and a trip its
 * ride. Everywhere else, Pick on map included, the map has no route on it.
 */
export const ROUTE_LAYER_IDS = [
  "route-lines",
  "route-arrows",
  "stops",
  "stop-names",
] as const;

/**
 * Filters that keep one route's line, and the stops it passes; only these
 * stops, if `onlyStops` names them.
 */
export function routeFilters(lptrpNo: number, onlyStops?: readonly string[]) {
  const onRoute: ExpressionSpecification = [
    "in",
    `,${lptrpNo},`,
    ["get", "routes"],
  ];
  return {
    line: ["==", ["get", "lptrpNo"], lptrpNo] as ExpressionSpecification,
    stops: onlyStops
      ? ([
          "all",
          onRoute,
          ["in", ["get", "placeId"], ["literal", [...onlyStops]]],
        ] as ExpressionSpecification)
      : onRoute,
  };
}

type StopSize = {
  radius: ExpressionSpecification;
  stroke: ExpressionSpecification | number;
};

/**
 * A stop's size: full size from zoom 13 (H07), where a whole route fits a phone
 * and its stops are named; smaller when the whole city shows, so they don't
 * pile up on the line.
 */
const STOP_SIZE: StopSize = {
  radius: ["interpolate", ["linear"], ["zoom"], 11, 3, 13, 6.5],
  stroke: ["interpolate", ["linear"], ["zoom"], 11, 1.5, 13, 2.5],
};

/** Smaller still under a trip's two ends, which are the point: 12px at most. */
const STOP_SIZE_UNDER_TRIP: StopSize = {
  radius: ["interpolate", ["linear"], ["zoom"], 11, 2.5, 13, 4.5],
  stroke: 1.5,
};

/** The stops' size for a map with or without a trip's ends picked out. */
export const stopSize = (underTrip: boolean) =>
  underTrip ? STOP_SIZE_UNDER_TRIP : STOP_SIZE;

/** How much of the route's line shows under a trip: the trip is the point. */
export const ROUTE_UNDER_TRIP_OPACITY = 0.35;

export type LngLat = [lng: number, lat: number];

/** What the label on a trip's end says: "Board", over "Robinsons". */
export type EndLabel = { role: string; name: string };

/**
 * Picks out a trip's two ends, on a page where the map has to say what the
 * trip is: bigger points with their names, and only the stops on the ride.
 */
export type TripHighlight = {
  start: EndLabel;
  finish: EndLabel;
  /** The places of the stops to keep on the map: the ride's, between its ends. */
  stopIds: string[];
};

/**
 * What a trip page asks the map to draw (decision 0012): a ride along a
 * route's line, or, when the route only goes the other way (decision 0008),
 * the walk between the two places, with no route.
 */
export type MapTrip = (
  | {
      kind: "ride";
      /** The route that rides it, drawn faint under the ride. */
      lptrpNo: number;
      /** The ride along the route's line, from boarding to getting off. */
      stretch: LngLat[];
    }
  | {
      kind: "walk";
      /** The two places' pins: where you are, and where you're going. */
      from: LngLat;
      to: LngLat;
    }
) & { highlight?: TripHighlight };

/**
 * A trip for the map's "trip" source: the ride, or the walk as a straight
 * line, and a point at each end (where you board or start, and where you
 * get off or arrive). No trip draws nothing.
 */
export function tripFeatures(
  trip: MapTrip | undefined,
): GeoJSON.FeatureCollection {
  const path = !trip
    ? []
    : trip.kind === "ride"
      ? trip.stretch
      : [trip.from, trip.to];
  const first = path[0];
  const last = path.at(-1);
  if (!trip || !first || !last) {
    return { type: "FeatureCollection", features: [] };
  }
  const big = trip.highlight ? { big: true } : {};
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { way: trip.kind },
        geometry: { type: "LineString", coordinates: [...path] },
      },
      {
        type: "Feature",
        properties: { end: "board", ...big },
        geometry: { type: "Point", coordinates: first },
      },
      {
        type: "Feature",
        properties: { end: "getOff", ...big },
        geometry: { type: "Point", coordinates: last },
      },
    ],
  };
}

/**
 * The trip, as the trip boards draw it (decision 0012): a ride dark and
 * wider than the route with a coral dashed centre line, or a walk as a
 * dotted line; an action ring at the start and a coral dot at the end, bigger
 * when the trip picks them out (32px and 28px across, from 24px and 20px).
 */
function tripLayers(colours: MapColours) {
  const isWay = (way: MapTrip["kind"]): ExpressionSpecification => [
    "all",
    ["==", ["geometry-type"], "LineString"],
    ["==", ["get", "way"], way],
  ];
  const lines: LayerSpecification[] = [
    {
      id: "trip-line",
      type: "line",
      source: "trip",
      filter: isWay("ride"),
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": colours.ink, "line-width": 8 },
    },
    {
      id: "trip-dash",
      type: "line",
      source: "trip",
      filter: isWay("ride"),
      layout: { "line-join": "round" },
      paint: {
        "line-color": colours.accent,
        "line-width": 2,
        "line-dasharray": [2, 2],
      },
    },
    {
      id: "trip-walk",
      type: "line",
      source: "trip",
      filter: isWay("walk"),
      // Round dots: a zero-length dash with round caps, every 2 widths.
      layout: { "line-cap": "round" },
      paint: {
        "line-color": colours.ink,
        "line-width": 4,
        "line-dasharray": [0, 2],
      },
    },
  ];
  const isBig: ExpressionSpecification = ["==", ["get", "big"], true];
  const isBoard: ExpressionSpecification = ["==", ["get", "end"], "board"];
  const ends: LayerSpecification = {
    id: "trip-ends",
    type: "circle",
    source: "trip",
    filter: ["==", ["geometry-type"], "Point"],
    paint: {
      "circle-radius": ["case", isBig, 11, 8],
      "circle-color": [
        "match",
        ["get", "end"],
        "board",
        colours.surface,
        colours.accent,
      ],
      "circle-stroke-color": [
        "match",
        ["get", "end"],
        "board",
        colours.action,
        colours.ink,
      ],
      "circle-stroke-width": [
        "case",
        isBig,
        ["case", isBoard, 5, 3],
        ["case", isBoard, 4, 2],
      ],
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
    paint: { "line-color": colours.ink, "line-width": 5 },
  };
  // Which way the route runs (UC05): a chevron glyph from the map's own
  // font, placed along the line and turned with it, in the surface colour
  // on the dark line. Lines are traced in the direction of travel.
  const arrows: LayerSpecification = {
    id: "route-arrows",
    type: "symbol",
    source: "routes",
    minzoom: 12,
    layout: {
      visibility: "none",
      "symbol-placement": "line",
      "symbol-spacing": 90,
      "text-field": "\u203A",
      "text-font": ["Noto Sans Medium"],
      "text-size": 22,
      "text-rotation-alignment": "map",
      "text-keep-upright": false,
      "text-allow-overlap": true,
      "text-ignore-placement": true,
    },
    paint: { "text-color": colours.surface },
  };
  const stops: LayerSpecification[] = [
    {
      id: "stops",
      type: "circle",
      source: "stops",
      layout: { visibility: "none" },
      paint: {
        "circle-radius": STOP_SIZE.radius,
        "circle-color": colours.surface,
        "circle-stroke-color": colours.ink,
        "circle-stroke-width": STOP_SIZE.stroke,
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
        "text-color": colours.ink,
        "text-halo-color": colours.surface,
        "text-halo-width": 1.5,
      },
    },
  ];
  return { lines, arrows, stops };
}

/**
 * Protomaps' colour version with our ground, water and greens: sand-coloured
 * land, bay water, one soft green for every kind of park, wood and field.
 * Roads, buildings and place names keep Protomaps' colours.
 */
function baseColours(colours: MapColours): Flavor {
  const light = namedFlavor("light");
  const { land, water, park } = colours;
  return {
    ...light,
    background: land,
    earth: land,
    water,
    park_a: park,
    park_b: park,
    wood_a: park,
    wood_b: park,
    scrub_a: park,
    scrub_b: park,
    landcover: {
      grassland: park,
      farmland: park,
      forest: park,
      scrub: park,
      urban_area: land,
      barren: land,
      glacier: light.landcover?.glacier ?? land,
    },
  };
}

/**
 * The whole style: the street map from this site's `origin`, in Protomaps'
 * colour version with our ground and water, and the routes and stops in
 * `data` on top.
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
  const street = layers("protomaps", baseColours(colours), { lang: "en" })
    .filter((layer) => !LEFT_OUT.has(layer.id))
    .map((layer) => {
      // Town dots are icons too, but only below zoom 8, which the map never shows.
      if (layer.type !== "symbol" || !layer.layout) return layer;
      const layout = { ...layer.layout };
      delete layout["icon-image"];
      return { ...layer, layout };
    });
  const firstLabel = street.findIndex((layer) => layer.type === "symbol");
  // Where Protomaps puts its own places: over road names, under area names.
  const areaNames = street.findIndex((layer) => layer.id === "places_subplace");
  const route = routeLayers(colours);
  const trip = tripLayers(colours);
  const noTrip: GeoJSONSourceSpecification = {
    type: "geojson",
    data: tripFeatures(undefined),
  };

  return {
    version: 8,
    glyphs: origin + GLYPHS_PATH,
    sprite: origin + SPRITE_PATH,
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
      route.arrows,
      ...trip.lines,
      ...street.slice(firstLabel, areaNames),
      placesLayer(colours),
      ...street.slice(areaNames),
      ...route.stops,
      trip.ends,
    ],
  };
}
