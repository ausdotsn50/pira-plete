import { describe, expect, it } from "vitest";

import { routeTitle, vehicleKind, vehicleText } from "./route-words";

// Names as LTFRB MC 2024-035 prints them.
describe("routeTitle", () => {
  it("drops “Tacloban City –”, which every downtown route shares", () => {
    expect(routeTitle("Tacloban City – Marasbaras")).toEqual({
      title: "Marasbaras",
    });
    expect(routeTitle("Tacloban City – Robinsons South")).toEqual({
      title: "Robinsons South",
    });
  });

  it("puts a “via” part on its own line", () => {
    expect(routeTitle("Tacloban City – Manlurip via Apitong")).toEqual({
      title: "Manlurip",
      detail: "via Apitong",
    });
    expect(
      routeTitle("Tacloban City – Camansihay via Ridgeview Subdivision"),
    ).toEqual({ title: "Camansihay", detail: "via Ridgeview Subdivision" });
  });

  it("keeps the phases that tell routes 12 and 13 apart", () => {
    expect(
      routeTitle("Tacloban City – V&G Subdivision (Phase 1,2,3,5,6)"),
    ).toEqual({ title: "V&G Subdivision", detail: "Phase 1, 2, 3, 5, 6" });
    expect(
      routeTitle("Tacloban City – V&G Subdivision (Phase 4, 4 Ext, 2B, 3B)"),
    ).toEqual({ title: "V&G Subdivision", detail: "Phase 4, 4 Ext, 2B, 3B" });
  });

  it("leaves a name without the downtown start, or with several brackets, whole", () => {
    expect(routeTitle("Robinsons South – Robinsons Norte")).toEqual({
      title: "Robinsons South – Robinsons Norte",
    });
    const route20 =
      "P2P DZR Airport – South Transport Terminal (Robinsons South) – New Bus Terminal (Robinsons North)";
    expect(routeTitle(route20)).toEqual({ title: route20 });
  });
});

describe("vehicleText", () => {
  it("names the vehicle a commuter looks for, by its LPTRP class", () => {
    expect(vehicleText({ lptrp_mode: "PUJ Class 2" })).toBe("Jeepney");
    expect(vehicleText({ lptrp_mode: "PUJ Class 1" })).toBe("Multicab");
  });

  it("puts the colour first, as a word, when it's known", () => {
    expect(
      vehicleText({ lptrp_mode: "PUJ Class 1", livery_colour: "yellow" }),
    ).toBe("Yellow multicab");
  });

  it("names any other mode as the LPTRP prints it", () => {
    expect(vehicleText({ lptrp_mode: "Premium Mini Bus (35 capacity)" })).toBe(
      "Premium mini bus (35 capacity)",
    );
  });
});

describe("vehicleKind", () => {
  it("sorts routes into jeepneys and multicabs by LPTRP class", () => {
    expect(vehicleKind({ lptrp_mode: "PUJ Class 2" })).toBe("jeepney");
    expect(vehicleKind({ lptrp_mode: "PUJ Class 1" })).toBe("multicab");
    expect(
      vehicleKind({ lptrp_mode: "Premium Mini Bus (35 capacity)" }),
    ).toBeUndefined();
  });
});
