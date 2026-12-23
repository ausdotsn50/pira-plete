import { describe, expect, expectTypeOf, it } from "vitest";

import { routeRepository } from "./data";
import { manilaDate } from "./dates";
import { addOnFare, earlierPeriod, fare, scheduledPeriod } from "./fare";
import { round25 } from "./test-fixtures";
import { centavos, km, type Centavos } from "./types";

// The committed data/fares.json, checked by parseDataset when data.ts loads.
const periods = routeRepository.farePeriods();

// Any day under the current ₱14 period.
const UNDER_14 = "2026-10-23";

const fareOn = (tripDate: string, distance: number) =>
  fare(periods, km(distance), "traditional_puj", tripDate);

describe("data/fares.json", () => {
  it("holds the two traditional periods and the aircon modern one, all transcribed", () => {
    expect(periods.map((period) => period.id)).toEqual([
      "trad-2023-10-08",
      "trad-2026-09-28",
      "aircon-modern-2026-09-28",
    ]);
  });

  // Nobody has found the aircon guide on the LTFRB website yet (#40).
  it("marks only the aircon modern rate as provisional", () => {
    expect(
      periods.filter((period) => period.provisional).map((period) => period.id),
    ).toEqual(["aircon-modern-2026-09-28"]);
  });

  // The formula prices a part km, so it must agree with every printed row.
  it.each(periods)(
    "T1: the add-on formula reproduces all 50 rows of $id, regular and discounted",
    (period) => {
      for (const row of period.table) {
        const distance = km(row.km);
        expect(
          addOnFare(period, period.regular, distance),
          `regular at ${row.km} km`,
        ).toBe(row.regular);
        expect(
          addOnFare(period, period.discounted, distance),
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

  it("gives no fare for a vehicle type without a period", () => {
    expect(
      fare(periods, km(5), "non_aircon_modern_puj", UNDER_14),
    ).toBeUndefined();
  });

  // ₱17.00 for the first 4 km, then ₱2.40 a km; discounted ₱13.60, then
  // ₱1.92 a km (#40).
  it("gives the aircon modern fare by its own rate", () => {
    expect(fare(periods, km(5), "aircon_modern_puj", UNDER_14)).toMatchObject({
      regular: 1950,
      discounted: 1550,
      calculated: false,
    });
    // 8.8 km: ₱17.00 + 4.8 × ₱2.40 = ₱28.52, to ₱28.50; discounted
    // ₱13.60 + 4.8 × ₱1.92 = ₱22.816, to ₱22.75.
    expect(fare(periods, km(8.8), "aircon_modern_puj", UNDER_14)).toMatchObject(
      {
        regular: 2850,
        discounted: 2275,
        calculated: true,
      },
    );
    expect(
      fare(periods, km(5), "aircon_modern_puj", "2026-09-27"),
    ).toBeUndefined();
  });

  // The worked examples of the rule: only the pesos are rounded.
  it.each([
    { distance: 8.8, regular: 2350, discounted: 1900 },
    { distance: 4.36, regular: 1475, discounted: 1175 },
    { distance: 5.8, regular: 1750, discounted: 1400 },
  ])(
    "charges a $distance km ride for the exact km, not the nearest whole km",
    ({ distance, regular, discounted }) => {
      const result = fareOn(UNDER_14, distance);
      expect(result?.regular).toBe(regular);
      expect(result?.discounted).toBe(discounted);
    },
  );

  it("charges the base fare for a part km under 4 km, even under 1 km", () => {
    for (const distance of [0.2, 3.9]) {
      const result = fareOn(UNDER_14, distance);
      expect(result?.regular).toBe(1400);
      expect(result?.discounted).toBe(1125);
    }
  });

  it("says a part-km fare is calculated, and a whole-km fare is the printed row", () => {
    expect(fareOn(UNDER_14, 8.8)?.calculated).toBe(true);
    expect(fareOn(UNDER_14, 9)?.calculated).toBe(false);
  });

  it("keeps the printed row for a whole km, whatever the formula would give", () => {
    const [, current] = periods;
    if (!current) throw new Error("expected two periods");
    // A row that differs from the formula, so the source of the fare shows.
    const table = current.table.map((row) =>
      row.km === 9 ? { ...row, regular: centavos(2425) } : row,
    );
    const result = fare(
      [{ ...current, table }],
      km(9),
      "traditional_puj",
      UNDER_14,
    );
    expect(result?.regular).toBe(2425);
  });

  it("gives no fare for a part km above 50 km", () => {
    expect(fareOn(UNDER_14, 49.9)?.regular).toBe(10575);
    expect(fareOn(UNDER_14, 50.1)).toBeUndefined();
  });

  it("refuses a ride of 0 km, or less, or no number", () => {
    expect(() => fareOn(UNDER_14, 0)).toThrow(RangeError);
    expect(() => fareOn(UNDER_14, -1.5)).toThrow(RangeError);
    expect(() => fareOn(UNDER_14, NaN)).toThrow(RangeError);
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

// Every part-km row of the 26 traditional LTFRB Region VIII fare guides,
// effective 3 October 2022, in centavos as printed. They are the evidence for
// the rule. The 2022 rate is only here: the app has no trips under it.
describe("the part-km rows of the 2022 fare guides", () => {
  const [old] = periods;
  if (!old) throw new Error("expected a period");
  // Only part km are asked of it, so its table's rows are never read.
  const rate2022 = {
    ...old,
    id: "trad-2022-10-03",
    effective_from: "2022-10-03",
    regular: { base: centavos(1200), per_km: centavos(180) },
    discounted: { base: centavos(960), per_km: centavos(144) },
  };
  const at2022 = (distance: number) =>
    fare([rate2022], km(distance), "traditional_puj", "2022-10-03");

  it.each([
    {
      distance: 5.5,
      regular: 1475,
      discounted: 1175,
      guide: "Robinsons Marasbaras to Robinsons Abucay",
    },
    {
      distance: 5.5,
      regular: 1475,
      discounted: 1175,
      guide: "Robinsons Abucay to Robinsons Marasbaras",
    },
    {
      distance: 3.9,
      regular: 1200,
      discounted: 950,
      guide: "New Bus Terminal to Tacloban",
    },
    {
      distance: 8.6,
      regular: 2025,
      discounted: 1625,
      guide: "Diit and PHHC to Tacloban",
    },
    {
      distance: 11.9,
      regular: 2625,
      discounted: 2100,
      guide: "San Juanico to Tacloban",
    },
    {
      distance: 6.7,
      regular: 1675,
      discounted: 1350,
      guide: "Tacloban to Caibaan",
    },
    {
      distance: 4.3,
      regular: 1250,
      discounted: 1000,
      guide: "Tacloban to Sagkahan",
    },
    {
      distance: 4.3,
      regular: 1250,
      discounted: 1000,
      guide: "Sagkahan to Tacloban",
    },
    {
      distance: 6.7,
      regular: 1675,
      discounted: 1350,
      guide: "Tacloban to Villa Dolina",
    },
    {
      distance: 6.7,
      regular: 1675,
      discounted: 1350,
      guide: "Villa Dolina to Tacloban",
    },
    {
      distance: 15.5,
      regular: 3275,
      discounted: 2625,
      guide: "Tacloban to Tagpuro",
    },
    {
      distance: 17.4,
      regular: 3600,
      discounted: 2900,
      guide: "Tagpuro to Tacloban",
    },
    {
      distance: 15.6,
      regular: 3300,
      discounted: 2625,
      guide: "New Kawayan to Tacloban",
    },
    {
      distance: 9.6,
      regular: 2200,
      discounted: 1775,
      guide: "Scandinavian to Tacloban",
    },
    {
      distance: 8.8,
      regular: 2075,
      discounted: 1650,
      guide: "Tacloban to the airport",
    },
    {
      distance: 8.8,
      regular: 2075,
      discounted: 1650,
      guide: "The airport to Tacloban",
    },
    {
      distance: 10.7,
      regular: 2400,
      discounted: 1925,
      guide: "Manlurip to Tacloban",
    },
    {
      distance: 10.7,
      regular: 2400,
      discounted: 1925,
      guide: "Manlurip to Tacloban, second plate",
    },
    {
      distance: 7.8,
      regular: 1875,
      discounted: 1500,
      guide: "Tacloban to San Jose",
    },
    {
      distance: 7.8,
      regular: 1875,
      discounted: 1500,
      guide: "San Jose to Tacloban",
    },
  ])(
    "$guide, $distance km: both fares as printed",
    ({ distance, regular, discounted }) => {
      const result = at2022(distance);
      expect(result?.regular).toBe(regular);
      expect(result?.discounted).toBe(discounted);
    },
  );

  // The Manlurip guide, on both of its plates, prints ₱20.75 discounted at
  // 10.2 km, more than its own ₱19.25 at 10.7 km: a print error.
  it("Tacloban to Manlurip, 10.2 km: the regular fare as printed, not the misprinted discounted one", () => {
    const result = at2022(10.2);
    expect(result?.regular).toBe(2325);
    expect(result?.discounted).toBe(1850);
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
      vehicle_class: "aircon_modern_puj" as const,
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
