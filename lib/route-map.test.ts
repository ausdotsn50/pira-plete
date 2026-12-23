import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { parseDataset } from "./dataset";
import { createRouteRepository } from "./repository";
import { routeHref, routeMapData } from "./route-map";
import { completeDataset } from "./test-fixtures";

const fixture = createRouteRepository(parseDataset(completeDataset()));
const fixtureRoutes = fixture.listRoutes({ includeIncomplete: true });

// Route 7 as the data files hold it.
const routes = routeRepository.listRoutes({ includeIncomplete: true });
const route7 = routes.find((route) => route.lptrp_no === 7);
if (!route7) throw new Error("Route 7 should be in data/routes.json");
const data = routeMapData(routeRepository, [route7]);

describe("routeHref", () => {
  it("gives a route's page from its number and slug", () => {
    expect(routeHref(route7)).toBe("/routes/7-marasbaras");
  });
});

describe("routeMapData", () => {
  it("draws route 7's traced line, with its number and name", () => {
    expect(data.routes.features).toHaveLength(1);
    const [feature] = data.routes.features;
    expect(feature?.properties).toEqual({
      lptrpNo: 7,
      name: "Tacloban City – Marasbaras",
    });
    expect(feature?.geometry.coordinates).toEqual(
      routeRepository.routeLine(route7)?.geometry.coordinates,
    );
  });

  // Mikyu Mart is "not found" (ADR 0018), so it has no pin and no dot.
  it("draws route 7's 8 pinned stops in loop order", () => {
    expect(data.stops.features.map((stop) => stop.properties.name)).toEqual([
      "National Irrigation Administration Regional Office VIII",
      "Robinsons Place Tacloban",
      "AEP Signshop",
      "Kalipayan Road",
      "Redemptorist Church",
      "Santo Niño Parish",
      "SaveMore",
      "Corner Sto Niño St",
    ]);
  });

  it("puts each stop at its pin, longitude first", () => {
    const nia = data.stops.features.find((s) => s.properties.placeId === "nia");
    expect(nia?.geometry.coordinates).toEqual([125.003448, 11.190507]);
  });

  it("frames every point of the lines and stops", () => {
    const positions = [
      ...data.routes.features.flatMap((f) => f.geometry.coordinates),
      ...data.stops.features.map((f) => f.geometry.coordinates),
    ];
    const lngs = positions.map(([lng]) => lng);
    const lats = positions.map(([, lat]) => lat);
    expect(data.bounds).toEqual([
      Math.min(...lngs),
      Math.min(...lats),
      Math.max(...lngs),
      Math.max(...lats),
    ]);
  });

  it("notes which routes pass each stop, once each", () => {
    // Robinsons is passed twice on route 7's loop: still ",7," once.
    expect(data.stops.features.map((s) => s.properties.routes)).toEqual(
      Array(8).fill(",7,"),
    );
  });

  it("draws a place passed twice on the loop as one stop", () => {
    // The fixture passes Robinsons at km 2 and km 12; NIA and Savemore have no pin.
    const { stops } = routeMapData(fixture, fixtureRoutes);
    expect(stops.features.map((stop) => stop.properties.placeId)).toEqual([
      "robinsons",
    ]);
  });

  it("leaves out a route without a traced line", () => {
    const raw = completeDataset();
    raw.lines = {};
    const noLine = createRouteRepository(parseDataset(raw));
    const empty = routeMapData(
      noLine,
      noLine.listRoutes({ includeIncomplete: true }),
    );
    expect(empty.routes.features).toEqual([]);
    expect(empty.stops.features).toEqual([]);
    expect(empty.bounds).toBeUndefined();
  });
});
