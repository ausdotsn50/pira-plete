import { describe, expect, it } from "vitest";

import {
  compareStreets,
  drawRoad,
  type Position,
  type Road,
} from "./route-road.mts";

/** A point so many metres east and north of a corner in the city. */
const at = (east: number, north: number): Position => [
  125 + east / (111320 * Math.cos((11.24 * Math.PI) / 180)),
  11.24 + north / 110574,
];
const road = (
  name: string,
  points: [east: number, north: number][],
  oneway = false,
): Road => ({ name, oneway, line: points.map(([x, y]) => at(x, y)) });

/** Metres on each street, in the order of the line. */
const ridden = ({ streets }: ReturnType<typeof drawRoad>) =>
  streets.map(({ lptrp_name, osm_name, from_km, to_km }) => [
    lptrp_name ?? `(${osm_name})`,
    Math.round((to_km - from_km) * 100) * 10,
  ]);

// A town with its terminal at the end of a road that is 600 m long, and a
// one-way loop at the other end of it:
//
//                    Loop Street
//                   +----<----+
//   Terminal ------ +         |
//      Long Road    +---->----+
//                    Loop Street
const places = { Terminal: at(0, 0) };
const streetNames = { "Long Road": ["Highway 1"], "Loop Street": [] };
const longRoad = road("Highway 1", [
  [0, 0],
  [600, 0],
]);
const loop = road(
  "Loop Street",
  [
    [600, 0],
    [800, 0],
    [800, 100],
    [600, 100],
    [600, 0],
  ],
  true,
);
const sequence = [
  "Terminal",
  "Long Road",
  "Loop Street",
  "Long Road",
  "Terminal",
];

describe("drawRoad", () => {
  it("goes from the terminal along the streets, in order, and back", () => {
    const drawn = drawRoad(sequence, {
      roads: [longRoad, loop],
      streetNames,
      places,
    });
    expect(ridden(drawn)).toEqual([
      ["Long Road", 600],
      ["Loop Street", 600],
      ["Long Road", 600],
    ]);
    expect(drawn.coordinates[0]).toEqual(places.Terminal);
    expect(drawn.coordinates.at(-1)).toEqual(places.Terminal);
  });

  it("goes round a one-way loop the way that traffic goes", () => {
    const clockwise = { ...loop, line: [...loop.line].reverse() };
    const cornersOf = (roads: Road[]) =>
      drawRoad(sequence, { roads, streetNames, places }).coordinates.slice(
        2,
        5,
      );
    expect(cornersOf([longRoad, loop])).toEqual([
      at(800, 0),
      at(800, 100),
      at(600, 100),
    ]);
    expect(cornersOf([longRoad, clockwise])).toEqual([
      at(600, 100),
      at(800, 100),
      at(800, 0),
    ]);
  });

  it("joins a road that the map cut in two, and a street that starts between its points", () => {
    const drawn = drawRoad(sequence, {
      roads: [
        // The two pieces overlap, and the second one is 0.4 m off.
        road("Highway 1", [
          [0, 0],
          [310, 0],
        ]),
        road("Highway 1", [
          [290, 0.4],
          [900, 0.4],
        ]),
        road(
          "Loop Street",
          [
            [600, 0],
            [800, 100],
            [600, 200],
            [600, 0],
          ],
          true,
        ),
      ],
      streetNames,
      places,
    });
    expect(ridden(drawn)).toEqual([
      ["Long Road", 600],
      ["Loop Street", 650],
      ["Long Road", 600],
    ]);
  });

  it("starts at the point of the road nearest to the terminal", () => {
    const { coordinates } = drawRoad(sequence, {
      roads: [longRoad, loop],
      streetNames,
      places: { Terminal: at(200, 40) },
    });
    expect(coordinates[0]![0]).toBeCloseTo(at(200, 0)[0], 6);
    expect(coordinates[0]![1]).toBeCloseTo(at(200, 0)[1], 6);
  });

  it("stays on the listed street when another road is shorter", () => {
    const bend = road("Highway 1", [
      [0, 0],
      [0, 300],
      [600, 300],
      [600, 0],
    ]);
    const shortcut = road("Other Road", [
      [0, 0],
      [600, 0],
    ]);
    const drawn = drawRoad(sequence, {
      roads: [bend, shortcut, loop],
      streetNames,
      places,
    });
    expect(ridden(drawn).map(([name]) => name)).toEqual([
      "Long Road",
      "Loop Street",
      "Long Road",
    ]);
  });

  it("names a link that the route plan doesn't list", () => {
    const drawn = drawRoad(sequence, {
      roads: [
        road("Highway 1", [
          [0, 0],
          [500, 0],
        ]),
        road("Rotonda", [
          [500, 0],
          [600, 0],
        ]),
        loop,
      ],
      streetNames,
      places,
    });
    expect(ridden(drawn)).toEqual([
      ["Long Road", 500],
      ["(Rotonda)", 100],
      ["Loop Street", 600],
      ["(Rotonda)", 100],
      ["Long Road", 500],
    ]);
  });

  it("goes on without a street that the map doesn't have", () => {
    const drawn = drawRoad(
      [
        "Terminal",
        "Long Road",
        "Lost Street",
        "Loop Street",
        "Long Road",
        "Terminal",
      ],
      {
        roads: [longRoad, loop],
        streetNames: { ...streetNames, "Lost Street": [] },
        places,
      },
    );
    expect(ridden(drawn).map(([name]) => name)).toEqual([
      "Long Road",
      "Loop Street",
      "Long Road",
    ]);
  });

  it("goes through a place in the middle of the route", () => {
    const drawn = drawRoad(
      [
        "Terminal",
        "Long Road",
        "Market",
        "Long Road",
        "Loop Street",
        "Long Road",
        "Terminal",
      ],
      {
        roads: [
          longRoad,
          loop,
          road("", [
            [300, 0],
            [300, 80],
          ]),
        ],
        streetNames,
        places: { ...places, Market: at(300, 80) },
      },
    );
    expect(ridden(drawn)).toEqual([
      ["Long Road", 300],
      ["()", 160],
      ["Long Road", 300],
      ["Loop Street", 600],
      ["Long Road", 600],
    ]);
    // The only way out of the market is the way in.
    expect(drawn.turnsBack).toHaveLength(1);
    expect(drawn.turnsBack[0]!.position).toEqual(at(300, 80));
    expect(drawn.turnsBack[0]!.km).toBeCloseTo(0.38, 2);
  });

  it("says what is wrong with a place", () => {
    const draw =
      (terminal: Record<string, Position>, roads = [longRoad, loop]) =>
      () =>
        drawRoad(sequence, { roads, streetNames, places: terminal });
    expect(draw({})).toThrow('No position for "Terminal"');
    expect(draw({ Terminal: at(0, 400) })).toThrow(
      '"Terminal" is more than 150 m from every road',
    );
    const island = road("Island Road", [
      [0, 100],
      [10, 100],
    ]);
    expect(() =>
      drawRoad(["Terminal", "Long Road", "Island"], {
        roads: [longRoad, island],
        streetNames,
        places: { ...places, Island: at(0, 100) },
      }),
    ).toThrow('No road goes from "Terminal" to "Island"');
  });
});

