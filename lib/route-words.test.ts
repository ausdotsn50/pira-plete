import { describe, expect, it } from "vitest";

import { routeTitle, sectionHeading, vehicleText } from "./route-words";
import type { VehicleClass } from "./schema";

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
  const guide = (vehicle_class: VehicleClass) => ({
    vehicle_class,
    plate: "HVU429",
    case_no: "VIII-2015-0101",
  });

  it("names the vehicle types of the fare guides, never a vehicle the data doesn't know", () => {
    // Route 7 is "PUJ Class 2" and runs yellow multicabs, not jeepneys.
    expect(
      vehicleText({
        fare_guides: [guide("traditional_puj")],
        lptrp_mode: "PUJ Class 2",
      }),
    ).toBe("Traditional PUJ");
    expect(
      vehicleText({
        fare_guides: [guide("traditional_puj"), guide("aircon_modern_puj")],
        lptrp_mode: "PUJ Class 2",
      }),
    ).toBe("Traditional PUJ, aircon modern PUJ");
  });

  it("says just PUJ until a fare guide proves the vehicle type", () => {
    // Class 1 and 2 are vehicle sizes, not vehicle types.
    expect(vehicleText({ fare_guides: [], lptrp_mode: "PUJ Class 1" })).toBe(
      "PUJ",
    );
    expect(vehicleText({ fare_guides: [], lptrp_mode: "PUJ Class 2" })).toBe(
      "PUJ",
    );
  });

  it("names route 20's premium mini bus without its capacity", () => {
    expect(
      vehicleText({
        fare_guides: [],
        lptrp_mode: "Premium Mini Bus (35 capacity)",
      }),
    ).toBe("Premium mini bus");
  });
});

describe("sectionHeading", () => {
  it("names the vehicle type in the glossary's words, and counts the routes", () => {
    expect(sectionHeading("traditional_puj", 2)).toEqual({
      title: "Traditional jeepney",
      count: "2 routes",
    });
    expect(sectionHeading("aircon_modern_puj", 1)).toEqual({
      title: "Aircon modern jeepney",
      count: "1 route",
    });
    expect(sectionHeading("non_aircon_modern_puj", 3).title).toBe(
      "Non-aircon modern jeepney",
    );
  });
});
