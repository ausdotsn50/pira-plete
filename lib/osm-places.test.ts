// data/osm-places.json as the script wrote it, checked with the app's own
// distance code rather than the script's.
import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { distanceKm } from "./geo";
import { checkPoint, type CheckLine } from "./point-check";
import { addressLine, searchLandmarks, searchPlaceRows } from "./search";

const { places, attribution, licence, osm_date } = routeRepository.osmPlaces();
const routes = routeRepository.listRoutes({ includeIncomplete: true });
const lines: CheckLine[] = routes.flatMap((route) => {
  const line = routeRepository.routeLine(route);
  return line
    ? [
        {
          lptrpNo: route.lptrp_no,
          name: route.name,
          coordinates: line.geometry.coordinates,
        },
      ]
    : [];
});

describe("data/osm-places.json", () => {
  it("holds every named place, near a route or not", () => {
    expect(places.length).toBeGreaterThan(2500);
    const near = places.filter((place) => place.lptrp_nos.includes(7));
    expect(near.length).toBeGreaterThan(1000);
    expect(near.length).toBeLessThan(places.length);
  });

  it("attaches every place to its record on the map", () => {
    const ids = places.map((place) => place.osm_id);
    expect(new Set(ids).size).toBe(ids.length);
    // Known records, checked against openstreetmap.org on 2026-11-06.
    const named = (name: string) =>
      places.find((place) => place.name === name)?.osm_id;
    expect(named("Robinsons Bank")).toBe("node/3838507606");
    // Linked to a landmark, so it's that landmark and not a row of its own.
    expect(named("SM Savemore Tacloban")).toBeUndefined();
    expect(named("Robinsons Mall Annex - Tacloban")).toBe("relation/20672066");
  });

  it("lists a route only for places within 400 m of it", () => {
    const wrong = places.filter(
      (place) =>
        place.lptrp_nos.length > 0 !==
        (checkPoint(lines, place).kind === "near"),
    );
    expect(wrong).toEqual([]);
  });

  it("leaves out what nobody rides to", () => {
    const kinds = new Set(places.map((place) => place.kind));
    for (const kind of ["bus_stop", "administrative", "navigationaid"]) {
      expect(kinds).not.toContain(kind);
    }
  });

  it("keeps one row when a place is mapped twice in the same spot", () => {
    const twins = places.filter((place, i) =>
      places
        .slice(0, i)
        .some(
          (other) =>
            other.name.toLowerCase() === place.name.toLowerCase() &&
            distanceKm(other, place) <= 0.05,
        ),
    );
    expect(twins).toEqual([]);
  });

  it("keeps a repeated name when it's a different branch", () => {
    const branches = places.filter((place) => place.name === "Rose Pharmacy");
    expect(branches.length).toBeGreaterThan(1);
  });

  it("gives places an address, leaving out what it can't tell", () => {
    const withStreet = places.filter((place) => place.street);
    const withBarangay = places.filter((place) => place.barangay);
    expect(withStreet.length).toBeGreaterThan(2000);
    expect(withBarangay.length).toBeGreaterThan(1800);
    // Every barangay we have a boundary for is in Tacloban.
    expect(
      withBarangay.filter((place) => place.city !== "Tacloban City"),
    ).toEqual([]);
  });

  it("doesn't take a parking aisle or a ferry's route for a street", () => {
    const wrong = places.filter(
      (place) => place.street && /parking|\s-\s/i.test(place.street),
    );
    expect(wrong).toEqual([]);
  });

  it("writes an address the way transit apps do", () => {
    expect(
      addressLine({
        street: "Real Street",
        barangay: "Barangay 66-A",
        city: "Tacloban City",
      }),
    ).toBe("Real Street, Barangay 66-A, Tacloban City");
    expect(addressLine({ city: "Palo" })).toBe("Palo");
    expect(addressLine({})).toBe("");
  });

  it("gives the search an address for places and pinned landmarks alike", () => {
    const rows = searchPlaceRows(routeRepository, routes);
    expect(rows.length).toBe(places.length);
    expect(rows.filter((row) => /\bm from\b/.test(row[4]))).toEqual([]);
    const landmarks = searchLandmarks(routeRepository, routes);
    const pinned = landmarks.filter((landmark) => landmark.pin);
    expect(pinned.length).toBeGreaterThan(0);
    expect(pinned.filter((landmark) => !landmark.detail)).toEqual([]);
  });

  it("has a real name for every place", () => {
    expect(places.filter((place) => !/[\p{L}\p{N}]/u.test(place.name))).toEqual(
      [],
    );
  });

  it("has no middle dots or stray spaces in a name (the copy rules)", () => {
    const untidy = places.filter(
      (place) =>
        /[·•]/.test(place.name) ||
        place.name !== place.name.trim() ||
        /\s{2}/.test(place.name),
    );
    expect(untidy).toEqual([]);
  });

  it("credits OpenStreetMap, whose licence the extract stays under", () => {
    expect(attribution).toBe("© OpenStreetMap contributors");
    expect(licence).toBe("ODbL-1.0");
    expect(osm_date).toBe("2026-10-24");
  });
});
