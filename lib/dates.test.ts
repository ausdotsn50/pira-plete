import { describe, expect, it } from "vitest";

import { dayBefore, formatDate, formatManilaTime, manilaDate } from "./dates";

// Manila is UTC+8 all year, so midnight in Manila is 4 pm UTC the day before.
describe("manilaDate", () => {
  it("is still 27 Sep at 11:59:59 pm in Manila", () => {
    expect(manilaDate(new Date("2026-09-27T15:59:59Z"))).toBe("2026-09-27");
  });

  it("turns to 28 Sep at midnight in Manila", () => {
    expect(manilaDate(new Date("2026-09-27T16:00:00Z"))).toBe("2026-09-28");
  });

  it("writes the month and day with two digits", () => {
    expect(manilaDate(new Date("2027-01-05T02:00:00Z"))).toBe("2027-01-05");
  });
});

describe("formatDate", () => {
  it("writes a date in words, day first", () => {
    expect(formatDate("2026-09-28")).toBe("28 September 2026");
    expect(formatDate("2022-10-03")).toBe("3 October 2022");
  });

  it("shortens the month to three letters for small print", () => {
    expect(formatDate("2026-09-28", { short: true })).toBe("28 Sep 2026");
    expect(formatDate("2023-10-08", { short: true })).toBe("8 Oct 2023");
  });
});

describe("dayBefore", () => {
  it("steps back one day", () => {
    expect(dayBefore("2026-09-28")).toBe("2026-09-27");
  });

  it("crosses month and year ends, and leap days", () => {
    expect(dayBefore("2026-10-01")).toBe("2026-09-30");
    expect(dayBefore("2026-01-01")).toBe("2025-12-31");
    expect(dayBefore("2028-03-01")).toBe("2028-02-29");
  });
});

describe("formatManilaTime", () => {
  it("says a moment in Manila time, the way people read it", () => {
    // 08:05 UTC is 4:05 pm in Manila, the same day.
    expect(formatManilaTime(new Date(Date.UTC(2026, 10, 13, 8, 5)))).toBe(
      "13 Nov 2026, 4:05 pm",
    );
    // 17:30 UTC on the 12th is already 1:30 am on the 13th in Manila.
    expect(formatManilaTime(new Date(Date.UTC(2026, 10, 12, 17, 30)))).toBe(
      "13 Nov 2026, 1:30 am",
    );
  });
});
