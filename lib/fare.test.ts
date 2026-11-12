import { describe, expect, expectTypeOf, it } from "vitest";

import { routeRepository } from "./data";
import { manilaDate } from "./dates";
import { earlierPeriod, fare, scheduledPeriod } from "./fare";
import { addOnFare, round25 } from "./test-fixtures";
import { km, type Centavos } from "./types";

// The committed data/fares.json, checked by parseDataset when data.ts loads.
const periods = routeRepository.farePeriods();

// Any day under the current ₱14 period.
const UNDER_14 = "2026-10-23";

const fareOn = (tripDate: string, distance: number) =>
  fare(periods, km(distance), "traditional_puj", tripDate);

describe("data/fares.json", () => {
  it("holds the two transcribed traditional PUJ periods", () => {
    expect(periods.map((period) => period.id)).toEqual([
      "trad-2023-10-08",
      "trad-2026-09-28",
    ]);
  });

  // The formula only checks the transcription; the app reads the tables.
  it.each(periods)(
    "T1: the add-on formula reproduces all 50 rows of $id, regular and discounted",
    (period) => {
      for (const row of period.table) {
        const distance = km(row.km);
        expect(
          addOnFare(period.regular, period.base_km, distance),
          `regular at ${row.km} km`,
        ).toBe(row.regular);
        expect(
          addOnFare(period.discounted, period.base_km, distance),
          `discounted at ${row.km} km`,
        ).toBe(row.discounted);
      }
    },
  );
});

describe("fare", () => {
  it("T2: a trip on 27 Sep 2026 uses the ₱13 table", () => {
    const result = fareOn("2026-09-27", 5);
    expect(result?.period.id).toBe("trad-2023-10-08");
    expect(result?.regular).toBe(1475);
    expect(result?.discounted).toBe(1175);
  });

  it("T2: a trip on 28 Sep 2026 uses the ₱14 table", () => {
    const result = fareOn("2026-09-28", 5);
    expect(result?.period.id).toBe("trad-2026-09-28");
    expect(result?.regular).toBe(1600);
    expect(result?.discounted).toBe(1275);
  });

  it("picks the latest period that has started, whatever order the file lists them in", () => {
    const reversed = [...periods].reverse();
    const result = fare(reversed, km(5), "traditional_puj", "2026-09-28");
    expect(result?.period.id).toBe("trad-2026-09-28");
  });

  it("gives the new fare to a trip just after midnight on the change day, Manila time", () => {
    const justAfterMidnight = new Date("2026-09-27T16:30:00Z"); // 12:30 am, 28 Sep in Manila
    expect(fareOn(manilaDate(justAfterMidnight), 5)?.regular).toBe(1600);
  });

  it("T3: the ₱13 table at 13 km gives ₱23.25 discounted, its own column, not 80% of the regular fare", () => {
    const result = fareOn("2025-01-15", 13);
    expect(result?.regular).toBe(2925);
    expect(result?.discounted).toBe(2325);
    // 80% of ₱29.25 is ₱23.40, which rounds to ₱23.50: not the LTFRB's fare.
    expect(round25(2925 * 0.8)).toBe(2350);
  });

  it("T3: the ₱14 table at 5 km gives 1600 and 1275 centavos", () => {
    const result = fareOn(UNDER_14, 5);
    expect(result?.regular).toBe(1600);
    expect(result?.discounted).toBe(1275);
  });

  it("gives the 50 km row", () => {
    const result = fareOn(UNDER_14, 50);
    expect(result?.regular).toBe(10600);
    expect(result?.discounted).toBe(8475);
  });

  it("gives no fare above 50 km, which the LTFRB guide doesn't cover", () => {
    expect(fareOn(UNDER_14, 51)).toBeUndefined();
  });

  it("gives no fare before the first period", () => {
    expect(fareOn("2023-10-07", 5)).toBeUndefined();
  });

  it("gives no fare for a vehicle class without a period", () => {
    expect(fare(periods, km(5), "modern_puj", UNDER_14)).toBeUndefined();
  });

  it("refuses a partial km or 0 km: whole km only", () => {
    expect(() => fareOn(UNDER_14, 4.5)).toThrow(RangeError);
    expect(() => fareOn(UNDER_14, 0)).toThrow(RangeError);
  });

  it("refuses a trip date that isn't YYYY-MM-DD", () => {
    expect(() => fareOn("28/09/2026", 5)).toThrow(RangeError);
    expect(() => fareOn("2026-9-28", 5)).toThrow(RangeError);
  });

  it("returns both fares as Centavos", () => {
    type Result = NonNullable<ReturnType<typeof fare>>;
    expectTypeOf<Result["regular"]>().toEqualTypeOf<Centavos>();
    expectTypeOf<Result["discounted"]>().toEqualTypeOf<Centavos>();
  });
});

describe("earlierPeriod (UC08)", () => {
  const [old, current] = periods;
  if (!old || !current) throw new Error("expected two periods");

  it("finds the 2023 rate before the 28 Sep 2026 one", () => {
    expect(earlierPeriod(periods, current)?.id).toBe("trad-2023-10-08");
  });

  it("has nothing before the first period on record", () => {
    expect(earlierPeriod(periods, old)).toBeUndefined();
  });

  it("ignores other vehicle classes", () => {
    const modern = {
      ...old,
      id: "modern",
      vehicle_class: "modern_puj" as const,
    };
    expect(earlierPeriod([modern, current], current)).toBeUndefined();
  });
});

describe("scheduledPeriod (UC08)", () => {
  it("has nothing scheduled after the current rate", () => {
    expect(
      scheduledPeriod(periods, "traditional_puj", UNDER_14),
    ).toBeUndefined();
  });

  it("names the next rate while the trip date is still before it", () => {
    expect(
      scheduledPeriod(periods, "traditional_puj", "2026-09-27")?.effective_from,
    ).toBe("2026-09-28");
  });

  it("picks the soonest of several scheduled rates", () => {
    const [, current] = periods;
    if (!current) throw new Error("expected two periods");
    const later = { ...current, id: "later", effective_from: "2027-01-01" };
    const sooner = { ...current, id: "sooner", effective_from: "2026-12-01" };
    expect(
      scheduledPeriod([...periods, later, sooner], "traditional_puj", UNDER_14)
        ?.id,
    ).toBe("sooner");
  });
});
