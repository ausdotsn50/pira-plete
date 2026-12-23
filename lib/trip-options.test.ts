import { describe, expect, it } from "vitest";

import { routeRepository } from "./data";
import { tripBetween } from "./distance";
import { fare } from "./fare";
import type { VehicleClass } from "./schema";
import {
  byVehicleType,
  cheapestFirst,
  faresDiffer,
  farePeriods,
  findOption,
  optionKey,
  vehicleFares,
  vehicleFromSlug,
  VEHICLE_SLUGS,
} from "./trip-options";
import { km } from "./types";

// Real fares from the current tables: traditional 5 km is ₱16.00 and 2 km
// is ₱14.00; aircon modern 2 km is ₱17.00. The sorting tests below use route
// numbers only, with made-up ride lengths; the last tests ride the real
// routes 7 and 9.
const priced = (rideKm: number, vehicleClass: VehicleClass) => {
  const price = fare(
    routeRepository.farePeriods(),
    km(rideKm),
    vehicleClass,
    "2026-10-26",
  );
  if (!price) throw new Error(`no fare for ${rideKm} km`);
  return price;
};
const option = (
  lptrpNo: number,
  rideKm?: number,
  vehicleClass: VehicleClass = "traditional_puj",
) => ({
  route: { lptrp_no: lptrpNo },
  price: rideKm === undefined ? undefined : priced(rideKm, vehicleClass),
  vehicleClass: rideKm === undefined ? undefined : vehicleClass,
});
const numbers = (options: { route: { lptrp_no: number } }[]) =>
  options.map((o) => o.route.lptrp_no);

describe("cheapestFirst", () => {
  it("puts the cheaper ride first", () => {
    const order = cheapestFirst([option(7, 5), option(9, 2)]);
    expect(order.map((o) => o.route.lptrp_no)).toEqual([9, 7]);
    expect(order.map((o) => o.price?.regular)).toEqual([1400, 1600]);
  });

  it("keeps LPTRP order when the fares are the same", () => {
    const order = cheapestFirst([option(9, 5), option(7, 5)]);
    expect(order.map((o) => o.route.lptrp_no)).toEqual([7, 9]);
  });

  it("puts a route with no fare yet last", () => {
    const order = cheapestFirst([option(7), option(9, 5)]);
    expect(order.map((o) => o.route.lptrp_no)).toEqual([9, 7]);
  });

  it("keeps the order of the vehicle types when the fare and route are the same", () => {
    // Made up: no aircon fare is ₱14.00, but a tie must still sort the same.
    const aircon = {
      ...option(7, 2),
      vehicleClass: "aircon_modern_puj" as const,
    };
    const order = cheapestFirst([aircon, option(7, 2)]);
    expect(order.map((o) => o.vehicleClass)).toEqual([
      "traditional_puj",
      "aircon_modern_puj",
    ]);
  });
});

describe("byVehicleType (#51)", () => {
  it("puts the section with the cheapest card first, and each card cheapest first", () => {
    const sections = byVehicleType([
      option(7, 5),
      option(4, 2, "aircon_modern_puj"),
      option(9, 2),
      option(16, 5, "aircon_modern_puj"),
    ]);
    // Traditional 2 km is ₱14.00, the cheapest card of all.
    expect(sections.map((section) => section.vehicleClass)).toEqual([
      "traditional_puj",
      "aircon_modern_puj",
    ]);
    expect(sections.map((section) => numbers(section.options))).toEqual([
      [9, 7],
      [4, 16],
    ]);
  });

  it("puts the aircon section first when it holds the cheapest card", () => {
    const sections = byVehicleType([
      option(7, 8),
      option(4, 2, "aircon_modern_puj"),
    ]);
    expect(sections.map((section) => section.vehicleClass)).toEqual([
      "aircon_modern_puj",
      "traditional_puj",
    ]);
  });

  it("has one section for one vehicle type, and none for a type with no option", () => {
    const sections = byVehicleType([option(9, 5), option(7, 5)]);
    expect(sections).toHaveLength(1);
    expect(sections[0]?.vehicleClass).toBe("traditional_puj");
    expect(numbers(sections[0]!.options)).toEqual([7, 9]);
  });

  it("puts the routes with no fare last, in a section of their own", () => {
    const sections = byVehicleType([option(12), option(7, 5)]);
    expect(sections.map((section) => section.vehicleClass)).toEqual([
      "traditional_puj",
      undefined,
    ]);
  });
});

