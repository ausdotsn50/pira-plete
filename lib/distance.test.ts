import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import {
  forwardKm,
  shortestForwardPass,
  stopsOnPass,
  tripBetween,
} from "./distance";
import { fare } from "./fare";
import { distanceKm } from "./geo";
import { standInPins } from "./route-line";
import { km } from "./types";

// Route 7 as the data files hold it: 14 km circuit, km 0 at NIA.
const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (
  !route?.circuit_km ||
  !route.fare_guides.some((guide) => guide.vehicle_class === "traditional_puj")
) {
  throw new Error("data/routes.json has no route 7 with its matrix");
}
const circuitKm = route.circuit_km;
const vehicleClass = "traditional_puj";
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

  // On the 15.6 km loop of route 2's fare guide, plain arithmetic makes km 0
  // to km 1 a hair over 1 km, which would pass it off as a part km.
  it("keeps a whole km whole on a loop with a part km", () => {
    expect(forwardKm(0, 1, 15.6)).toBe(1);
    expect(forwardKm(5, 10.8, 17.6)).toBe(5.8);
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

  it("wraps past km 0 on the way back, keeping Mikyu Mart between", () => {
    expect(names("robinsons-south", "nia")).toEqual([
      "robinsons-south",
      "mikyu-mart",
      "nia",
    ]);
  });
});

describe("tripBetween on route 7", () => {
  const places = routeRepository.places();
  const trip = (from: string, to: string) =>
    tripBetween(stops, circuitKm, places, from, to);

  it("gives every pair in one printed direction the matrix's km difference", () => {
    for (const direction of ["inbound", "outbound"] as const) {
      const printed = stops.filter((s) => s.printed_direction === direction);
      for (const a of printed) {
        for (const b of printed) {
          if (b.printed_km <= a.printed_km || a.place_id === b.place_id)
            continue;
          const found = trip(a.place_id, b.place_id);
          expect(found?.kind, `${a.place_id} → ${b.place_id}`).toBe("ride");
          expect(found?.pass.rideKm, `${a.place_id} → ${b.place_id}`).toBe(
            b.printed_km - a.printed_km,
          );
        }
      }
    }
  });

  it("rides the issue's four trips for their km", () => {
    const rideKm = (from: string, to: string) => trip(from, to)?.pass.rideKm;
    expect(rideKm("robinsons-south", "savemore")).toBe(5);
    expect(rideKm("robinsons-south", "nia")).toBe(2);
    expect(rideKm("nia", "corner-sto-nino-st")).toBe(8);
    expect(rideKm("corner-sto-nino-st", "nia")).toBe(6);
  });

  it("sends a backward trip on the downtown loop on foot, with no fare", () => {
    const found = trip("corner-sto-nino-st", "sto-nino-church");
    expect(found?.kind).toBe("wrongWay");
    if (found?.kind !== "wrongWay") return;
    expect(found.straightKm).toBeCloseTo(0.44, 2);
    expect(found.walkMinutes).toBe(5);
  });

  it("keeps a short ride round the loop, noting the walk is quicker", () => {
    // 2 km round the loop for two places 0.44 km apart.
    expect(trip("sto-nino-church", "corner-sto-nino-st")).toMatchObject({
      kind: "ride",
      pass: { rideKm: 2 },
      walkMinutes: 5,
    });
    // An ordinary ride gets no walk note.
    expect(trip("robinsons-south", "savemore")).not.toHaveProperty(
      "walkMinutes",
    );
  });

  describe("when an end has no pin", () => {
    // The wrong-way trip above, as if nobody had found Sto Niño Church.
    const unpinned = places.map((place) =>
      place.id === "sto-nino-church" ? { ...place, coords: undefined } : place,
    );
    const line = routeRepository.routeLine(route);
    if (!line) throw new Error("data/lines has no line for route 7");

    it("judges the trip by the landmark's stand-in pin", () => {
      const standIns = standInPins(line, stops, unpinned, circuitKm);
      const found = tripBetween(
        stops,
        circuitKm,
        [...unpinned, ...standIns],
        "corner-sto-nino-st",
        "sto-nino-church",
      );
      expect(found?.kind).toBe("wrongWay");
      if (found?.kind !== "wrongWay") return;
      expect(found.pass.rideKm).toBe(12);
      // The stand-in pin is on the road, close to the church's own pin.
      expect(found.walkMinutes).toBeGreaterThanOrEqual(4);
      expect(found.walkMinutes).toBeLessThanOrEqual(6);
    });

    it("can't judge it without a stand-in pin either, so the line checks need one", () => {
      const found = tripBetween(
        stops,
        circuitKm,
        unpinned,
        "corner-sto-nino-st",
        "sto-nino-church",
      );
      expect(found?.kind).toBe("ride");
      expect(found?.pass.rideKm).toBe(12);
    });

    it("puts Mikyu Mart's two stand-in pins at the same place on the road", () => {
      // Mikyu Mart has no pin: km 1 inbound and km 13 outbound.
      const mikyu = standInPins(line, stops, places, circuitKm).filter(
        (pin) => pin.id === "mikyu-mart",
      );
      expect(mikyu.map((pin) => pin.stop.chainage_km)).toEqual([1, 13]);
      expect(distanceKm(mikyu[0]!.coords, mikyu[1]!.coords)).toBeLessThan(0.01);
    });
  });

  it("prices the issue's trips from the 2026-09-28 traditional table", () => {
    const priced = (from: string, to: string) => {
      const found = trip(from, to);
      const f =
        found &&
        fare(
          routeRepository.farePeriods(),
          km(found.pass.rideKm),
          vehicleClass,
          "2026-10-24",
        );
      return f && [f.regular, f.discounted];
    };
    expect(priced("robinsons-south", "savemore")).toEqual([1600, 1275]);
    expect(priced("robinsons-south", "nia")?.[0]).toBe(1400);
    expect(priced("nia", "corner-sto-nino-st")?.[0]).toBe(2200);
    expect(priced("corner-sto-nino-st", "nia")?.[0]).toBe(1800);
  });
});
