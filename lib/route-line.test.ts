import { describe, expect, it } from "vitest";

import { parseDataset } from "./dataset";
import {
  kmAlongLine,
  lengthOffOfficial,
  lineLengthKm,
  lineProblems,
  standInPins,
  stopsAlongLine,
} from "./route-line";
import {
  completeDataset,
  places as fixturePlaces,
  route7,
  route7Line,
  route7Stops,
} from "./test-fixtures";
import { km } from "./types";

// The fixture: a there-and-back line, 7 km north and 7 km back, with
// Robinsons pinned 2 km from the start (km 2 north, km 12.02 back).
const parse = (raw = completeDataset()) => {
  const dataset = parseDataset(raw);
  const route = dataset.routes[0]!;
  const line = dataset.lines[0]!;
  return { dataset, route, line };
};
const robinsons = { lat: 11.2213, lng: 125.0016 };

const problemsWith = (
  change: (raw: ReturnType<typeof completeDataset>) => void,
) => {
  const raw = completeDataset();
  change(raw);
  const { dataset, route, line } = parse(raw);
  return lineProblems(route, line, dataset.routeStops, dataset.places);
};

describe("lineLengthKm", () => {
  it("adds up every segment", () => {
    expect(lineLengthKm(parse().line)).toBeCloseTo(14.02, 2);
  });
});

describe("kmAlongLine", () => {
  const { line } = parse();

  it("finds a place on the pass the window points at", () => {
    expect(kmAlongLine(line, robinsons, 0, 3)).toBeCloseTo(2, 2);
    expect(kmAlongLine(line, robinsons, 11, 13)).toBeCloseTo(12.02, 2);
  });

  it("finds nothing when the window is past the end of the line", () => {
    expect(kmAlongLine(line, robinsons, 20, 21)).toBeUndefined();
  });
});

