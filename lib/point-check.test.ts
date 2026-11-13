import { describe, expect, it } from "vitest";

import {
  checkPoint,
  compassWord,
  walkMetres,
  type CheckLine,
} from "./point-check";
import { km } from "./types";

// About 0.009 degrees of latitude is 1 km in Tacloban.
const DEG_PER_KM = 1 / 110.574;
const north: CheckLine = {
  lptrpNo: 7,
  name: "Tacloban City – Marasbaras",
  coordinates: [
    [125.0, 11.2],
    [125.0, 11.21],
  ],
};
// The same street back south, a few metres over: a two-way stretch.
const andBack: CheckLine = {
  ...north,
  coordinates: [
    [125.0, 11.2],
    [125.0, 11.21],
    [125.00005, 11.21],
    [125.00005, 11.2],
  ],
};
const kmPerLng = 111.32 * Math.cos((11.205 * Math.PI) / 180);

describe("compassWord", () => {
  it.each([
    [0, "north"],
    [44, "northeast"],
    [90, "east"],
    [180, "south"],
    [-90, "west"],
    [350, "north"],
    [315, "northwest"],
  ])("%i degrees is %s", (bearing, word) => {
    expect(compassWord(bearing)).toBe(word);
  });
});

describe("checkPoint (UC05)", () => {
  it("finds a route 200 m away and the way it runs", () => {
    const spot = { lat: 11.205, lng: 125.0 + 0.2 / kmPerLng };
    const check = checkPoint([north], spot);
    expect(check.kind).toBe("near");
    if (check.kind !== "near") return;
    expect(check.offKm).toBeCloseTo(0.2, 2);
    expect(check.runs).toBe("north");
    expect(check.name).toBe("Tacloban City – Marasbaras");
  });

  it("says both ways on a two-way stretch", () => {
    const spot = { lat: 11.205, lng: 125.0 + 0.1 / kmPerLng };
    const check = checkPoint([andBack], spot);
    expect(check.kind === "near" && check.runs).toBe("both ways");
  });

  it("measures to the line's end when the spot is past it", () => {
    const spot = { lat: 11.21 + 0.1 * DEG_PER_KM, lng: 125.0 };
    const check = checkPoint([north], spot);
    expect(check.kind === "near" && check.offKm).toBeCloseTo(0.1, 2);
  });

  it("is off when no route is within 400 m", () => {
    const spot = { lat: 11.205, lng: 125.0 + 0.45 / kmPerLng };
    expect(checkPoint([north], spot)).toEqual({ kind: "off" });
  });

  it("is off with no routes", () => {
    expect(checkPoint([], { lat: 11.2, lng: 125 })).toEqual({ kind: "off" });
  });

  it("picks the nearer of two routes", () => {
    const other: CheckLine = {
      lptrpNo: 8,
      name: "Other",
      coordinates: [
        [125.002, 11.2],
        [125.002, 11.21],
      ],
    };
    const spot = { lat: 11.205, lng: 125.0019 };
    const check = checkPoint([north, other], spot);
    expect(check.kind === "near" && check.lptrpNo).toBe(8);
  });
});

describe("walkMetres", () => {
  it("rounds to the nearest 10 m, at least 10 m", () => {
    expect(walkMetres(km(0.1964))).toBe(200);
    expect(walkMetres(km(0.003))).toBe(10);
    expect(walkMetres(km(0.125))).toBe(130);
  });
});
