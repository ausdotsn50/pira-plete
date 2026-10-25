import { describe, expect, it } from "vitest";

import {
  mapStyle,
  ROUTE_LAYER_IDS,
  routeFilters,
  type MapColours,
} from "./map-style";
import type { RouteMapData } from "./route-map";

// The token values from app/globals.css.
const colours: MapColours = {
  concrete: "#edeeef",
  bay: "#bfddf0",
  surface: "#ffffff",
  line: "#dcdfe3",
  lineCard: "#e1e4e8",
  kerb: "#5f646b",
  asphalt: "#23262b",
};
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
  it("uses only the token colours", () => {
    const used = new Set(
      style.layers.flatMap((layer) =>
        paintColours("paint" in layer ? layer.paint : undefined),
      ),
    );
    expect(used.size).toBeGreaterThan(0);
    for (const colour of used) {
      expect(Object.values(colours)).toContain(colour);
    }
  });

  it("writes street and place names in kerb on a surface halo", () => {
    for (const id of [
      "roads_labels_minor",
      "roads_labels_major",
      "places_subplace",
    ]) {
      const layer = style.layers.find((l) => l.id === id);
      expect(layer?.paint).toMatchObject({
        "text-color": colours.kerb,
        "text-halo-color": colours.surface,
      });
    }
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
    expect(types[routeLines + 1]).toBe("symbol");
    expect(ids.slice(-2)).toEqual(["stops", "stop-names"]);
  });

  it("draws the chosen route 5 px wide in asphalt", () => {
    const routeLines = style.layers.find((layer) => layer.id === "route-lines");
    expect(routeLines?.paint).toMatchObject({
      "line-color": colours.asphalt,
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
