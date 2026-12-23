// Route 7 (Tacloban City – Marasbaras) as the data files hold it, checked
// against its sources: the LPTRP record, LTFRB fare guide HVU429 and the
// hand-placed pins.
import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { shortestForwardPass } from "./distance";
import { distanceKm } from "./geo";
import {
  lineLengthKm,
  lineProblems,
  lineStretch,
  stopsAlongLine,
} from "./route-line";
import type { Place } from "./schema";

const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (!route?.circuit_km)
  throw new Error("data/routes.json has no route 7 with its circuit");
const circuitKm = route.circuit_km;

const stops = routeRepository.routeStops(route);
const placesById = new Map(
  routeRepository.places().map((place) => [place.id, place]),
);
const routePlaces = [...new Set(stops.map((stop) => stop.place_id))].flatMap(
  (id) => placesById.get(id) ?? [],
);

type PinnedPlace = Place & { coords: NonNullable<Place["coords"]> };
const pinned = routePlaces.filter(
  (place): place is PinnedPlace => place.coords !== undefined,
);

// The landmarks as printed on guide HVU429, each direction from km 0 to km 7.
const PRINTED = {
  // "MARASBARAS - TACLOBAN CITY"
  inbound: [
    "NIA",
    "Mikyu Mart",
    "Robinsons",
    "AEP Signshop",
    "Kalipayan Road",
    "Redemptorist Church",
    "Sto Niño Church",
    "Savemore",
  ],
  // "TACLOBAN CITY - MARASBARAS"
  outbound: [
    "Savemore",
    "Corner Sto Niño St",
    "Redemptorist Church",
    "Kalipayan Road",
    "AEP Signshop",
    "Robinsons",
    "Mikyu Mart",
    "NIA",
  ],
};

// Where each direction starts on the loop: its stop printed at km 0.
const startKm = (direction: "inbound" | "outbound") =>
  stops.find(
    (stop) => stop.printed_direction === direction && stop.printed_km === 0,
  )?.chainage_km;

// A stop's names: a landmark linked to the map keeps its guide name for search.
const namesAtKm = (chainage: number) => {
  const stop = stops.find((s) => s.chainage_km === chainage);
  const place = stop && placesById.get(stop.place_id);
  return place ? [place.name, ...place.names_seen] : [];
};

describe("route 7 against fare guide HVU429", () => {
  it.each(["inbound", "outbound"] as const)(
    "rebuilds the %s direction, every printed km, from the stops' chainage",
    (direction) => {
      const start = startKm(direction);
      expect(start).toBeDefined();
      PRINTED[direction].forEach((printed, printedKm) => {
        expect(namesAtKm(((start ?? 0) + printedKm) % circuitKm)).toContain(
          printed,
        );
      });
    },
  );

  it("puts every stop at its direction's start plus its printed km", () => {
    for (const stop of stops) {
      const start = startKm(stop.printed_direction) ?? NaN;
      expect(
        stop.chainage_km,
        `${stop.place_id} (${stop.printed_direction} km ${stop.printed_km})`,
      ).toBe((start + stop.printed_km) % circuitKm);
    }
    // For example, outbound starts at km 7 and prints Robinsons at km 5.
    expect(
      stops.find(
        (s) =>
          s.place_id === "robinsons-south" &&
          s.printed_direction === "outbound",
      )?.chainage_km,
    ).toBe(12);
  });
});

describe("T6: route 7 against the LPTRP (MC 2024-035)", () => {
  it("matches the LPTRP record: length, units, mode and street sequence", () => {
    expect(route).toMatchObject({
      name: "Tacloban City – Marasbaras",
      lptrp_mode: "PUJ Class 2",
      authorized_units: 56,
      official_length_km: 14.22,
      street_sequence: [
        "Marasbaras-Palo Border",
        "Tabuan National Highway",
        "Real Street",
        "Justice Romualdez Street",
        "Rizal Avenue",
        "Avenida Veteranos",
        "Real Street",
        "Tabuan National Highway",
        "Marasbaras-Palo Border",
      ],
    });
  });

  it("flags only the guide's 14 km circuit against the LPTRP's 14.22 km", () => {
    expect(route.circuit_km).toBe(14);
    expect(route.flags).toEqual([
      "The LTFRB fare guide (plate HVU429) gives a 14 km circuit; the LPTRP gives 14.22 km.",
    ]);
  });

  // Both guides list the same landmarks at the same km, so they share stops.
  it("has a traditional and an aircon modern fare guide", () => {
    expect(route.fare_guides).toEqual([
      {
        vehicle_class: "traditional_puj",
        plate: "HVU429",
        case_no: "VIII-2015-0101",
      },
      {
        vehicle_class: "aircon_modern_puj",
        plate: "HAG4664",
        case_no: "VIII-2020-0130",
      },
    ]);
  });
});

