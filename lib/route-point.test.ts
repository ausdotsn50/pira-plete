// Boarding at any place, not only a matrix landmark, on route 7's real data,
// T13 to T16.
import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { tripBetween } from "./distance";
import { fare } from "./fare";
import { stopsAlongLine } from "./route-line";
import {
  matrixKmAt,
  passesNear,
  pointOnRoute,
  type Anchor,
} from "./route-point";
import { km } from "./types";

const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (
  !route?.circuit_km ||
  !route.fare_guides.some((guide) => guide.vehicle_class === "traditional_puj")
) {
  throw new Error("no route 7 with its circuit and fare class");
}
const line = routeRepository.routeLine(route);
if (!line) throw new Error("no line for route 7");
const circuitKm = route.circuit_km;
const vehicleClass = "traditional_puj";
const stops = routeRepository.routeStops(route);
const places = routeRepository.places();
const pinOf = (id: string) => {
  const coords = places.find((place) => place.id === id)?.coords;
  if (!coords) throw new Error(`no pin for ${id}`);
  return { lat: coords.lat, lng: coords.lng };
};
const point = (id: string, coords: { lat: number; lng: number }) =>
  pointOnRoute(line, stops, places, circuitKm, { id, name: id, coords });

describe("matrixKmAt", () => {
  const anchors: Anchor[] = [
    { chainageKm: 2, lineKm: 1.98 },
    { chainageKm: 3, lineKm: 3.06 },
  ];

  it("works the decision's example: line 2.50 is km 2.48", () => {
    expect(matrixKmAt(2.5, anchors, 14, 14)).toBeCloseTo(2.481, 3);
  });

  it("gives an anchor exactly its matrix km", () => {
    expect(matrixKmAt(1.98, anchors, 14, 14)).toBe(2);
    expect(matrixKmAt(3.06, anchors, 14, 14)).toBe(3);
  });

  it("goes round past the end of the loop, never past the circuit", () => {
    const km = matrixKmAt(13.5, anchors, 14, 14);
    expect(km).toBeGreaterThan(0);
    expect(km).toBeLessThan(14);
    expect(matrixKmAt(0.5, anchors, 14, 14)).toBeLessThan(2);
  });
});

describe("passesNear", () => {
  it("finds both passes beside the two-way stretch", () => {
    expect(passesNear(line, pinOf("robinsons-south"))).toHaveLength(2);
  });

  it("finds one pass on the one-way downtown loop", () => {
    expect(passesNear(line, pinOf("sto-nino-church"))).toHaveLength(1);
  });

  it("finds nothing more than 400 m away", () => {
    expect(passesNear(line, { lat: 11.3, lng: 125.0 })).toEqual([]);
  });
});

describe("pointOnRoute, on route 7", () => {
  it("gives a point at each pinned landmark exactly its matrix km", () => {
    for (const found of stopsAlongLine(line, stops, places)) {
      const at = point("spot", found.place.coords);
      expect(at?.stops.map((stop) => stop.chainage_km)).toContain(
        found.stop.chainage_km,
      );
    }
  });

  it("T13: at Robinsons going to NIA rides the 2 km pass, not the long way", () => {
    const at = point("spot", pinOf("robinsons-south"));
    const trip = tripBetween(
      [...stops, ...(at?.stops ?? [])],
      circuitKm,
      [...places, { id: "spot", coords: pinOf("robinsons-south") }],
      "spot",
      "nia",
    );
    expect(trip?.kind).toBe("ride");
    expect(trip?.pass.rideKm).toBe(2);
  });

  it("T14: a place between two landmarks pays for its exact km", () => {
    // Anita's Eatery to Robinsons, the rule's worked example.
    const eatery = routeRepository
      .osmPlaces()
      .places.find((place) => place.name === "Anita's Eatery");
    if (!eatery) throw new Error("no Anita's Eatery on the map");
    const at = point("spot", eatery);
    const trip = tripBetween(
      [...stops, ...(at?.stops ?? [])],
      circuitKm,
      [...places, { id: "spot", coords: eatery }],
      "spot",
      "robinsons-south",
    );
    if (trip?.kind !== "ride") throw new Error("expected a ride");
    // 4.36 km in ADR 0023, with the hand pins that ADR 0024 replaced.
    expect(trip.pass.rideKm).toBeCloseTo(4.38, 2);
    const price = fare(
      routeRepository.farePeriods(),
      trip.pass.rideKm,
      vehicleClass,
      "2026-12-21",
    );
    // Not the 4 km row, ₱14.00 and ₱11.25.
    expect(price).toMatchObject({
      regular: 1475,
      discounted: 1175,
      calculated: true,
    });
  });

  it("T15: just past a downtown stop on the one-way loop gets a walk, not a loop fare", () => {
    // Just after Sto Niño Church on the loop, going back to it.
    const church = pinOf("sto-nino-church");
    const at = point("spot", church);
    const passed = at?.stops.map((stop) => ({
      ...stop,
      chainage_km: km(stop.chainage_km + 0.2),
    }));
    const trip = tripBetween(
      [...stops, ...(passed ?? [])],
      circuitKm,
      [...places, { id: "spot", coords: church }],
      "spot",
      "sto-nino-church",
    );
    expect(trip?.kind).toBe("wrongWay");
  });

  it("T16: 150 to 400 m off is a walk, and farther isn't on the route", () => {
    const pin = pinOf("nia");
    // West of the line at NIA.
    const near = point("spot", { lat: pin.lat, lng: pin.lng - 0.0025 });
    expect(near?.offKm).toBeGreaterThan(0.15);
    expect(near?.offKm).toBeLessThan(0.4);
    expect(
      point("spot", { lat: pin.lat, lng: pin.lng - 0.02 }),
    ).toBeUndefined();
  });
});
