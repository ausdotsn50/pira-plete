import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import placeKinds from "../lib/place-kinds.json";

// The sprite is built by scripts/build-map-icons.mts. If a kind gets an icon
// and the sprite isn't rebuilt, the map shows that place with no icon at all.
const icons = [placeKinds.default_icon, ...Object.keys(placeKinds.icons)];

describe("public/map/places", () => {
  it.each([
    ["places.json", 1, 22],
    ["places@2x.json", 2, 44],
  ])("%s has every icon at its size", (file, pixelRatio, size) => {
    const sprite = JSON.parse(
      readFileSync(`public/map/${file}`, "utf8"),
    ) as Record<string, { pixelRatio: number; width: number }>;
    expect(Object.keys(sprite).sort()).toEqual(
      icons.map((icon) => `place-${icon}`).sort(),
    );
    for (const entry of Object.values(sprite)) {
      expect(entry.pixelRatio).toBe(pixelRatio);
      expect(entry.width).toBe(size);
    }
  });

  it("only uses icons Ionicons has", () => {
    for (const icon of icons) {
      expect(() =>
        readFileSync(`node_modules/ionicons/dist/svg/${icon}.svg`),
      ).not.toThrow();
    }
  });
});
