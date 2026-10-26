import { namedFlavor } from "@protomaps/basemaps";
import { describe, expect, it } from "vitest";

import {
  mapStyle,
  ROUTE_LAYER_IDS,
  routeFilters,
  tripFeatures,
  type MapColours,
} from "./map-style";
import type { RouteMapData } from "./route-map";

// The token values from app/globals.css.
const colours: MapColours = {
  surface: "#ffffff",
  ink: "#22303a",
  action: "#0b6e73",
  accent: "#e8664a",
  land: "#f3eee4",
  water: "#a9d8dc",
  park: "#cfe3c4",
};
const light = namedFlavor("light");
const noRoutes: RouteMapData = {
  routes: { type: "FeatureCollection", features: [] },
  stops: { type: "FeatureCollection", features: [] },
  bounds: undefined,
};
const style = mapStyle({
  origin: "https://pira-plete.vercel.app",
  colours,
  data: noRoutes,
});
const ids = style.layers.map((layer) => layer.id);

/** Every colour written anywhere inside a layer's paint. */
function paintColours(value: unknown): string[] {
  if (typeof value === "string") {
    return /^(#|rgb|hsl)/i.test(value) ? [value] : [];
  }
  if (Array.isArray(value)) return value.flatMap(paintColours);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(paintColours);
  }
  return [];
}

describe("mapStyle", () => {
  it("draws the streets in Protomaps' colour version, with our ground and water", () => {
    const paint = (id: string) =>
      style.layers.find((layer) => layer.id === id)?.paint;
    expect(paint("earth")).toMatchObject({ "fill-color": colours.land });
    expect(paint("water")).toMatchObject({ "fill-color": colours.water });
    // Every kind of park takes our one soft green, not Protomaps' greens.
    const parks = paintColours(paint("landuse_park"));
    expect(parks).toContain(colours.park);
    expect(parks).not.toContain(light.park_b);
    // Roads and place names keep Protomaps' colours.
    expect(paint("roads_labels_minor")).toMatchObject({
      "text-color": light.roads_label_minor,
    });
  });

  it("draws our own layers in our tokens, so the route stands out", () => {
    const ours = style.layers.filter((layer) =>
      (ROUTE_LAYER_IDS as readonly string[]).includes(layer.id),
    );
    const used = new Set(
      ours.flatMap((layer) =>
        paintColours("paint" in layer ? layer.paint : undefined),
      ),
    );
    expect([...used].sort()).toEqual([colours.ink, colours.surface].sort());
  });

  it("leaves out one-way arrows, road shields and shops, and draws no icons", () => {
    expect(ids).not.toContain("roads_oneway");
    expect(ids).not.toContain("roads_shields");
    expect(ids).not.toContain("pois");
    for (const layer of style.layers) {
      expect(layer.layout ?? {}).not.toHaveProperty("icon-image");
    }
  });

  it("loads the street map and its fonts from the site itself", () => {
    expect(style.sources.protomaps).toMatchObject({
      type: "vector",
      url: "pmtiles://https://pira-plete.vercel.app/map/tacloban.pmtiles",
    });
    expect(style.glyphs).toBe(
      "https://pira-plete.vercel.app/map/fonts/{fontstack}/{range}.pbf",
    );
  });

  it("credits Protomaps and OpenStreetMap", () => {
    const { protomaps } = style.sources;
    const attribution =
      protomaps && "attribution" in protomaps ? protomaps.attribution : "";
    expect(attribution).toContain("Protomaps");
    expect(attribution).toContain("OpenStreetMap");
  });

  it("draws the routes under the street names, and the stops over everything", () => {
    const routeLines = ids.indexOf("route-lines");
    const types = style.layers.map((layer) => layer.type);
    expect(types.slice(0, routeLines)).not.toContain("symbol");
    // Then the trip's lines, then the first street name.
    expect(ids.slice(routeLines + 1, routeLines + 4)).toEqual([
      "trip-line",
      "trip-dash",
      "trip-walk",
    ]);
    expect(types[routeLines + 4]).toBe("symbol");
    // The trip's ends sit on top of the stops.
    expect(ids.slice(-3)).toEqual(["stops", "stop-names", "trip-ends"]);
  });

  it("draws the chosen route 5 px wide in ink", () => {
    const routeLines = style.layers.find((layer) => layer.id === "route-lines");
    expect(routeLines?.paint).toMatchObject({
      "line-color": colours.ink,
      "line-width": 5,
    });
  });

  it("starts with every route hidden: streets only until one is chosen", () => {
    for (const id of ROUTE_LAYER_IDS) {
      const layer = style.layers.find((l) => l.id === id);
      expect(layer?.layout).toMatchObject({ visibility: "none" });
    }
  });

  it("keeps one route's line and the stops it passes", () => {
    expect(routeFilters(7)).toEqual({
      line: ["==", ["get", "lptrpNo"], 7],
      stops: ["in", ",7,", ["get", "routes"]],
    });
  });
});

