import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { shortestForwardPass } from "./distance";
import { stopsAlongLine } from "./route-line";
import { routeSketch, SKETCH_WIDTH, type Sketch } from "./route-sketch";

// Route 7 as the data files hold it.
const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
const line = route && routeRepository.routeLine(route);
if (!route?.circuit_km || !line) throw new Error("route 7 needs its line");
const circuitKm = route.circuit_km;
const stops = routeRepository.routeStops(route);
const onLine = stopsAlongLine(line, stops, routeRepository.places());

const sketch = (from: string, to: string): Sketch => {
  const pass = shortestForwardPass(stops, circuitKm, from, to);
  if (!pass) throw new Error(`no pass ${from} → ${to}`);
  return routeSketch(line, onLine, pass, circuitKm);
};

const inside = ({ x, y }: { x: number; y: number }, s: Sketch) =>
  x >= 0 && x <= s.width && y >= 0 && y <= s.height;

describe("routeSketch", () => {
  const inbound = sketch("robinsons-south", "savemore");
  const back = sketch("robinsons-south", "nia");

  it("highlights the trip's stretch of the line, not the whole route", () => {
    // Robinsons sits at km 1.98 along the line and Savemore at 7.00.
    expect(inbound.tripKm).toBeCloseTo(5.02, 1);
    // On the way back: Robinsons at km 12.10 to NIA at the line's end, 14.08.
    expect(back.tripKm).toBeCloseTo(1.98, 1);
  });

  it("points the arrows downtown (north) inbound, and south on the way back", () => {
    // Screen angles: -90 is up (north), 90 is down (south).
    const meanSin = (s: Sketch) =>
      s.arrows.reduce(
        (sum, a) => sum + Math.sin((a.angle * Math.PI) / 180),
        0,
      ) / s.arrows.length;
    expect(inbound.arrows.length).toBeGreaterThanOrEqual(3);
    expect(meanSin(inbound)).toBeLessThan(-0.5);
    expect(meanSin(back)).toBeGreaterThan(0.5);
  });

  it("frames the trip at the screen's width, between 240 and 420 px tall", () => {
    for (const s of [inbound, back]) {
      expect(s.width).toBe(SKETCH_WIDTH);
      expect(s.height).toBeGreaterThanOrEqual(240);
      expect(s.height).toBeLessThanOrEqual(420);
      for (const arrow of s.arrows) expect(inside(arrow, s)).toBe(true);
      for (const stop of s.stops) expect(inside(stop, s)).toBe(true);
    }
  });

  it("marks where you board and get off, and the stops on the way", () => {
    const roles = Object.fromEntries(
      inbound.stops.map((s) => [s.name, s.role]),
    );
    expect(roles).toMatchObject({
      Robinsons: "board",
      "AEP Signshop": "trip",
      "Kalipayan Road": "trip",
      "Redemptorist Church": "trip",
      "Sto Niño Church": "trip",
      Savemore: "getOff",
    });
    expect(
      inbound.stops
        .filter((s) => s.role === "board" || s.role === "getOff")
        .every((s) => s.labelled),
    ).toBe(true);
  });

  it("draws each place once, and leaves off Mikyu Mart, which has no pin", () => {
    const names = inbound.stops.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).not.toContain("Mikyu Mart");
  });

  it("draws the stretch on the way back for Robinsons → NIA", () => {
    const roles = Object.fromEntries(back.stops.map((s) => [s.name, s.role]));
    expect(roles).toMatchObject({ Robinsons: "board", NIA: "getOff" });
  });

  it("keeps arrows off the stop dots", () => {
    for (const s of [inbound, back]) {
      expect(s.arrows.length).toBeGreaterThanOrEqual(1);
      for (const arrow of s.arrows) {
        for (const stop of s.stops) {
          expect(
            Math.hypot(arrow.x - stop.x, arrow.y - stop.y),
          ).toBeGreaterThanOrEqual(16);
        }
      }
    }
  });

  it("always labels where you board and get off, even on long names near the edge", () => {
    // Corner Sto Niño St sits mid-frame with a long label; Sto Niño Church
    // and Corner Sto Niño St are only 0.47 km apart on the loop ride.
    for (const [from, to] of [
      ["corner-sto-nino-st", "nia"],
      ["sto-nino-church", "corner-sto-nino-st"],
      ["nia", "corner-sto-nino-st"],
    ] as const) {
      const s = sketch(from, to);
      const main = s.stops.filter(
        (stop) => stop.role === "board" || stop.role === "getOff",
      );
      expect(
        main.map((stop) => stop.labelled),
        `${from} → ${to}`,
      ).toEqual([true, true]);
    }
  });

  it("builds plain SVG path strings", () => {
    expect(inbound.tripPath).toMatch(/^M[\d.-]+ [\d.-]+( L[\d.-]+ [\d.-]+)+$/);
    expect(inbound.routePath.startsWith("M")).toBe(true);
  });
});
