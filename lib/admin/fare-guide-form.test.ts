import { describe, expect, it } from "vitest";

import { routeRepository } from "../data";
import {
  fareGuideFields,
  guideStatus,
  parseFareGuideForm,
  pesosToCentavos,
  tableFromRates,
} from "./fare-guide-form";

const [guide2023, guide2026] = routeRepository.farePeriods();

describe("fare guide form (UC21, UC23)", () => {
  it("works out both printed tables from their regular rates, row for row", () => {
    expect(tableFromRates(guide2023!)).toEqual(guide2023!.table);
    expect(tableFromRates(guide2026!)).toEqual(guide2026!.table);
  });

  it("reads the 28 Sep 2026 guide back from its rates, as computed", () => {
    const parsed = parseFareGuideForm(
      fareGuideFields(guide2026!),
      "2026-09-28",
    );
    expect(parsed).toEqual({
      ok: true,
      value: { ...guide2026, table_origin: "computed" },
    });
  });

  it("works out km 5 as ₱16.00 regular and ₱12.75 discounted", () => {
    const parsed = parseFareGuideForm(
      { ...fareGuideFields(guide2026!), effective_from: "2026-12-01" },
      "2026-11-13",
    );
    expect(parsed.ok && parsed.value.table[4]).toEqual({
      km: 5,
      regular: 1600,
      discounted: 1275,
    });
  });

  it("refuses a backdated guide (TS21: 1 Oct 2026 on 28 Oct)", () => {
    const parsed = parseFareGuideForm(
      { ...fareGuideFields(guide2026!), effective_from: "2026-10-01" },
      "2026-10-28",
    );
    expect(parsed).toEqual({
      ok: false,
      errors: { effective_from: "A fare guide can’t be backdated." },
    });
  });

  it("says what's wrong with a rate or the base km", () => {
    const parsed = parseFareGuideForm(
      {
        ...fareGuideFields(guide2026!),
        effective_from: "2026-12-01",
        regular_per_km: "two",
        base_km: "0",
      },
      "2026-11-13",
    );
    expect(parsed).toEqual({
      ok: false,
      errors: {
        regular_per_km: "Write it like 14.00.",
        base_km: "Use a whole number of km.",
      },
    });
  });

  it("takes the discounted rates as 20% off the regular ones", () => {
    const parsed = parseFareGuideForm(
      { ...fareGuideFields(guide2023!), effective_from: "2026-12-01" },
      "2026-11-13",
    );
    expect(parsed.ok && parsed.value.discounted).toEqual(guide2023!.discounted);
  });

  it("reads pesos as printed", () => {
    expect(pesosToCentavos("16.00")).toBe(1600);
    expect(pesosToCentavos("₱12.75")).toBe(1275);
    expect(pesosToCentavos("16")).toBe(1600);
    expect(pesosToCentavos("sixteen")).toBeUndefined();
  });

  it("says which guide is current, scheduled or past (TS22)", () => {
    const all = routeRepository.farePeriods();
    expect(guideStatus(guide2023!, all, "2026-11-13")).toBe("past");
    expect(guideStatus(guide2026!, all, "2026-11-13")).toBe("current");
    expect(guideStatus(guide2026!, all, "2026-09-27")).toBe("scheduled");
  });
});
