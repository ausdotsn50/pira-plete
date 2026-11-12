import { describe, expect, it } from "vitest";
import * as z from "zod";

import {
  FarePeriodSchema,
  PlaceSchema,
  RouteLineSchema,
  RouteSchema,
  RouteStopSchema,
} from "./schema";
import {
  fares2026,
  places,
  route7,
  route7Line,
  route7Stops,
} from "./test-fixtures";

// The readable message a failed parse would print, or "" if it passed.
const problems = (schema: z.ZodType, value: unknown): string => {
  const result = schema.safeParse(value);
  return result.success ? "" : z.prettifyError(result.error);
};

// A copy of a record with some fields left out.
const without = (record: object, ...keys: string[]): unknown =>
  Object.fromEntries(
    Object.entries(record).filter(([key]) => !keys.includes(key)),
  );

describe("RouteSchema", () => {
  it("accepts route 7", () => {
    expect(problems(RouteSchema, route7)).toBe("");
  });

  it("accepts a route before its matrix is entered, with no circuit_km", () => {
    expect(problems(RouteSchema, without(route7, "circuit_km"))).toBe("");
  });

  it("fills in empty lists for flags and franchise cases", () => {
    const route = RouteSchema.parse(
      without(route7, "flags", "franchise_cases"),
    );
    expect(route.flags).toEqual([]);
    expect(route.franchise_cases).toEqual([]);
  });

  // T12, part 1: a route can't exist without its LPTRP structure.
  it("rejects a route without its street sequence", () => {
    expect(problems(RouteSchema, without(route7, "street_sequence"))).toContain(
      "street_sequence",
    );
  });

  it("rejects a street sequence that isn't a closed loop", () => {
    const open = {
      ...route7,
      street_sequence: ["Marasbaras-Palo Border", "Real Street"],
    };
    expect(problems(RouteSchema, open)).toContain("closed loop");
  });

  // Route 1 as the LPTRP writes it: it starts and ends on differently named
  // stretches of Mindanao Drive. Kept as written, never closed silently.
  const route1Ends = ["Kassel City Mindanao Drive", "Mindanao Drive"] as const;
  const route1Like = {
    ...route7,
    street_sequence: [route1Ends[0], "Tawi-Tawi Street", route1Ends[1]],
  };

  it("keeps an open sequence when a flag quotes both ends", () => {
    const flagged = {
      ...route1Like,
      flags: [
        `The LPTRP's street sequence starts at "${route1Ends[0]}" and ends at "${route1Ends[1]}".`,
      ],
    };
    expect(RouteSchema.parse(flagged).street_sequence).toEqual(
      route1Like.street_sequence,
    );
  });

  it("rejects an open sequence whose flag doesn't quote both ends", () => {
    // "Mindanao Drive" sits inside "Kassel City Mindanao Drive", so only the
    // quotes tell the two ends apart.
    const halfFlagged = {
      ...route1Like,
      flags: [`It starts at "${route1Ends[0]}".`],
    };
    expect(problems(RouteSchema, halfFlagged)).toContain("quote both ends");
  });

  it("accepts a route without a fare class until a matrix proves it", () => {
    const route = RouteSchema.parse(without(route7, "vehicle_class"));
    expect(route.vehicle_class).toBeUndefined();
  });

  it("rejects an LPTRP number outside 1 to 20", () => {
    expect(problems(RouteSchema, { ...route7, lptrp_no: 21 })).toContain(
      "lptrp_no",
    );
  });

  it("rejects a misspelt field instead of ignoring it", () => {
    const { circuit_km, ...rest } = route7;
    expect(
      problems(RouteSchema, { ...rest, circuit_kms: circuit_km }),
    ).toContain('Unrecognized key: "circuit_kms"');
  });
});

describe("PlaceSchema", () => {
  it("accepts places with and without coordinates", () => {
    for (const place of places) {
      expect(problems(PlaceSchema, place)).toBe("");
    }
  });

  it("rejects an id that isn't lowercase words joined by hyphens", () => {
    expect(
      problems(PlaceSchema, { id: "Robinsons South", name: "Robinsons" }),
    ).toContain("lowercase words joined by hyphens");
  });

  it("rejects coordinates without a source", () => {
    const pin = { id: "nia", name: "NIA", coords: { lat: 11.2, lng: 125 } };
    expect(problems(PlaceSchema, pin)).toContain("coords.source");
  });

  it("rejects an OSM id without its type", () => {
    expect(
      problems(PlaceSchema, { id: "nia", name: "NIA", osm_id: "123" }),
    ).toContain("osm_id");
  });
});

describe("RouteStopSchema", () => {
  it("accepts route 7's stops", () => {
    for (const stop of route7Stops) {
      expect(problems(RouteStopSchema, stop)).toBe("");
    }
  });

  it("rejects a km written as text", () => {
    expect(
      problems(RouteStopSchema, { ...route7Stops[0], chainage_km: "2" }),
    ).toContain("chainage_km");
  });

  it("rejects a negative km", () => {
    expect(
      problems(RouteStopSchema, { ...route7Stops[0], chainage_km: -1 }),
    ).toContain("chainage_km");
  });

  it("rejects a direction that isn't inbound or outbound", () => {
    expect(
      problems(RouteStopSchema, {
        ...route7Stops[0],
        printed_direction: "northbound",
      }),
    ).toContain("printed_direction");
  });
});

describe("FarePeriodSchema", () => {
  it("accepts the 2026-09-28 period", () => {
    expect(problems(FarePeriodSchema, fares2026)).toBe("");
  });

  it("rejects a table that isn't 50 rows", () => {
    const short = { ...fares2026, table: fares2026.table.slice(0, 49) };
    expect(problems(FarePeriodSchema, short)).toContain("table");
  });

  it("points at a row whose km is out of order", () => {
    const table = structuredClone(fares2026.table);
    table[1] = { ...table[1]!, km: 3 };
    expect(problems(FarePeriodSchema, { ...fares2026, table })).toContain(
      "expected km 2, got 3\n  → at table[1].km",
    );
  });

  it("rejects a discounted fare above the regular fare", () => {
    const table = structuredClone(fares2026.table);
    table[0] = { ...table[0]!, discounted: 1500 };
    expect(problems(FarePeriodSchema, { ...fares2026, table })).toContain(
      "table[0].discounted",
    );
  });

  it("rejects a fraction of a centavo", () => {
    const fraction = { ...fares2026, regular: { base: 1400.5, per_km: 200 } };
    expect(problems(FarePeriodSchema, fraction)).toContain("regular.base");
  });

  it("rejects a date that isn't YYYY-MM-DD", () => {
    expect(
      problems(FarePeriodSchema, { ...fares2026, effective_from: "2026-9-28" }),
    ).toContain("effective_from");
  });
});

describe("RouteLineSchema", () => {
  it("accepts route 7's line", () => {
    expect(problems(RouteLineSchema, route7Line)).toBe("");
  });

  it("rejects a position written as [lat, lng]", () => {
    const swapped = structuredClone(route7Line);
    swapped.geometry.coordinates[0] = [11.203314, 125.0016];
    expect(problems(RouteLineSchema, swapped)).toContain(
      "geometry.coordinates[0][1]",
    );
  });

  it("rejects a line with a single position", () => {
    const point = structuredClone(route7Line);
    point.geometry.coordinates = [[125.0016, 11.203314]];
    expect(problems(RouteLineSchema, point)).toContain("geometry.coordinates");
  });
});
