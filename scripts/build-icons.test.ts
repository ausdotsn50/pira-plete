import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { IONICONS } from "../components/icons.generated";

const ionicons = path.join(process.cwd(), "node_modules", "ionicons");

// The 32 icons in use (design-system.md §2b, and the admin's checkmark).
const IN_USE = [
  "add",
  "alert-circle-outline",
  "arrow-forward",
  "arrow-up",
  "bookmark",
  "bookmark-outline",
  "briefcase-outline",
  "bus-outline",
  "cash-outline",
  "checkmark",
  "checkmark-circle",
  "chevron-back",
  "chevron-down",
  "chevron-forward",
  "chevron-up",
  "close",
  "close-circle",
  "cloud-offline-outline",
  "home-outline",
  "information-circle",
  "information-circle-outline",
  "locate-outline",
  "location",
  "location-outline",
  "map-outline",
  "navigate",
  "radio-button-on",
  "remove",
  "search-outline",
  "time-outline",
  "walk-outline",
  "warning-outline",
];

describe("components/icons.generated.ts", () => {
  it("comes from Ionicons 8.1.0", () => {
    const { version } = JSON.parse(
      readFileSync(path.join(ionicons, "package.json"), "utf8"),
    ) as { version: string };
    expect(version).toBe("8.1.0");
  });

  it("holds exactly the 32 icons in use", () => {
    expect(Object.keys(IONICONS).sort()).toEqual(IN_USE);
  });

  it.each(Object.entries(IONICONS))(
    "has %s exactly as Ionicons ships it",
    (name, markup) => {
      const file = readFileSync(
        path.join(ionicons, "dist", "svg", `${name}.svg`),
        "utf8",
      );
      expect(markup).toBe(file);
    },
  );
});
