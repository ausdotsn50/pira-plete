import { describe, expect, it } from "vitest";

import { manilaHour } from "./dates";
import { greetingFor } from "./greeting";

describe("greetingFor", () => {
  it("says good morning, noon, afternoon or evening by the hour", () => {
    expect(greetingFor(6)).toBe("Maupay nga aga!");
    expect(greetingFor(12)).toBe("Maupay nga udto!");
    expect(greetingFor(15)).toBe("Maupay nga kulop!");
    expect(greetingFor(19)).toBe("Maupay nga gab-i!");
  });

  it("changes on the hour", () => {
    expect(greetingFor(4)).toBe("Maupay nga gab-i!");
    expect(greetingFor(5)).toBe("Maupay nga aga!");
    expect(greetingFor(10)).toBe("Maupay nga aga!");
    expect(greetingFor(11)).toBe("Maupay nga udto!");
    expect(greetingFor(14)).toBe("Maupay nga kulop!");
    expect(greetingFor(18)).toBe("Maupay nga gab-i!");
  });
});

describe("manilaHour", () => {
  it("reads the hour in Manila, whatever the device's time zone", () => {
    // 06:30 UTC is 14:30 in Manila (UTC+8).
    expect(manilaHour(new Date("2026-10-26T06:30:00Z"))).toBe(14);
    // 17:10 UTC on the 26th is 01:10 on the 27th in Manila.
    expect(manilaHour(new Date("2026-10-26T17:10:00Z"))).toBe(1);
  });
});
