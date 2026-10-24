import { describe, expect, it } from "vitest";

import { formatDate, manilaDate } from "./dates";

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
});