describe("vehicleFares", () => {
  const route7 = routeRepository
    .listRoutes({ includeIncomplete: true })
    .find((route) => route.lptrp_no === 7)!;
  const periods = routeRepository.farePeriods();

  it("gives a fare for each vehicle type of the route that has a rate", () => {
    expect(
      vehicleFares(route7, periods, km(5), "2026-10-26").map(
        ({ vehicleClass, price }) => [
          vehicleClass,
          price.regular,
          price.discounted,
        ],
      ),
    ).toEqual([
      ["traditional_puj", 1600, 1275],
      ["aircon_modern_puj", 1950, 1550],
    ]);
  });

  it("gives no fare and no estimate for a type whose rate hasn't started", () => {
    // The aircon modern rate starts on 28 September 2026.
    expect(
      vehicleFares(route7, periods, km(5), "2026-09-27").map(
        ({ vehicleClass }) => vehicleClass,
      ),
    ).toEqual(["traditional_puj"]);
  });

  it("gives nothing for a type with no rate at all", () => {
    const nonAircon = {
      fare_guides: [
        {
          vehicle_class: "non_aircon_modern_puj" as const,
          plate: "NBB6990",
          case_no: "VIII-2019-0001",
        },
      ],
    };
    expect(vehicleFares(nonAircon, periods, km(5), "2026-10-26")).toEqual([]);
  });
});

describe("the vehicle type in an address", () => {
  it("reads back each slug", () => {
    for (const [type, slug] of Object.entries(VEHICLE_SLUGS)) {
      expect(vehicleFromSlug(slug)).toBe(type);
    }
  });

  it("reads nothing else", () => {
    expect(vehicleFromSlug("modern")).toBeUndefined();
    expect(vehicleFromSlug("traditional_puj")).toBeUndefined();
  });
});

describe("faresDiffer", () => {
  it("is true when one route costs less", () => {
    expect(faresDiffer([option(7, 5), option(9, 2)])).toBe(true);
  });

  it("is false when the fares are the same, or only one has a fare", () => {
    expect(faresDiffer([option(7, 5), option(9, 5)])).toBe(false);
    expect(faresDiffer([option(7, 5), option(12)])).toBe(false);
  });
});

// Route 9 is route 7's loop without the NIA stretch, and its own guide gives
// the same km from Robinsons as route 7's, so both serve Robinsons → SaveMore.
// Route 7 also has an aircon modern guide.
describe("a trip two routes serve, one of them with two vehicle types", () => {
  const places = routeRepository.places();
  // Complete routes only, as production lists them for trips.
  const complete = routeRepository.listRoutes({ includeIncomplete: false });
  const options = complete.flatMap((route) => {
    if (route.circuit_km === undefined) return [];
    const trip = tripBetween(
      routeRepository.routeStops(route),
      route.circuit_km,
      places,
      "robinsons-south",
      "savemore",
    );
    if (trip?.kind !== "ride") return [];
    return vehicleFares(
      route,
      routeRepository.farePeriods(),
      trip.pass.rideKm,
      "2026-10-26",
    ).map((each) => ({ route, rideKm: trip.pass.rideKm, ...each }));
  });
  const sections = byVehicleType(options);
  const cards = sections.flatMap((section) =>
    section.options.map((each) => [
      each.route.lptrp_no,
      each.vehicleClass,
      each.price.regular,
      each.price.discounted,
    ]),
  );

  it("is 5 km on routes 7 and 9, both complete, since both guides give the same km", () => {
    expect(options.map((each) => each.rideKm)).toEqual([5, 5, 5]);
  });

  it("shows three options: routes 7 and 9 traditional, then route 7 aircon modern", () => {
    expect(cards).toEqual([
      [7, "traditional_puj", 1600, 1275],
      [9, "traditional_puj", 1600, 1275],
      [7, "aircon_modern_puj", 1950, 1550],
    ]);
  });
});

