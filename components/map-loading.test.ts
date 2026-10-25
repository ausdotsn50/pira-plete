import { describe, expect, it } from "vitest";

import { chosenRoute, readMapColours, waitForMap } from "./map-loading";

describe("waitForMap", () => {
  it("loads the map straight away on a normal connection", () => {
    expect(waitForMap({ effectiveType: "4g" })).toBe(false);
    expect(waitForMap({ effectiveType: "3g", saveData: false })).toBe(false);
  });

  it("loads it straight away where the browser can't tell (Safari, Firefox)", () => {
    expect(waitForMap(undefined)).toBe(false);
  });

  it("waits with data saving on", () => {
    expect(waitForMap({ effectiveType: "4g", saveData: true })).toBe(true);
  });

  it("waits on 2G", () => {
    expect(waitForMap({ effectiveType: "2g" })).toBe(true);
    expect(waitForMap({ effectiveType: "slow-2g" })).toBe(true);
  });
});

describe("chosenRoute", () => {
  it("reads the route number from a route page's address", () => {
    expect(chosenRoute("/routes/7-marasbaras")).toBe(7);
    expect(chosenRoute("/routes/19-sagkahan")).toBe(19);
  });

  it("chooses no route on the home or the routes list", () => {
    expect(chosenRoute("/")).toBeUndefined();
    expect(chosenRoute("/routes")).toBeUndefined();
  });

  it("isn't fooled by a number elsewhere in the address", () => {
    expect(chosenRoute("/trip/robinsons/savemore")).toBeUndefined();
    expect(chosenRoute("/routes/7x")).toBeUndefined();
  });
});

describe("readMapColours", () => {
  // The values app/globals.css sets.
  const tokens: Record<string, string> = {
    "--concrete": " #edeeef",
    "--bay": " #bfddf0",
    "--surface": " #ffffff",
    "--line": " #dcdfe3",
    "--line-card": " #e1e4e8",
    "--kerb": " #5f646b",
    "--asphalt": " #23262b",
  };

  it("reads each colour from its variable, without the leading space", () => {
    expect(readMapColours((variable) => tokens[variable] ?? "")).toEqual({
      concrete: "#edeeef",
      bay: "#bfddf0",
      surface: "#ffffff",
      line: "#dcdfe3",
      lineCard: "#e1e4e8",
      kerb: "#5f646b",
      asphalt: "#23262b",
    });
  });

  it("names the variable that's missing", () => {
    const withoutBay = (variable: string) =>
      variable === "--bay" ? "" : (tokens[variable] ?? "");
    expect(() => readMapColours(withoutBay)).toThrow(
      "The map needs --bay, set in globals.css",
    );
  });
});
