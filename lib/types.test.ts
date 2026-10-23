import { describe, expect, it } from "vitest";

import { centavos, km, type Centavos, type Km } from "./types";

// Stand-ins for any function that takes a fare or a distance.
const asFare = (fare: Centavos): Centavos => fare;
const asDistance = (distance: Km): Km => distance;

describe("Centavos and Km", () => {
  it("are plain numbers at runtime", () => {
    expect(centavos(1275)).toBe(1275);
    expect(km(4.5)).toBe(4.5);
  });

  it("rejects a fraction of a centavo", () => {
    expect(() => centavos(1275.5)).toThrow(RangeError);
  });

  // Each @ts-expect-error fails `pnpm typecheck` if its line ever compiles.
  it("can't be mixed with each other or with a bare number", () => {
    // @ts-expect-error: a distance is not a fare.
    asFare(km(4));
    // @ts-expect-error: a fare is not a distance.
    asDistance(centavos(1600));
    // @ts-expect-error: a bare number has to go through centavos() first.
    asFare(1600);

    expect(asFare(centavos(1600))).toBe(1600);
    expect(asDistance(km(4))).toBe(4);
  });
});
