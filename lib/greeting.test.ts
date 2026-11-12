import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { manilaHour } from "./dates";
import { greetingFor, greetingScript } from "./greeting";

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

describe("greetingScript", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  // Runs the script as the browser would, with the clock at an instant and a
  // page that holds just the heading, still saying "Maupay!".
  function greetingAt(instant: Date, headingId = "greeting") {
    vi.setSystemTime(instant);
    const heading = { textContent: "Maupay!" };
    const page = {
      getElementById: (id: string) => (id === headingId ? heading : null),
    };
    const script = new Function("document", greetingScript("greeting")) as (
      document: typeof page,
    ) => void;
    script(page);
    return heading.textContent;
  }

  it("puts in the greeting for the hour in Manila", () => {
    // 22:47 UTC on 11 November is 06:47 on 12 November in Manila.
    expect(greetingAt(new Date("2026-11-11T22:47:00Z"))).toBe(
      "Maupay nga aga!",
    );
    // 02:59 UTC is 10:59 in Manila, still morning; a minute later, noon.
    expect(greetingAt(new Date("2026-11-12T02:59:00Z"))).toBe(
      "Maupay nga aga!",
    );
    expect(greetingAt(new Date("2026-11-12T03:00:00Z"))).toBe(
      "Maupay nga udto!",
    );
  });

  it("agrees with greetingFor and manilaHour at every hour", () => {
    for (let hour = 0; hour < 24; hour++) {
      const instant = new Date(Date.UTC(2026, 10, 12, hour, 37));
      expect(greetingAt(instant)).toBe(greetingFor(manilaHour(instant)));
    }
  });

  it("leaves the page alone when the heading isn't there", () => {
    expect(greetingAt(new Date("2026-11-12T03:00:00Z"), "other")).toBe(
      "Maupay!",
    );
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