describe("the trip on the map", () => {
  // Robinsons to Savemore on route 7, shortened to three points.
  const stretch: [number, number][] = [
    [125.0016, 11.2213],
    [125.0031, 11.2302],
    [125.0052, 11.2381],
  ];
  const ride = { kind: "ride" as const, lptrpNo: 7, stretch };
  // Corner Sto Niño St to Sto Niño Church: route 7 only goes the other way.
  const walk = {
    kind: "walk" as const,
    from: [125.0005, 11.2429] as [number, number],
    to: [125.0038, 11.2449] as [number, number],
  };

  it("is the ride as a line, with where you board and get off", () => {
    const { features } = tripFeatures(ride);
    expect(features.map((feature) => feature.geometry.type)).toEqual([
      "LineString",
      "Point",
      "Point",
    ]);
    expect(features[0]?.properties).toEqual({ way: "ride" });
    expect(features[1]).toMatchObject({
      properties: { end: "board" },
      geometry: { coordinates: stretch[0] },
    });
    expect(features[2]).toMatchObject({
      properties: { end: "getOff" },
      geometry: { coordinates: stretch[2] },
    });
  });

  it("is a walk as a straight line between the two places", () => {
    const { features } = tripFeatures(walk);
    expect(features[0]).toMatchObject({
      properties: { way: "walk" },
      geometry: { coordinates: [walk.from, walk.to] },
    });
    expect(features.slice(1).map((feature) => feature.properties)).toEqual([
      { end: "board" },
      { end: "getOff" },
    ]);
  });

  it("draws nothing without a trip", () => {
    expect(tripFeatures(undefined).features).toEqual([]);
    expect(style.sources.trip).toMatchObject({
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
  });

  it("draws a ride as the dark line and dash, and a walk as dots", () => {
    // Not every kind of layer can have a filter, so look for one.
    const filterOf = (id: string) => {
      const layer = style.layers.find((l) => l.id === id);
      return JSON.stringify(layer && "filter" in layer ? layer.filter : null);
    };
    expect(filterOf("trip-line")).toContain('"ride"');
    expect(filterOf("trip-dash")).toContain('"ride"');
    expect(filterOf("trip-walk")).toContain('"walk"');
  });

  it("sits on the route, the lines under the street names, the ends on top", () => {
    const at = (id: string) => ids.indexOf(id);
    expect(at("trip-line")).toBeGreaterThan(at("route-lines"));
    expect(at("trip-dash")).toBeGreaterThan(at("trip-line"));
    expect(at("trip-walk")).toBeLessThan(at("roads_labels_minor"));
    expect(ids.at(-1)).toBe("trip-ends");
  });

  it("uses our tokens: the action ring where you board, coral on the way and where you get off", () => {
    const trip = style.layers.filter((layer) => layer.id.startsWith("trip-"));
    const used = new Set(
      trip.flatMap((layer) =>
        paintColours("paint" in layer ? layer.paint : undefined),
      ),
    );
    expect([...used].sort()).toEqual(
      [colours.ink, colours.action, colours.surface, colours.accent].sort(),
    );
  });
});