describe("route 7's pins", () => {
  // Mikyu Mart is "not found" (ADR 0018): no source shows the place.
  it("has 8 of its 9 places pinned by hand, and no pin for Mikyu Mart", () => {
    expect(routePlaces).toHaveLength(9);
    expect(pinned).toHaveLength(8);
    expect(placesById.get("mikyu-mart")?.coords).toBeUndefined();
    for (const place of pinned)
      expect(place.coords.source, place.id).toBe("manual");
  });

  // A box around Tacloban City. A pin with latitude and longitude swapped,
  // or dropped in the wrong town, lands outside it.
  it("puts every pin inside Tacloban", () => {
    for (const { id, coords } of pinned) {
      expect(coords.lat, `${id} latitude`).toBeGreaterThanOrEqual(11.1);
      expect(coords.lat, `${id} latitude`).toBeLessThanOrEqual(11.35);
      expect(coords.lng, `${id} longitude`).toBeGreaterThanOrEqual(124.9);
      expect(coords.lng, `${id} longitude`).toBeLessThanOrEqual(125.1);
    }
  });

  // A straight line is never longer than the road, so two pins can't be
  // further apart than the loop says. The guide rounds to whole km, hence
  // the extra 1 km. (This is a bound, not a ride: a ride only goes forward.)
  it("keeps every pair of pins within their shortest gap on the loop, plus 1 km", () => {
    const loopGapKm = (a: string, b: string) => {
      let shortest = Infinity;
      for (const s of stops.filter((stop) => stop.place_id === a)) {
        for (const t of stops.filter((stop) => stop.place_id === b)) {
          const oneWay =
            (t.chainage_km - s.chainage_km + circuitKm) % circuitKm;
          shortest = Math.min(shortest, oneWay, circuitKm - oneWay);
        }
      }
      return shortest;
    };

    for (const [i, a] of pinned.entries()) {
      for (const b of pinned.slice(i + 1)) {
        const straight = distanceKm(a.coords, b.coords);
        const gap = loopGapKm(a.id, b.id);
        expect(
          straight,
          `${a.id} to ${b.id}: ${straight.toFixed(2)} km apart, ${gap} km on the loop`,
        ).toBeLessThanOrEqual(gap + 1);
      }
    }
  });
});

describe("route 7's line (T8 to T11)", () => {
  const line = routeRepository.routeLine(route);
  if (!line) throw new Error("data/lines/7.geojson is missing");

  it("passes T8 to T11", () => {
    expect(lineProblems(route, line, stops, routeRepository.places())).toEqual(
      [],
    );
  });

  it("was checked by eye after the router traced it", () => {
    expect(line.properties).toMatchObject({
      path_source: "router_guess",
      path_confidence: "checked_by_eye",
    });
  });

  it("is about 14.08 km, against the LPTRP's 14.22 km", () => {
    expect(lineLengthKm(line)).toBeCloseTo(14.08, 1);
  });

  it("makes route 7 complete, so it shows in production", () => {
    expect(routeRepository.missingParts(route)).toEqual([]);
  });
});

describe("route 7's ride stretches, for the map", () => {
  const line = routeRepository.routeLine(route);
  if (!line) throw new Error("data/lines has no line for route 7");
  const onLine = stopsAlongLine(line, stops, routeRepository.places());
  const stretch = (from: string, to: string) => {
    const pass = shortestForwardPass(stops, circuitKm, from, to);
    if (!pass) throw new Error(`route 7 doesn't ride ${from} to ${to}`);
    return lineStretch(line, onLine, pass, circuitKm);
  };
  const at = ([lng, lat]: [number, number]) => ({ lng, lat });
  const lengthKm = (points: [number, number][]) =>
    points
      .slice(1)
      .reduce(
        (sum, point, i) => sum + distanceKm(at(points[i]!), at(point)),
        0,
      );
  const pin = (id: string) => {
    const coords = placesById.get(id)?.coords;
    if (!coords) throw new Error(`${id} has no pin`);
    return coords;
  };

  it("runs from the board pin to the get-off pin, as long as the ride", () => {
    // Robinsons (km 2) to Savemore (km 7): a 5 km ride.
    const points = stretch("robinsons-south", "savemore");
    expect(distanceKm(at(points[0]!), pin("robinsons-south"))).toBeLessThan(
      0.05,
    );
    expect(distanceKm(at(points.at(-1)!), pin("savemore"))).toBeLessThan(0.05);
    expect(lengthKm(points)).toBeCloseTo(5, 0);
  });

  it("wraps past the loop's start without a jump", () => {
    // Robinsons on the way back (km 12) to NIA (km 0): 2 km, past the end.
    const points = stretch("robinsons-south", "nia");
    expect(distanceKm(at(points[0]!), pin("robinsons-south"))).toBeLessThan(
      0.05,
    );
    expect(distanceKm(at(points.at(-1)!), pin("nia"))).toBeLessThan(0.05);
    expect(lengthKm(points)).toBeCloseTo(2, 0);
  });

  it("places a stop without a pin by its chainage", () => {
    // Mikyu Mart has no pin: km 1 on the guide, so about 1 km from NIA.
    const unpinned = routeRepository.places();
    const pass = shortestForwardPass(
      stops,
      circuitKm,
      "mikyu-mart",
      "savemore",
    );
    if (!pass) throw new Error("route 7 doesn't ride mikyu-mart to savemore");
    const points = lineStretch(
      line,
      stopsAlongLine(line, stops, unpinned),
      pass,
      circuitKm,
    );
    expect(points.length).toBeGreaterThan(2);
    expect(distanceKm(at(points[0]!), pin("nia"))).toBeCloseTo(1, 0);
    expect(lengthKm(points)).toBeCloseTo(6, 0);
    expect(distanceKm(at(points.at(-1)!), pin("savemore"))).toBeLessThan(0.05);
  });
});
