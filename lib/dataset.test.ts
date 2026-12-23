import { describe, expect, it } from "vitest";

import { DataError, parseDataset, type RawDataset } from "./dataset";
import {
  completeDataset,
  fares2026,
  places,
  route7,
  route7Line,
  route7Stops,
} from "./test-fixtures";

// The message parseDataset would stop the build with, or "" if the data is fine.
const problems = (raw: RawDataset): string => {
  try {
    parseDataset(raw);
    return "";
  } catch (error) {
    if (error instanceof DataError) return error.message;
    throw error;
  }
};

const empty: RawDataset = {
  routes: [],
  places: [],
  routeStops: [],
  fares: [],
  lines: {},
};

describe("parseDataset, OpenStreetMap places", () => {
  const place = {
    osm_id: "node/123",
    name: "Rose Pharmacy",
    kind: "pharmacy",
    lat: 11.24,
    lng: 125.0,
    lptrp_nos: [7],
    street: "Real Street",
    barangay: "Barangay 66-A",
    city: "Tacloban City",
  };
  const file = (changes: object = {}) => ({
    attribution: "© OpenStreetMap contributors",
    licence: "ODbL-1.0",
    osm_date: "2026-10-24",
    landmark_names: [],
    places: [place],
    ...changes,
  });
  const withPlaces = (osmPlaces: unknown) => ({
    ...completeDataset(),
    osmPlaces,
  });

  it("works without the file", () => {
    expect(parseDataset(completeDataset()).osmPlaces.places).toEqual([]);
  });

  it("accepts a place near a route", () => {
    expect(problems(withPlaces(file()))).toBe("");
  });

  it("rejects a route that isn't in the data", () => {
    expect(
      problems(withPlaces(file({ places: [{ ...place, lptrp_nos: [10] }] }))),
    ).toContain("osm-places.json.places[0].lptrp_nos: no route 10");
  });

  it("accepts a place no route serves", () => {
    expect(
      problems(withPlaces(file({ places: [{ ...place, lptrp_nos: [] }] }))),
    ).toBe("");
  });

  it("rejects an address for a landmark that isn't in the data", () => {
    expect(
      problems(
        withPlaces(
          file({ landmark_addresses: [{ place_id: "nowhere", city: "Palo" }] }),
        ),
      ),
    ).toContain('landmark_addresses[0].place_id: no place "nowhere"');
  });

  it("accepts a place with only part of an address", () => {
    const partial = { ...place, street: undefined, barangay: undefined };
    expect(problems(withPlaces(file({ places: [partial] })))).toBe("");
  });

  it("rejects the same place twice", () => {
    expect(problems(withPlaces(file({ places: [place, place] })))).toContain(
      '"node/123" is listed twice',
    );
  });

  it("rejects a map id that isn't a real OpenStreetMap record", () => {
    expect(
      problems(withPlaces(file({ places: [{ ...place, osm_id: "osm-123" }] }))),
    ).toContain("use node/123, way/123 or relation/123");
  });

  const linkLandmark = (ids: Record<string, string>) => {
    const raw = withPlaces(file());
    return {
      ...raw,
      places: (raw.places as { id: string }[]).map((landmark) => ({
        ...landmark,
        ...(ids[landmark.id] ? { osm_id: ids[landmark.id] } : {}),
      })),
    };
  };

  it("accepts a landmark linked to its own record on the map", () => {
    expect(problems(linkLandmark({ savemore: "way/285608106" }))).toBe("");
  });

  it("rejects a landmark's record also being its own row", () => {
    expect(problems(linkLandmark({ savemore: "node/123" }))).toContain(
      'node/123 is the landmark "savemore"',
    );
  });

  it("rejects two landmarks linked to one record", () => {
    expect(
      problems(linkLandmark({ savemore: "way/1", robinsons: "way/1" })),
    ).toContain("which another landmark already links to");
  });

  it("rejects search names for a landmark that isn't in the data", () => {
    expect(
      problems(
        withPlaces(
          file({
            landmark_names: [{ place_id: "nowhere", osm_names: ["Shrine"] }],
          }),
        ),
      ),
    ).toContain('landmark_names[0].place_id: no place "nowhere"');
  });
});

