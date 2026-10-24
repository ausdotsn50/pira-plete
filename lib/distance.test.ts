import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { forwardKm, shortestForwardPass, stopsOnPass } from "./distance";

// Route 7 as the data files hold it: 14 km circuit, km 0 at NIA.
const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (!route?.circuit_km) throw new Error("data/routes.json has no route 7");
const circuitKm = route.circuit_km;
const stops = routeRepository.routeStops(route);

const pass = (from: string, to: string) => {
  const found = shortestForwardPass(stops, circuitKm, from, to);
  return found && [found.from.chainage_km, found.to.chainage_km, found.rideKm];
};

describe("forwardKm", () => {
  it("counts forward, wrapping past the end of the circuit", () => {
    expect(forwardKm(2, 7, 14)).toBe(5);
    expect(forwardKm(12, 0, 14)).toBe(2);
    expect(forwardKm(7, 2, 14)).toBe(9);
  });
});

describe("shortestForwardPass on route 7", () => {
  it("rides Robinsons → Savemore inbound: km 2 to 7, 5 km", () => {
    expect(pass("robinsons-south", "savemore")).toEqual([2, 7, 5]);
  });

  it("rides Robinsons → NIA on the way back: km 12 to 0, 2 km, not 12", () => {
    expect(pass("robinsons-south", "nia")).toEqual([12, 0, 2]);
  });

  it("rides NIA → Corner Sto Niño St for 8 km and back for 6 km", () => {
    expect(pass("nia", "corner-sto-nino-st")).toEqual([0, 8, 8]);
    expect(pass("corner-sto-nino-st", "nia")).toEqual([8, 0, 6]);
  });

  it("rides the one-way downtown loop the long way round for a backward trip", () => {
    // Corner Sto Niño St (km 8) is after Sto Niño Church (km 6) on the loop.
    // UC02's walk rule turns this into walk guidance; the pass itself is 12 km.
    expect(pass("corner-sto-nino-st", "sto-nino-church")).toEqual([8, 6, 12]);
  });

  it("finds no pass for the same place twice, or a place the route skips", () => {
    expect(pass("savemore", "savemore")).toBeUndefined();
    expect(pass("savemore", "nowhere")).toBeUndefined();
  });
});

describe("stopsOnPass", () => {
  const names = (from: string, to: string) => {
    const found = shortestForwardPass(stops, circuitKm, from, to);
    if (!found) throw new Error("no pass");
    return stopsOnPass(stops, found, circuitKm).map((stop) => stop.place_id);
  };

  it("lists Robinsons → Savemore's 6 stops in ride order", () => {
    expect(names("robinsons-south", "savemore")).toEqual([
      "robinsons-south",
      "aep-signshop",
      "kalipayan-road",
      "redemptorist-church",
      "sto-nino-church",
      "savemore",
    ]);
  });

  it("wraps past km 0 on the way back, keeping the unpinned Mikyu Mart", () => {
    expect(names("robinsons-south", "nia")).toEqual([
      "robinsons-south",
      "mikyu-mart",
      "nia",
    ]);
  });
});
