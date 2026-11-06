import { namedFlavor } from "@protomaps/basemaps";
import { describe, expect, it } from "vitest";

import {
  mapStyle,
  ROUTE_LAYER_IDS,
  routeFilters,
  tripFeatures,
  type MapColours,
} from "./map-style";
import placeKinds from "./place-kinds.json";
import type { RouteMapData } from "./route-map";

// The token values from app/globals.css.
const colours: MapColours = {
  surface: "#ffffff",
  ink: "#22303a",
  action: "#0b6e73",
  accent: "#e8664a",
  muted: "#5b6670",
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

  it("leaves out icons it has no sprite for, and draws only our place icons", () => {
    expect(ids).not.toContain("roads_oneway");
    expect(ids).not.toContain("roads_shields");
    expect(ids).not.toContain("pois");
    const withIcons = style.layers.filter(
      (layer) => layer.layout && "icon-image" in layer.layout,
    );
    expect(withIcons.map((layer) => layer.id)).toEqual(["places"]);
  });

  describe("the places on the map", () => {
    const places = style.layers.find((layer) => layer.id === "places");
    if (places?.type !== "symbol") throw new Error("no places layer");
    const icon = places.layout?.["icon-image"] as unknown as unknown[];

    it("sits over road names, under area names and the route's stops", () => {
      expect(ids.indexOf("roads_labels_major")).toBeLessThan(
        ids.indexOf("places"),
      );
      expect(ids.indexOf("places")).toBeLessThan(
        ids.indexOf("places_subplace"),
      );
      expect(ids.indexOf("places")).toBeLessThan(ids.indexOf("stops"));
    });

    it("loads our sprite from this site", () => {
      expect(style.sprite).toBe("https://pira-plete.vercel.app/map/places");
    });

    it("gives every kind one icon", () => {
      const allKinds = Object.values(placeKinds.icons).flat();
      expect(new Set(allKinds).size).toBe(allKinds.length);
      const names = icon.filter(
        (part) => typeof part === "string" && part.startsWith("place-"),
      );
      expect(names.length).toBe(Object.keys(placeKinds.icons).length + 1);
    });

    it("never shows a kind nobody rides to", () => {
      expect(JSON.stringify(places.filter)).toContain("bus_stop");
    });

    it("falls back to the plain pin for a kind it doesn't know", () => {
      expect(icon.at(-1)).toBe("place-location");
    });

    it("uses the fonts in the file and our muted token", () => {
      expect(places.layout?.["text-font"]).toEqual(["Noto Sans Regular"]);
      expect(places.paint?.["text-color"]).toBe(colours.muted);
    });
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
    // Then its direction arrows, the trip's lines, then the first street name.
    expect(ids.slice(routeLines + 1, routeLines + 5)).toEqual([
      "route-arrows",
      "trip-line",
      "trip-dash",
      "trip-walk",
    ]);
    expect(types[routeLines + 5]).toBe("symbol");
    // The trip's ends sit on top of the stops.
    expect(ids.slice(-3)).toEqual(["stops", "stop-names", "trip-ends"]);
  });

  it("marks which way the route runs with chevrons along the line", () => {
    const arrows = style.layers.find((layer) => layer.id === "route-arrows");
    expect(arrows?.type).toBe("symbol");
    expect(arrows?.layout).toMatchObject({
      "symbol-placement": "line",
      "text-field": "\u203A",
      "text-keep-upright": false,
    });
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

  it("marks both ends big only when the trip picks them out", () => {
    const highlight = {
      start: { role: "Board", name: "Robinsons" },
      finish: { role: "Get off", name: "Savemore" },
      stopIds: ["sto-nino-church"],
    };
    const { features } = tripFeatures({ ...ride, highlight });
    expect(features.slice(1).map((feature) => feature.properties)).toEqual([
      { end: "board", big: true },
      { end: "getOff", big: true },
    ]);
  });

  it("can keep only the named stops of a route", () => {
    expect(routeFilters(7, ["sto-nino-church"]).stops).toEqual([
      "all",
      ["in", ",7,", ["get", "routes"]],
      ["in", ["get", "placeId"], ["literal", ["sto-nino-church"]]],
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