describe("compareStreets", () => {
  const street = (
    lptrp_name: string | null,
    from: number,
    to: number,
    osm = "",
  ) => ({
    lptrp_name,
    osm_name: osm || (lptrp_name ?? ""),
    from_km: from,
    to_km: to,
  });

  it("finds nothing when the line has the streets in order, with short links", () => {
    expect(
      compareStreets(
        ["Long Road", "Loop Street", "Long Road"],
        [
          street("Long Road", 0, 1),
          street("Long Road", 1, 2, "Highway 1"),
          street(null, 2, 2.15, "Rotonda"),
          street("Loop Street", 2.15, 3),
          street("Long Road", 3, 5),
        ],
      ),
    ).toEqual({ missed: [], added: [] });
  });

  it("counts a street once when a place is in the middle of it", () => {
    expect(
      compareStreets(["Osmeña", "Osmeña"], [street("Osmeña", 0, 1)]),
    ).toEqual({ missed: [], added: [] });
  });

  it("names a street that the line misses, on the pass that it misses", () => {
    expect(
      compareStreets(
        ["Osmeña", "Sabang", "Veteranos", "Sabang", "Osmeña"],
        [
          street("Osmeña", 0, 1),
          street("Veteranos", 1, 2),
          street("Sabang", 2, 3),
          street("Osmeña", 3, 4),
        ],
      ),
    ).toEqual({ missed: ["Sabang"], added: [] });
  });

  it("names a long road that isn't listed, and a listed street out of order", () => {
    expect(
      compareStreets(
        ["Long Road", "Loop Street"],
        [
          street("Loop Street", 0, 0.1),
          street("Long Road", 0.1, 1),
          street(null, 1, 1.2, "Patio Road"),
          street("Loop Street", 1.2, 2),
        ],
      ),
    ).toEqual({
      missed: [],
      added: [
        street("Loop Street", 0, 0.1),
        street(null, 1, 1.2, "Patio Road"),
      ],
    });
  });
});
