import { describe, expect, it } from "vitest";

import { routeRepository } from "../data";
import { fingerprint } from "./fingerprint";

const [, guide2026] = routeRepository.farePeriods();

describe("record fingerprint", () => {
  it("is the same for the same guide, read twice", () => {
    expect(fingerprint(guide2026)).toBe(
      fingerprint(structuredClone(guide2026)),
    );
    expect(fingerprint(guide2026)).toMatch(/^[0-9a-f]{16}$/);
  });

  it("changes when one rate changes: ₱14.00 to ₱14.50", () => {
    const corrected = {
      ...guide2026!,
      regular: { ...guide2026!.regular, base: 1450 },
    };
    expect(fingerprint(corrected)).not.toBe(fingerprint(guide2026));
  });

  it("tells no line apart from a line", () => {
    expect(fingerprint(undefined)).not.toBe(fingerprint(null));
    expect(fingerprint(undefined)).toMatch(/^[0-9a-f]{16}$/);
  });
});
