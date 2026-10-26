import { describe, expect, it } from "vitest";

import { routeTitle, vehicleText } from "./route-words";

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
  it("names the fare class, never a vehicle the data doesn't know", () => {
    // Route 7 is "PUJ Class 2" and runs yellow multicabs, not jeepneys.
    expect(vehicleText({ vehicle_class: "traditional_puj" })).toBe(
      "Traditional PUJ",
    );
    expect(vehicleText({ vehicle_class: "modern_puj" })).toBe("Modern PUJ");
  });
});
