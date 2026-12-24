import { describe, expect, it } from "vitest";

import type { MissingPart } from "./completeness";
import { parseDataset, type RawDataset } from "./dataset";
import { createRouteRepository } from "./repository";
import {
  completeDataset,
  fares2026,
  places,
  route7,
  route7Line,
  route7Stops,
} from "./test-fixtures";

const repositoryFor = (raw: RawDataset) =>
  createRouteRepository(parseDataset(raw));

const listed = (raw: RawDataset, includeIncomplete: boolean) =>
  repositoryFor(raw)
    .listRoutes({ includeIncomplete })
    .map((route) => route.lptrp_no);

describe("listRoutes", () => {
  it("lists a complete route in production", () => {
    expect(listed(completeDataset(), false)).toEqual([7]);
  });

  // T12: a route missing any one of the four parts is left out in production.
  // Part 1, the LPTRP structure, can't be missing: RouteSchema rejects a route
  // without its street sequence (see schema.test.ts).
  const missingOnePart: [MissingPart, RawDataset][] = [
    ["matrix_stops", { ...completeDataset(), routeStops: [] }],
    ["route_line", { ...completeDataset(), lines: {} }],
    // A line that fails its checks counts as missing (T10: 14.02 km against 15).
    [
      "route_line",
      {
        ...completeDataset(),
        routes: [{ ...route7, circuit_km: 15, official_length_km: 15 }],
      },
    ],
    // A fare guide of 14 km against 20 km in the route plan (ADR 0022).
    [
      "matching_lengths",
      { ...completeDataset(), routes: [{ ...route7, official_length_km: 20 }] },
    ],
    // A line that passes T8 to T11 but that nobody has checked by eye.
    [
      "checked_line",
      {
        ...completeDataset(),
        lines: {
          "7.geojson": {
            ...route7Line,
            properties: {
              ...route7Line.properties,
              path_confidence: "router_guess",
            },
          },
        },
      },
    ],
    [
      "fare_period",
      {
        ...completeDataset(),
        fares: [{ ...fares2026, vehicle_class: "aircon_modern_puj" }],
      },
    ],
    // Its only fare guide is for a vehicle type with no current rate.
    [
      "fare_period",
      {
        ...completeDataset(),
        routes: [
          {
            ...route7,
            fare_guides: [
              {
                ...route7.fare_guides[0],
                vehicle_class: "non_aircon_modern_puj",
              },
            ],
          },
        ],
      },
    ],
    // A pin a script drafted and nobody accepted yet (ADR 0018): the same
    // point, so the line still passes, but the route stays a preview.
    [
      "accepted_pins",
      {
        ...completeDataset(),
        places: places.map((place) =>
          place.coords
            ? { ...place, coords: { ...place.coords, source: "draft" } }
            : place,
        ),
      },
    ],
  ];

  it.each(missingOnePart)("leaves out a route missing its %s", (part, raw) => {
    expect(listed(raw, false)).toEqual([]);
    expect(listed(raw, true)).toEqual([7]);

    const repository = repositoryFor(raw);
    const [route] = repository.listRoutes({ includeIncomplete: true });
    expect(route && repository.missingParts(route)).toEqual([part]);
  });

  // A landmark that nobody found on the map (ADR 0018) has no pin. In the
  // fixture, NIA and Savemore have none; Robinsons has one.
  it("lists a route in production when a landmark has no pin, and keeps its name and km", () => {
    const repository = repositoryFor(completeDataset());
    const [route] = repository.listRoutes({ includeIncomplete: false });
    expect(route?.lptrp_no).toBe(7);
    expect(repository.places()[0]).toMatchObject({ name: "NIA" });
    expect(repository.places()[0]).not.toHaveProperty("coords");
    expect(
      repository
        .routeStops(route!)
        .filter(({ place_id }) => place_id === "savemore")
        .map(({ chainage_km }) => chainage_km),
    ).toEqual([7]);
  });

  // A landmark with no pin gets a stand-in pin between the pinned ones, so a
  // route with none pinned can't judge a wrong-way trip.
  it("leaves out a route with no pinned landmark at all", () => {
    const raw = {
      ...completeDataset(),
      places: places.map(({ id, name }) => ({ id, name })),
    };
    expect(listed(raw, false)).toEqual([]);
    const repository = repositoryFor(raw);
    const [route] = repository.listRoutes({ includeIncomplete: true });
    expect(route && repository.missingParts(route)).toEqual(["route_line"]);
  });

  it("lists routes in LPTRP number order", () => {
    const route3 = {
      ...route7,
      lptrp_no: 3,
      slug: "manlurip",
      circuit_km: undefined,
    };
    expect(
      listed({ ...completeDataset(), routes: [route7, route3] }, true),
    ).toEqual([3, 7]);
  });
});

describe("farePeriods", () => {
  it("returns every fare period", () => {
    const periods = repositoryFor(completeDataset()).farePeriods();
    expect(periods.map((period) => period.id)).toEqual(["trad-2026-09-28"]);
  });
});

describe("routeStops", () => {
  it("returns only that route's stops, in loop order, whatever order the file lists them in", () => {
    const route3 = { ...route7, lptrp_no: 3, slug: "manlurip", circuit_km: 10 };
    const route3Stop = { ...route7Stops[0], lptrp_no: 3, chainage_km: 1 };
    const repository = repositoryFor({
      ...completeDataset(),
      routes: [route7, route3],
      routeStops: [...[...route7Stops].reverse(), route3Stop],
    });
    const [, route] = repository.listRoutes({ includeIncomplete: true });
    expect(
      route && repository.routeStops(route).map((stop) => stop.chainage_km),
    ).toEqual([0, 2, 7, 12]);
  });
});

describe("places", () => {
  it("returns every place", () => {
    const places = repositoryFor(completeDataset()).places();
    expect(places.map((place) => place.id)).toEqual([
      "nia",
      "robinsons",
      "savemore",
    ]);
  });
});

describe("routePhoto", () => {
  const photo = (view: "front" | "side", n = 1) => ({
    lptrp_no: 7,
    view,
    n,
    src: `/photos/routes/r07-marasbaras-${view}${n > 1 ? `-${n}` : ""}.jpg`,
    width: 1200,
    height: 900,
  });
  const route = (photos: unknown[], prefer?: "front" | "side") => {
    const repository = repositoryFor({ ...completeDataset(), photos });
    const [first] = repository.listRoutes({ includeIncomplete: true });
    if (!first) throw new Error("no route");
    return repository.routePhoto(first, prefer);
  };

  it("has none while there's no photo", () => {
    expect(route([])).toBeUndefined();
  });

  it("shows the side when that's all there is", () => {
    expect(route([photo("side")])?.view).toBe("side");
  });

  it("prefers the front, and the first of a view", () => {
    expect(
      route([photo("side"), photo("front", 2), photo("front")]),
    ).toMatchObject({ view: "front", n: 1 });
  });

  it("can prefer the side, for a wide frame", () => {
    expect(
      route([photo("front"), photo("side", 2), photo("side")], "side"),
    ).toMatchObject({ view: "side", n: 1 });
    // Still the front when there's no side.
    expect(route([photo("front")], "side")?.view).toBe("front");
  });
});
