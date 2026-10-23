import { describe, expect, it } from "vitest";

import { formatPeso } from "./money";
import { centavos } from "./types";

describe("formatPeso", () => {
  it("writes an official fare with two decimals", () => {
    expect(formatPeso(centavos(1525))).toBe("₱15.25");
    expect(formatPeso(centavos(1275))).toBe("₱12.75");
  });

  it("keeps the decimals on a whole-peso fare", () => {
    expect(formatPeso(centavos(1600))).toBe("₱16.00");
  });

  it("pads centavos under 10", () => {
    expect(formatPeso(centavos(5))).toBe("₱0.05");
    expect(formatPeso(centavos(0))).toBe("₱0.00");
  });

  it("handles the longest fare in the table", () => {
    expect(formatPeso(centavos(10600))).toBe("₱106.00");
  });

  it("refuses a negative amount", () => {
    expect(() => formatPeso(centavos(-100))).toThrow(RangeError);
  });
});