// The landmarks of these two routes are all on a whole km, so the exact-km
// rule leaves every fare between them on its printed row.
describe.each([7, 9])("landmark fares on route %i", (lptrpNo) => {
  it("are the printed row of a whole km, for every pair", () => {
    const route = routeRepository
      .listRoutes({ includeIncomplete: false })
      .find((r) => r.lptrp_no === lptrpNo);
    if (
      !route?.circuit_km ||
      !route.fare_guides.some(
        (guide) => guide.vehicle_class === "traditional_puj",
      )
    ) {
      throw new Error(`no complete route ${lptrpNo}`);
    }
    const stops = routeRepository.routeStops(route);
    const ids = [...new Set(stops.map((stop) => stop.place_id))];
    let rides = 0;
    for (const from of ids) {
      for (const to of ids) {
        const trip = tripBetween(
          stops,
          route.circuit_km,
          routeRepository.places(),
          from,
          to,
        );
        if (trip?.kind !== "ride") continue;
        rides++;
        const price = fare(
          routeRepository.farePeriods(),
          trip.pass.rideKm,
          "traditional_puj",
          "2026-12-21",
        );
        const row = price?.period.table.find(
          (printed) => printed.km === trip.pass.rideKm,
        );
        expect(row, `${from} to ${to}`).toBeDefined();
        expect(price, `${from} to ${to}`).toMatchObject({
          regular: row?.regular,
          discounted: row?.discounted,
          calculated: false,
        });
      }
    }
    expect(rides).toBeGreaterThan(0);
  });
});

describe("farePeriods", () => {
  it("names a period once, however many fares it priced", () => {
    const periods = farePeriods([option(7, 5), option(9, 2), option(12)]);
    expect(periods).toHaveLength(1);
    expect(periods[0]?.id).toBe(priced(5, "traditional_puj").period.id);
  });

  it("names each vehicle type's period, in the order the fares use them", () => {
    const periods = farePeriods([
      option(7, 5),
      option(7, 5, "aircon_modern_puj"),
      option(9, 5),
    ]);
    expect(periods.map((period) => period.id)).toEqual([
      "trad-2026-09-28",
      "aircon-modern-2026-09-28",
    ]);
  });
});

describe("optionKey and findOption", () => {
  const options = [
    { key: optionKey(7, "traditional_puj"), route: { lptrp_no: 7 } },
    { key: optionKey(9, "traditional_puj"), route: { lptrp_no: 9 } },
    { key: optionKey(7, "aircon_modern_puj"), route: { lptrp_no: 7 } },
    { key: optionKey(12), route: { lptrp_no: 12 } },
  ];

  it("names the route and the vehicle type, or the route alone without a fare", () => {
    expect(options.map((option) => option.key)).toEqual([
      "7-traditional",
      "9-traditional",
      "7-aircon-modern",
      "12",
    ]);
  });

  it("finds the option of a key", () => {
    expect(findOption(options, "7-aircon-modern")).toBe(options[2]);
    expect(findOption(options, "12")).toBe(options[3]);
  });

  it("finds a route's cheapest option for an address from before vehicle types", () => {
    expect(findOption(options, "7")).toBe(options[0]);
  });

  it("finds nothing for an option the trip doesn't have", () => {
    expect(findOption(options, "9-aircon-modern")).toBeUndefined();
    expect(findOption(options, "10")).toBeUndefined();
    expect(findOption(options, "seven")).toBeUndefined();
  });
});