describe("parseDataset", () => {
  it("accepts a complete route 7", () => {
    expect(problems(completeDataset())).toBe("");
  });

  it("accepts empty data files", () => {
    expect(problems(empty)).toBe("");
  });

  // Done when: breaking one field in a data file fails the build with a readable message.
  it("names the file and the field that's broken", () => {
    const routeStops = route7Stops.map((stop, i) =>
      i === 1 ? { ...stop, chainage_km: "2" } : stop,
    );
    expect(problems({ ...completeDataset(), routeStops })).toBe(
      [
        "The route data has 1 problem:",
        "- route-stops.json",
        "    ✖ Invalid input: expected number, received string",
        "      → at [1].chainage_km",
      ].join("\n"),
    );
  });

  it("reports every problem at once", () => {
    expect(problems({ ...empty, routes: {}, places: "nia" })).toMatch(
      /^The route data has 2 problems:/,
    );
  });

  // Done when: a stop pointing at a place or route that doesn't exist fails the build.
  it("rejects a stop at a place that doesn't exist", () => {
    const routeStops = [
      ...route7Stops,
      { ...route7Stops[0], chainage_km: 1, place_id: "mikyu-mart" },
    ];
    expect(problems({ ...completeDataset(), routeStops })).toContain(
      'route-stops.json[4].place_id: no place "mikyu-mart" in places.json',
    );
  });

  it("rejects a stop on a route that doesn't exist", () => {
    const routeStops = [...route7Stops, { ...route7Stops[0], lptrp_no: 8 }];
    expect(problems({ ...completeDataset(), routeStops })).toContain(
      "route-stops.json[4].lptrp_no: no route 8 in routes.json",
    );
  });

  it("rejects stops on a route with no circuit_km", () => {
    const routes = [{ ...route7, circuit_km: undefined }];
    expect(problems({ ...completeDataset(), routes })).toContain(
      "route 7 has stops but no circuit_km",
    );
  });

  it("rejects a stop from a guide that isn't the route's first fare guide", () => {
    const routeStops = [
      ...route7Stops,
      { ...route7Stops[0], chainage_km: 1, matrix_plate: "HAG4664" },
    ];
    expect(problems({ ...completeDataset(), routeStops })).toContain(
      "route-stops.json[4].matrix_plate: HAG4664 is not the plate of route 7's first fare guide in routes.json",
    );
  });

  it("rejects a stop at the end of the loop, which is km 0 again", () => {
    const routeStops = [...route7Stops, { ...route7Stops[0], chainage_km: 14 }];
    expect(problems({ ...completeDataset(), routeStops })).toContain(
      "route-stops.json[4].chainage_km: 14 is not below route 7's circuit of 14 km",
    );
  });

  it("rejects two stops at the same km of a route", () => {
    const routeStops = [...route7Stops, { ...route7Stops[1], place_id: "nia" }];
    expect(problems({ ...completeDataset(), routeStops })).toContain(
      "route-stops.json[4].chainage_km: route 7 already has a stop at km 2",
    );
  });

  it("rejects a place listed twice", () => {
    expect(
      problems({ ...completeDataset(), places: [...places, places[0]] }),
    ).toContain('places.json[3].id: place "nia" is listed twice');
  });

  it("rejects a route listed twice", () => {
    expect(
      problems({ ...completeDataset(), routes: [route7, route7] }),
    ).toContain("routes.json[1].lptrp_no: route 7 is listed twice");
  });

  it("rejects two fare periods of one class starting on the same day", () => {
    const fares = [fares2026, { ...fares2026, id: "trad-2026-09-28-copy" }];
    expect(problems({ ...completeDataset(), fares })).toContain(
      "fares.json[1].effective_from: two traditional_puj periods start on 2026-09-28",
    );
  });

  it("rejects a line whose file name and route number disagree", () => {
    expect(
      problems({ ...completeDataset(), lines: { "8.geojson": route7Line } }),
    ).toContain(
      "lines/8.geojson: properties.lptrp_no is 7, but the file name says 8",
    );
  });

  it("rejects a line file not named after its route", () => {
    expect(
      problems({
        ...completeDataset(),
        lines: { "marasbaras.geojson": route7Line },
      }),
    ).toContain("lines/marasbaras.geojson: name it after its route");
  });

  it("rejects a line for a route that doesn't exist", () => {
    expect(
      problems({ ...empty, lines: { "7.geojson": route7Line } }),
    ).toContain("lines/7.geojson: no route 7 in routes.json");
  });
});

describe("route photos", () => {
  const photo = {
    lptrp_no: 7,
    view: "side",
    n: 1,
    src: "/photos/routes/r07-marasbaras-side.jpg",
    width: 1200,
    height: 900,
  };

  it("accepts a photo of a route in the data, and none at all", () => {
    expect(problems({ ...completeDataset(), photos: [photo] })).toBe("");
    expect(problems(completeDataset())).toBe("");
  });

  it("names a photo of a route that isn't in the data", () => {
    expect(
      problems({ ...completeDataset(), photos: [{ ...photo, lptrp_no: 10 }] }),
    ).toContain("route-photos.json[0].lptrp_no: no route 10 in routes.json");
  });

  it("names a second photo of the same view and number", () => {
    expect(
      problems({ ...completeDataset(), photos: [photo, photo] }),
    ).toContain("route 7 already has side photo 1");
  });
});
