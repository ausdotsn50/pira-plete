import { describe, expect, it } from "vitest";

import { km, peso, type Km, type Peso } from "./types";

// Stand-ins for any function that takes a fare or a distance.
const asFare = (fare: Peso): Peso => fare;
const asDistance = (distance: Km): Km => distance;

describe("Peso and Km", () => {
  it("are plain numbers at runtime", () => {
    expect(peso(12.75)).toBe(12.75);
    expect(km(4.5)).toBe(4.5);
  });

  // Each @ts-expect-error fails `pnpm typecheck` if its line ever compiles.
  it("can't be mixed with each other or with a bare number", () => {
    // @ts-expect-error: a distance is not a fare.
    asFare(km(4));
    // @ts-expect-error: a fare is not a distance.
    asDistance(peso(16));
    // @ts-expect-error: a bare number has to go through peso() first.
    asFare(16);

    expect(asFare(peso(16))).toBe(16);
    expect(asDistance(km(4))).toBe(4);
  });

  it("fails on purpose", () => {
    expect(1).toBe(2);
  });
});
