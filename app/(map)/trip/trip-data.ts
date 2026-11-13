// What the trip pages (the options and each route's details) work out for a
// trip: every route that serves it, what it rides, its fare, and the stretch
// of its line the map draws. Server only; the sums live in lib/.
import { cacheLife } from "next/cache";

import { routeRepository } from "@/lib/data";
import { manilaDate } from "@/lib/dates";
import { stopsOnPass, tripBetween } from "@/lib/distance";
import { fare } from "@/lib/fare";
import type { TripHighlight } from "@/lib/map-style";
import { lineStretch, stopsAlongLine } from "@/lib/route-line";
import {
  BOARD_HERE_KM,
  chargedKm,
  pointOnRoute,
  type PointOnRoute,
} from "@/lib/route-point";
import { isPlaceId, osmIdFor, searchLandmarks } from "@/lib/search";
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

/** A place on the map from its id in an address, if there is one. */
function mapPlace(id: string) {
  if (!isPlaceId(id)) return undefined;
  const osmId = osmIdFor(id);
  const place = routeRepository
    .osmPlaces()
    .places.find((other) => other.osm_id === osmId);
  return (
    place && {
      id,
      name: place.name,
      coords: { lat: place.lat, lng: place.lng },
    }
  );
}

/** Whether an id in an address is a landmark on a shown route, or a place on the map. */
export function isKnownPlace(id: string): boolean {
  return (
    mapPlace(id) !== undefined ||
    searchLandmarks(routeRepository, shownRoutes()).some(
      (landmark) => landmark.id === id,
    )
  );
}

/**
 * The trip between two places, landmarks or anywhere else on the map: the
 * routes that ride it, cheapest first (UC07); the wrong-way walk when none does
 * but one goes the other way (decision 0008); and the places' names and pins.
 * A place off the matrix becomes a stop at its point on the route (decision
 * 0006), so its fare is an estimate between matrix km, and says so.
 */
export async function tripOptions(from: string, to: string) {
  const routes = shownRoutes();
  const places = routeRepository.places();
  const landmarks = searchLandmarks(routeRepository, routes);
  const points = [mapPlace(from), mapPlace(to)].flatMap((p) => p ?? []);
  const nameOf = (id: string) =>
    points.find((point) => point.id === id)?.name ??
    landmarks.find((landmark) => landmark.id === id)?.name ??
    id;
  const pinOf = (id: string) => {
    const coords =
      points.find((point) => point.id === id)?.coords ??
      places.find((place) => place.id === id)?.coords;
    return coords && ([coords.lng, coords.lat] as [number, number]);
  };
  const today = await todayInManila();

  const options = routes.flatMap((route) => {
    if (route.circuit_km === undefined) return [];
    const matrixStops = routeRepository.routeStops(route);
    const line = routeRepository.routeLine(route);
    const circuitKm = route.circuit_km;
    // Each place on the map as stops on this route, if it's close enough.
    const onRoute = points.flatMap(
      (point): (PointOnRoute & { placeId: string; name: string })[] => {
        const at =
          line && pointOnRoute(line, matrixStops, places, circuitKm, point);
        return at ? [{ ...at, placeId: point.id, name: point.name }] : [];
      },
    );
    const stops = [...matrixStops, ...onRoute.flatMap((at) => at.stops)];
    const trip = tripBetween(
      stops,
      circuitKm,
      [...places, ...points],
      from,
      to,
    );
    if (!trip) return [];
    // Every stop the ride passes, from boarding to getting off.
    const passStops = stopsOnPass(stops, trip.pass, circuitKm);
    const estimated = points.length > 0;
    const rideKm = km(chargedKm(trip.pass.rideKm));
    // The point on the line stands in for a place too far off it to board at.
    const near = (id: string) =>
      onRoute.some((at) => at.placeId === id && at.offKm > BOARD_HERE_KM)
        ? " near"
        : "";
    return [
      {
        route,
        trip,
        /** The whole km the fare is charged on. */
        rideKm,
        /** Worked out from a place's point on the route, not the matrix alone. */
        estimated,
        /**
         * The stops the ride passes in order, both ends included: matrix
         * landmarks, and a place on the map as a stop at its point on the
         * route.
         */
        stops: passStops,
        stretch:
          trip.kind === "ride" && line
            ? lineStretch(
                line,
                [
                  ...stopsAlongLine(line, matrixStops, places),
                  ...onRoute.flatMap((at) => at.onLine),
                ],
                trip.pass,
                circuitKm,
              )
            : undefined,
        /** The ride's two ends and stops, picked out on the options map. */
        highlight: {
          start: { role: `Board${near(from)}`, name: nameOf(from) },
          finish: { role: `Get off${near(to)}`, name: nameOf(to) },
          stopIds: passStops
            .map((stop) => stop.place_id)
            .filter((id) => id !== from && id !== to),
        } satisfies TripHighlight,
        // No fare class yet (no matrix has proven it), no fare: the options
        // page then says no LTFRB fare is published for this trip yet.
        price:
          trip.kind === "ride" && route.vehicle_class !== undefined
            ? fare(
                routeRepository.farePeriods(),
                rideKm,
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

  return { routes, rides, wrongWay, nameOf, pinOf, today };
}

/** One route's ride of a trip, as tripOptions() gives it. */
export type Ride = Awaited<ReturnType<typeof tripOptions>>["rides"][number];

/** The trip options page, with the map on the given route. */
export const optionsHref = (from: string, to: string, lptrpNo?: number) =>
  `/trip/${from}/${to}${lptrpNo === undefined ? "" : `?route=${lptrpNo}`}`;

/** The search with this trip filled in, to change either end. */
export const searchHref = (from: string, to: string) =>
  `/search?from=${from}&to=${to}`;

/** A route's details for the trip. */
export const detailsHref = (from: string, to: string, lptrpNo: number) =>
  `/trip/${from}/${to}/${lptrpNo}`;