describe("lineProblems", () => {
  it("passes a line that follows the LPTRP and the matrix", () => {
    const { dataset, route, line } = parse();
    expect(
      lineProblems(route, line, dataset.routeStops, dataset.places),
    ).toEqual([]);
  });

  it("T8: rejects a long stretch on a street the LPTRP doesn't list", () => {
    const problems = problemsWith((raw) => {
      raw.lines["7.geojson"] = structuredClone(route7Line);
      const streets = (raw.lines["7.geojson"] as typeof route7Line).properties
        .streets;
      streets[2] = { ...streets[2]!, osm_name: "Dadison Street", to_km: 6.9 };
    });
    expect(problems).toContain(
      "T8: 400 m on Dadison Street from km 6.50, a street the LPTRP doesn't list",
    );
  });

  it("T8: allows a short unnamed link", () => {
    // The fixture already has a 60 m unnamed link before Justice Romualdez St.
    const { line } = parse();
    expect(line.properties.streets[2]).toMatchObject({ lptrp_name: null });
    expect(problemsWith(() => {})).toEqual([]);
  });

  it("T8: rejects streets in another order", () => {
    const problems = problemsWith((raw) => {
      const line = structuredClone(route7Line);
      line.properties.streets[3]!.lptrp_name = "Rizal Avenue";
      line.properties.streets[4]!.lptrp_name = "Justice Romualdez Street";
      raw.lines["7.geojson"] = line;
    });
    expect(problems[0]).toMatch(
      /^T8: the line runs Tabuan National Highway → Real Street → Rizal Avenue → Justice Romualdez Street/,
    );
  });

  it("T9: rejects a downtown loop run twice", () => {
    const problems = problemsWith((raw) => {
      const line = structuredClone(route7Line);
      // Rizal Avenue again after Avenida Veteranos.
      line.properties.streets.splice(6, 0, {
        lptrp_name: "Rizal Avenue",
        osm_name: "Rizal Avenue",
        from_km: 7.5,
        to_km: 7.6,
      });
      raw.lines["7.geojson"] = line;
    });
    expect(problems).toContain(
      "T9: the downtown loop runs Justice Romualdez Street → Rizal Avenue → Avenida Veteranos → Rizal Avenue; the LPTRP lists Justice Romualdez Street → Rizal Avenue → Avenida Veteranos, once and one way",
    );
  });

  it("T10: rejects a line more than 0.5 km from the closer of the two lengths", () => {
    const problems = problemsWith((raw) => {
      raw.routes = [{ ...route7, circuit_km: 14.8, official_length_km: 15 }];
    });
    expect(problems).toContain(
      "T10: the line is 14.022 km, 0.778 km from the fare guide's 14.8 km (0.278 km over the 0.5 km limit)",
    );
  });

  it("T10: measures from the route plan's length when that is closer", () => {
    const problems = problemsWith((raw) => {
      raw.routes = [{ ...route7, circuit_km: 15, official_length_km: 14.8 }];
    });
    expect(problems).toContain(
      "T10: the line is 14.022 km, 0.778 km from the route plan's 14.8 km (0.278 km over the 0.5 km limit)",
    );
  });

  it("T10: allows a line close to only one of the two lengths", () => {
    // 1.98 km from the route plan's length, but 0.02 km from the fare guide's.
    expect(
      problemsWith((raw) => {
        raw.routes = [{ ...route7, official_length_km: 16 }];
      }),
    ).toEqual([]);
  });

  it("T11: rejects a stretch between two landmarks more than 0.2 km off the guide", () => {
    const problems = problemsWith((raw) => {
      raw.routeStops = route7Stops.map((stop) =>
        stop.place_id === "robinsons" && stop.chainage_km === 2
          ? { ...stop, chainage_km: 2.5 }
          : stop,
      );
    });
    expect(problems).toContain(
      "T11: Robinsons (km 2.5) to Robinsons (km 12) is 10.022 km along the line and 9.5 km in the fare guide, 0.522 km apart (0.322 km over the 0.2 km limit)",
    );
  });

  // Pins on the fixture's way north, at these km from its start.
  const pinnedNorth = (
    raw: ReturnType<typeof completeDataset>,
    kms: number[],
  ) => {
    raw.places = kms.map((atKm, i) => ({
      id: `landmark-${i + 1}`,
      name: `Landmark ${i + 1}`,
      coords: {
        lat: 11.203314 + (atKm * (11.266266 - 11.203314)) / 7,
        lng: 125.0016,
        source: "manual",
      },
    }));
    raw.routeStops = kms.map((_, i) => ({
      ...route7Stops[0]!,
      place_id: `landmark-${i + 1}`,
      chainage_km: i,
    }));
  };

  it("T11: doesn't add small differences up along the route", () => {
    // 0.15 km long on one stretch after the other: the fourth landmark is
    // 0.45 km past its km from the start, but every stretch is within 0.2 km.
    // The last stretch, back to the first landmark, is short: only the
    // stretches between the landmarks are under test.
    const problems = problemsWith((raw) =>
      pinnedNorth(raw, [0, 1.15, 2.3, 3.45]),
    );
    expect(problems).toEqual([
      expect.stringMatching(
        /^T11: Landmark 4 \(km 3\) to Landmark 1 \(km 14\)/,
      ),
    ]);
  });

  it("T11: checks the last landmark back to the terminal, where the loop closes", () => {
    // Every stretch is right but the last: the line is 0.322 km longer than the guide.
    const problems = problemsWith((raw) => {
      pinnedNorth(raw, [0, 1, 2]);
      raw.routes = [{ ...route7, circuit_km: 13.7 }];
    });
    expect(problems).toEqual([
      "T11: Landmark 3 (km 2) to Landmark 1 (km 13.7) is 12.022 km along the line and 11.7 km in the fare guide, 0.322 km apart (0.122 km over the 0.2 km limit)",
    ]);
  });
});

