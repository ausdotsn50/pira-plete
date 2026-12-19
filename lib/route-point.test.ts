// Boarding at any place, not only a matrix landmark, on route 7's real data,
// T13 to T16.
import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { tripBetween } from "./distance";
import { manilaDate } from "./dates";
import { fare } from "./fare";
import { stopsAlongLine } from "./route-line";
import {
  chargedKm,
  matrixKmAt,
  passesNear,
  pointOnRoute,
  type Anchor,
} from "./route-point";
import { km } from "./types";

const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (!route?.circuit_km || !route.vehicle_class) {
  throw new Error("no route 7 with its circuit and fare class");
}
const line = routeRepository.routeLine(route);
if (!line) throw new Error("no line for route 7");
const circuitKm = route.circuit_km;
const vehicleClass = route.vehicle_class;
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

describe("chargedKm", () => {
  it("rounds to the nearest whole km", () => {
    expect(chargedKm(4.52)).toBe(5);
    expect(chargedKm(4.3)).toBe(4);
  });

  it("charges at least 1 km", () => {
    expect(chargedKm(0.2)).toBe(1);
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

  it("T14: a point between two landmarks gets a rounded fare from the table", () => {
    // Halfway between Robinsons and AEP Signshop, going to Savemore.
    const a = pinOf("robinsons-south");
    const b = pinOf("aep-signshop");
    const spot = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
    const at = point("spot", spot);
    const trip = tripBetween(
      [...stops, ...(at?.stops ?? [])],
      circuitKm,
      [...places, { id: "spot", coords: spot }],
      "spot",
      "savemore",
    );
    if (trip?.kind !== "ride") throw new Error("expected a ride");
    expect(trip.pass.rideKm).toBeGreaterThan(4);
    expect(trip.pass.rideKm).toBeLessThan(5);
    const charged = chargedKm(trip.pass.rideKm);
    const price = fare(
      routeRepository.farePeriods(),
      km(charged),
      vehicleClass,
      manilaDate(new Date("2026-11-06T04:00:00Z")),
    );
    expect(Number.isInteger(charged)).toBe(true);
    expect(price?.regular).toBeGreaterThan(0);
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
