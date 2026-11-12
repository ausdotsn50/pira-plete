import { describe, expect, it } from "vitest";

import { formatPeso, formatWholePeso, wholePeso } from "./money";
import { centavos, type Centavos } from "./types";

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

describe("wholePeso (UC10)", () => {
  it.each([
    [1600, 1600],
    [1275, 1300],
    [1125, 1100],
    [1150, 1200],
    [1625, 1600],
    [0, 0],
  ])("%i centavos is %i to have ready", (amount, expected) => {
    expect(wholePeso(centavos(amount))).toBe(expected);
  });

  it("refuses a negative amount", () => {
    expect(() => wholePeso(-1 as Centavos)).toThrow(RangeError);
  });
});

describe("formatWholePeso", () => {
  it("writes whole pesos without decimals", () => {
    expect(formatWholePeso(centavos(1300))).toBe("₱13");
  });

  it("refuses an amount with centavos", () => {
    expect(() => formatWholePeso(centavos(1275))).toThrow(RangeError);
  });
});