describe("standInPins", () => {
  it("places each landmark with no pin between the pinned ones either side", () => {
    // Only Robinsons is pinned: km 2 (2 km up the line) and km 12 (12.02 km).
    // Savemore (km 7) is halfway between them; NIA (km 0) is halfway from
    // Robinsons at km 12 round past the end of the loop to Robinsons at km 2.
    const { dataset, line } = parse();
    const pins = standInPins(
      line,
      dataset.routeStops,
      dataset.places,
      dataset.routes[0]!.circuit_km!,
    );
    expect(
      pins.map((pin) => [
        pin.id,
        pin.stop.chainage_km,
        Number(pin.lineKm.toFixed(2)),
      ]),
    ).toEqual([
      ["nia", 0, 0],
      ["savemore", 7, 7.01],
    ]);
    expect(pins[0]!.coords.lat).toBeCloseTo(11.203314, 5);
    expect(pins[0]!.coords.lng).toBeCloseTo(125.0016, 5);
  });

  it("gives none when no landmark of the route is pinned", () => {
    const raw = completeDataset();
    raw.places = fixturePlaces.map(({ id, name }) => ({ id, name }));
    const { dataset, route, line } = parse(raw);
    expect(
      standInPins(line, dataset.routeStops, dataset.places, route.circuit_km!),
    ).toEqual([]);
  });
});

describe("lineProblems for a landmark with no pin", () => {
  it("T11: rejects it when no landmark is pinned to place it between", () => {
    const problems = problemsWith((raw) => {
      raw.places = fixturePlaces.map(({ id, name }) => ({ id, name }));
    });
    expect(problems).toContain(
      "T11: NIA has no pin, and no pinned landmark to place a stand-in pin between",
    );
  });

  it("T11: allows a landmark passed both ways when its stand-in pins meet", () => {
    // Savemore at km 1 north and km 13 back: 1 km from the start both ways,
    // across the street from each other.
    const problems = problemsWith((raw) => {
      raw.routeStops = [
        ...route7Stops.filter((stop) => stop.place_id !== "savemore"),
        { ...route7Stops[0]!, place_id: "savemore", chainage_km: 1 },
        { ...route7Stops[0]!, place_id: "savemore", chainage_km: 13 },
      ];
    });
    expect(problems).toEqual([]);
  });

  it("T11: rejects a landmark whose stand-in pins land far apart", () => {
    // Savemore at km 7, the top of the line, and km 13, near its start.
    const problems = problemsWith((raw) => {
      raw.routeStops = [
        ...route7Stops,
        { ...route7Stops[0]!, place_id: "savemore", chainage_km: 13 },
      ];
    });
    expect(problems).toEqual([
      "T11: Savemore has no pin, and its stand-in pins at km 7 and km 13 are 6 km apart (5.8 km over the 0.2 km limit)",
    ]);
  });
});

describe("stopsAlongLine", () => {
  it("places each pinned stop on its pass, in chainage order", () => {
    const { dataset, line } = parse();
    expect(
      stopsAlongLine(line, dataset.routeStops, dataset.places).map(
        ({ stop, lineKm }) => [stop.chainage_km, Number(lineKm?.toFixed(2))],
      ),
    ).toEqual([
      [2, 2],
      [12, 12.02],
    ]);
  });
});

describe("lengthOffOfficial", () => {
  const route10 = { official_length_km: km(17.45), circuit_km: km(17.6) };

  it("compares a length with the closer of the two official lengths", () => {
    expect(lengthOffOfficial(17.2, route10)).toEqual({
      source: "route plan",
      officialKm: 17.45,
      offKm: 0.25,
    });
    expect(lengthOffOfficial(18.77, route10)).toEqual({
      source: "fare guide",
      officialKm: 17.6,
      offKm: 1.17,
      overKm: 0.67,
    });
  });

  it("uses the route plan alone when the route has no fare guide", () => {
    expect(lengthOffOfficial(17.6, { official_length_km: km(17.45) })).toEqual({
      source: "route plan",
      officialKm: 17.45,
      offKm: 0.15,
    });
  });
});
