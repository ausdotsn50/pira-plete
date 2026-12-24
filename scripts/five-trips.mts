// The five trips of each route that a person compares with the screen
// (docs/route-data-sop.md, step 6). They stay the same for the life of the
// route, so the same trips are checked again after every rate change. That is
// why the km are written down and the fares are not. The IDs are from
// data/places.json. A new route needs its five trips here.
import { tripBetween } from "../lib/distance";
import { fare } from "../lib/fare";
import { optionKey } from "../lib/trip-options";
import { km, type Km } from "../lib/types";
import {
  nameIn,
  type AppData,
  type RideFare,
  type RouteData,
} from "./guide-fares.mts";

type Trip<Kind extends string> = {
  kind: Kind;
  from: string;
  to: string;
  /** By the fare guide, never by the app. */
  km: Km;
};
type FiveTrips = [
  Trip<"under 4 km" | "another pair">,
  Trip<"over 4 km" | "another pair">,
  Trip<"full trip to downtown">,
  Trip<"full trip back">,
  Trip<"through downtown">,
];

export const FIVE_TRIPS: Record<number, FiveTrips> = {
  7: [
    {
      kind: "under 4 km",
      from: "aep-signshop",
      to: "sto-nino-church",
      km: km(3),
    },
    { kind: "over 4 km", from: "savemore", to: "robinsons-south", km: km(5) },
    { kind: "full trip to downtown", from: "nia", to: "savemore", km: km(7) },
    { kind: "full trip back", from: "savemore", to: "nia", km: km(7) },
    {
      kind: "through downtown",
      from: "robinsons-south",
      to: "corner-sto-nino-st",
      km: km(6),
    },
  ],
  8: [
    {
      kind: "under 4 km",
      from: "new-bus-terminal",
      to: "plaza-rizal",
      km: km(3),
    },
    // No ride on this route is over 4 km.
    { kind: "another pair", from: "quezon-blvd", to: "plaza-rizal", km: km(2) },
    {
      kind: "full trip to downtown",
      from: "new-bus-terminal",
      to: "savemore",
      km: km(3.9),
    },
    {
      kind: "full trip back",
      from: "savemore",
      to: "new-bus-terminal",
      km: km(2),
    },
    {
      kind: "through downtown",
      from: "plaza-rizal",
      to: "new-bus-terminal",
      km: km(2.9),
    },
  ],
  9: [
    {
      kind: "under 4 km",
      from: "kalipayan-road",
      to: "sto-nino-church",
      km: km(2),
    },
    {
      kind: "over 4 km",
      from: "sto-nino-church",
      to: "robinsons-south",
      km: km(6),
    },
    {
      kind: "full trip to downtown",
      from: "robinsons-south",
      to: "savemore",
      km: km(5),
    },
    {
      kind: "full trip back",
      from: "savemore",
      to: "robinsons-south",
      km: km(5),
    },
    {
      kind: "through downtown",
      from: "aep-signshop",
      to: "corner-sto-nino-st",
      km: km(5),
    },
  ],
  10: [
    { kind: "under 4 km", from: "savemore", to: "kalipayan-road", km: km(3) },
    { kind: "over 4 km", from: "savemore", to: "police-station", km: km(6) },
    {
      kind: "full trip to downtown",
      from: "dzr-airport",
      to: "savemore",
      km: km(8.8),
    },
    {
      kind: "full trip back",
      from: "savemore",
      to: "dzr-airport",
      km: km(8.8),
    },
    {
      kind: "through downtown",
      from: "lukban-st-junction-petron-gas-station",
      to: "aep-signshop",
      km: km(5.8),
    },
  ],
};

/** One of the five trips, as it should show on the trip page at `path`. */
export type ExpectedTrip = RideFare & { kind: string; path: string };

/**
 * The five trips of a route with the km written down and both fares at the
 * current rate. A trip that isn't a ride in the app, or that rides another
 * number of km there, is a problem.
 */
export function checkTrips({
  route,
  stops,
  places,
  standIns = [],
  periods,
  tripDate,
  vehicleClass,
}: RouteData & AppData): { problems: string[]; rides: ExpectedTrip[] } {
  const trips = FIVE_TRIPS[route.lptrp_no];
  if (!trips) {
    return {
      problems: ["No five trips are written down in scripts/five-trips.mts"],
      rides: [],
    };
  }

  const problems: string[] = [];
  const rides: ExpectedTrip[] = [];
  for (const expected of trips) {
    const from = nameIn(places, expected.from);
    const to = nameIn(places, expected.to);
    const trip = tripBetween(
      stops,
      route.circuit_km ?? 0,
      [...places, ...standIns],
      expected.from,
      expected.to,
    );
    if (trip?.kind !== "ride") {
      problems.push(`${from} to ${to} is not a ride in the app`);
      continue;
    }
    if (trip.pass.rideKm !== expected.km) {
      problems.push(
        `${from} to ${to} is ${trip.pass.rideKm} km in the app, not ${expected.km} km`,
      );
    }
    const price = fare(periods, expected.km, vehicleClass, tripDate);
    if (!price) {
      problems.push(`${from} to ${to}: no rate on ${tripDate}`);
      continue;
    }
    rides.push({
      kind: expected.kind,
      from,
      to,
      path: `/trip/${expected.from}/${expected.to}/${optionKey(route.lptrp_no, vehicleClass)}`,
      km: expected.km,
      regular: price.regular,
      discounted: price.discounted,
    });
  }
  return { problems, rides };
}
