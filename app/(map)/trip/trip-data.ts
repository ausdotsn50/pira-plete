// What the trip pages (the options and each route's details) work out for a
// trip: every route that serves it, what it rides, its fare, and the stretch
// of its line the map draws. Server only; the sums live in lib/.
import { cacheLife } from "next/cache";

import { routeRepository } from "@/lib/data";
import { manilaDate } from "@/lib/dates";
import { tripBetween } from "@/lib/distance";
import { fare } from "@/lib/fare";
import { lineStretch, stopsAlongLine } from "@/lib/route-line";
import { searchLandmarks } from "@/lib/search";
import { cheapestFirst } from "@/lib/trip-options";
import { km } from "@/lib/types";

// Local development and Vercel previews also show routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

export const shownRoutes = () =>
  routeRepository.listRoutes({ includeIncomplete: showIncomplete });

/**
 * Every pair of landmarks on every route in data/, complete or not, so the
 * list is never empty (Cache Components needs at least one).
 */
export function landmarkPairs() {
  const all = searchLandmarks(
    routeRepository,
    routeRepository.listRoutes({ includeIncomplete: true }),
  );
  return all.flatMap((from) => all.map((to) => ({ from: from.id, to: to.id })));
}

/**
 * Today in Manila, for picking the fare period. Cached so the pages stay
 * prerendered, and refreshed hourly so a new LTFRB period applies within an
 * hour of midnight without a rebuild.
 */
export async function todayInManila(): Promise<string> {
  "use cache";
  cacheLife("hours");
  return manilaDate(new Date());
}

/**
 * The trip from one landmark to another: the routes that ride it, cheapest
 * first (UC07); the wrong-way walk when none does but one goes the other way
 * (decision 0008); and the landmarks' names and pins.
 */
export async function tripOptions(from: string, to: string) {
  const routes = shownRoutes();
  const places = routeRepository.places();
  const landmarks = searchLandmarks(routeRepository, routes);
  const nameOf = (id: string) =>
    landmarks.find((landmark) => landmark.id === id)?.name ?? id;
  const pinOf = (id: string) => {
    const coords = places.find((place) => place.id === id)?.coords;
    return coords && ([coords.lng, coords.lat] as [number, number]);
  };
  const today = await todayInManila();

  const options = routes.flatMap((route) => {
    if (route.circuit_km === undefined) return [];
    const stops = routeRepository.routeStops(route);
    const trip = tripBetween(stops, route.circuit_km, places, from, to);
    if (!trip) return [];
    const line = routeRepository.routeLine(route);
    return [
      {
        route,
        trip,
        stretch:
          trip.kind === "ride" && line
            ? lineStretch(
                line,
                stopsAlongLine(line, stops, places),
                trip.pass,
                route.circuit_km,
              )
            : undefined,
        price:
          trip.kind === "ride"
            ? fare(
                routeRepository.farePeriods(),
                km(trip.pass.rideKm),
                route.vehicle_class,
                today,
              )
            : undefined,
      },
    ];
  });

  // A route that only goes the other way here is left out while another
  // rides it; when none does, the wrong-way note shows once.
  const rides = cheapestFirst(
    options.flatMap((option) =>
      option.trip.kind === "ride" ? [{ ...option, trip: option.trip }] : [],
    ),
  );
  const wrongWay = options.flatMap((option) =>
    option.trip.kind === "wrongWay" ? [option.trip] : [],
  )[0];

  return { routes, rides, wrongWay, nameOf, pinOf };
}

/** One route's ride of a trip, as tripOptions() gives it. */
export type Ride = Awaited<ReturnType<typeof tripOptions>>["rides"][number];

/** The trip options page, with the map on the given route. */
export const optionsHref = (from: string, to: string, lptrpNo?: number) =>
  `/trip/${from}/${to}${lptrpNo === undefined ? "" : `?route=${lptrpNo}`}`;

/** A route's details for the trip. */
export const detailsHref = (from: string, to: string, lptrpNo: number) =>
  `/trip/${from}/${to}/${lptrpNo}`;
