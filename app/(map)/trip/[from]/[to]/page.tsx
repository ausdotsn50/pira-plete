import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { MapSheet } from "@/components/MapSheet";
import { MapTrip } from "@/components/MapTrip";
import { ProvenanceLine } from "@/components/ProvenanceLine";
import { RouteOptionCard } from "@/components/RouteOptionCard";
import { RoutePicker } from "@/components/RoutePicker";
import { TripField } from "@/components/TripField";
import { WrongWayNote } from "@/components/WrongWayNote";
import { routeRepository } from "@/lib/data";
import { manilaDate } from "@/lib/dates";
import { tripBetween } from "@/lib/distance";
import { fare, type Fare } from "@/lib/fare";
import { lineStretch, stopsAlongLine } from "@/lib/route-line";
import type { Route } from "@/lib/schema";
import { isTripServed, searchLandmarks } from "@/lib/search";
import { cheapestFirst, farePeriods } from "@/lib/trip-options";
import { km } from "@/lib/types";

const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * Every pair of landmarks on every route in data/, complete or not, so the
 * list is never empty (Cache Components needs at least one). Pairs no shown
 * route serves, the same place twice included, reach notFound() while
 * prerendering, so they're served as real 404s. An id that isn't a landmark
 * at all can't be listed here: it gets the not-found page with noindex, but
 * a 200 status, because the page has already started streaming.
 */
export function generateStaticParams() {
  const all = searchLandmarks(
    routeRepository,
    routeRepository.listRoutes({ includeIncomplete: true }),
  );
  return all.flatMap((from) => all.map((to) => ({ from: from.id, to: to.id })));
}

/**
 * Today in Manila, for picking the fare period. Cached so the page stays
 * prerendered, and refreshed hourly so a new LTFRB period applies within an
 * hour of midnight without a rebuild.
 */
async function todayInManila(): Promise<string> {
  "use cache";
  cacheLife("hours");
  return manilaDate(new Date());
}

/**
 * Trip options (UC02 part 1, H03 and H04, on the map since decision 0012):
 * the routes that serve the trip, each with its ride in whole matrix km and
 * both fares; or, for a backward trip on the one-way downtown loop, walk
 * guidance and no fare (decision 0008).
 */
export default async function TripPage({
  params,
}: PageProps<"/trip/[from]/[to]">) {
  const { from, to } = await params;
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
  if (!isTripServed(routeRepository, routes, from, to)) notFound();

  const landmarks = searchLandmarks(routeRepository, routes);
  const nameOf = (id: string) =>
    landmarks.find((landmark) => landmark.id === id)?.name ?? id;
  const places = routeRepository.places();
  const today = await todayInManila();

  // Every route that serves the trip (UC07): what it rides, its fare, and
  // the stretch of its line the map draws.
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

  // The routes that ride it, cheapest first; equal fares keep LPTRP order.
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
  // The walk the map draws instead: the wrong-way rule only applies when
  // both places have a pin (decision 0008), so both are found.
  const pinOf = (id: string) => {
    const coords = places.find((place) => place.id === id)?.coords;
    return coords && ([coords.lng, coords.lat] as [number, number]);
  };
  const walkFrom = pinOf(from);
  const walkTo = pinOf(to);
  const [first] = rides;
  const several = rides.length > 1;
  // What the map draws for each route, cheapest first.
  const trips = rides.flatMap((ride) =>
    ride.stretch
      ? [
          {
            kind: "ride" as const,
            lptrpNo: ride.route.lptrp_no,
            stretch: ride.stretch,
          },
        ]
      : [],
  );
  // Each LTFRB period once, under all the fares it priced.
  const periods = farePeriods(rides);

  return (
    <>
      <BackButton href="/search" label="Back to search" />
      <MapSheet label="Trip options">
        <h1 className="sr-only">Trip options</h1>
        <div className="mt-5">
          <TripField from={nameOf(from)} to={nameOf(to)} />
        </div>
        {!first && wrongWay && (
          <div className="mt-6">
            {walkFrom && walkTo && (
              <MapTrip trip={{ kind: "walk", from: walkFrom, to: walkTo }} />
            )}
            <WrongWayNote walkMinutes={wrongWay.walkMinutes} />
          </div>
        )}
        {first && (
          <>
            <p className="small mt-4 mb-2 text-kerb">
              {several
                ? `${rides.length} routes serve this trip, cheapest first`
                : "1 route serves this trip"}
            </p>
            {several ? (
              // Several routes: pick one, and the map draws it.
              <RoutePicker trips={trips}>
                {rides.map((ride) => (
                  <Option
                    key={ride.route.lptrp_no}
                    ride={ride}
                    pick={{ name: "route", checked: ride === first }}
                  />
                ))}
              </RoutePicker>
            ) : (
              // One route: the same card, chosen, and its trip on the map.
              <>
                {first.stretch && (
                  <MapTrip
                    trip={{
                      kind: "ride",
                      lptrpNo: first.route.lptrp_no,
                      stretch: first.stretch,
                    }}
                  />
                )}
                <Option ride={first} chosen />
              </>
            )}
            {periods.map((period) => (
              <div key={period.id} className="mt-4">
                <ProvenanceLine period={period} />
              </div>
            ))}
          </>
        )}
      </MapSheet>
    </>
  );
}

type Ride = {
  route: Route;
  price?: Fare;
  trip: { pass: { rideKm: number }; walkMinutes?: number };
};

/** One route's card, or a line saying it has no published fare yet. */
function Option({
  ride,
  chosen,
  pick,
}: {
  ride: Ride;
  chosen?: boolean;
  pick?: { name: string; checked: boolean };
}) {
  if (!ride.price) {
    return (
      <p className="body text-kerb">
        {ride.route.name}: no LTFRB fare is published for this trip yet.
      </p>
    );
  }
  return (
    <RouteOptionCard
      route={ride.route}
      fare={ride.price}
      rideKm={ride.trip.pass.rideKm}
      walkMinutes={ride.trip.walkMinutes}
      chosen={chosen}
      pick={pick}
    />
  );
}
