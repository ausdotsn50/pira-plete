// Route 7 (Tacloban City – Marasbaras) as the data files hold it, checked
// against its sources: the LPTRP record, fare-landmark matrix 084402 and the
// hand-placed pins.
import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { distanceKm } from "./geo";
import { lineLengthKm, lineProblems } from "./route-line";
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

// The landmarks as printed on plate 084402, each direction from km 0 to km 7.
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

const nameAtKm = (chainage: number) => {
  const stop = stops.find((s) => s.chainage_km === chainage);
  return stop && placesById.get(stop.place_id)?.name;
};

describe("route 7 against matrix 084402", () => {
  it.each(["inbound", "outbound"] as const)(
    "rebuilds the %s direction, every printed km, from the stops' chainage",
    (direction) => {
      const start = startKm(direction);
      expect(start).toBeDefined();
      const rebuilt = PRINTED[direction].map((_, printedKm) =>
        nameAtKm(((start ?? 0) + printedKm) % circuitKm),
      );
      expect(rebuilt).toEqual(PRINTED[direction]);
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
      vehicle_class: "traditional_puj",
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

  it("flags only the matrix's 14 km circuit against the LPTRP's 14.22 km", () => {
    expect(route.circuit_km).toBe(14);
    expect(route.flags).toEqual([
      "The fare matrix (plate 084402) gives a 14 km circuit; the LPTRP gives 14.22 km.",
    ]);
  });
});

describe("route 7's pins", () => {
  it("has 8 of its 9 places pinned by hand, with Mikyu Mart not pinned yet", () => {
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
  // further apart than the loop says. The matrix rounds to whole km, hence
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
