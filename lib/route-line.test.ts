import { describe, expect, it } from "vitest";

import { parseDataset } from "./dataset";
import {
  kmAlongLine,
  lineLengthKm,
  lineProblems,
  stopsAlongLine,
} from "./route-line";
import {
  completeDataset,
  route7,
  route7Line,
  route7Stops,
} from "./test-fixtures";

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

  it("T10: rejects a line more than 3% off the LPTRP's length", () => {
    const problems = problemsWith((raw) => {
      raw.routes = [{ ...route7, official_length_km: 15 }];
    });
    expect(problems).toEqual([
      "T10: the line is 14.02 km; the LPTRP gives 15 km (±3%)",
    ]);
  });

  it("T11: rejects a stop more than 0.2 km from its chainage", () => {
    const problems = problemsWith((raw) => {
      raw.routeStops = route7Stops.map((stop) =>
        stop.place_id === "robinsons" && stop.chainage_km === 2
          ? { ...stop, chainage_km: 2.5 }
          : stop,
      );
    });
    expect(problems).toEqual([
      "T11: Robinsons is at km 2.00 along the line; its chainage is 2.5 km (±0.2 km)",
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
