import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { MapSheet } from "@/components/MapSheet";
import { MapTrip } from "@/components/MapTrip";
import { ProvenanceLine } from "@/components/ProvenanceLine";
import { RouteOptionCard } from "@/components/RouteOptionCard";
import { TripField } from "@/components/TripField";
import { WrongWayNote } from "@/components/WrongWayNote";
import { routeRepository } from "@/lib/data";
import { manilaDate } from "@/lib/dates";
import { tripBetween } from "@/lib/distance";
import { fare } from "@/lib/fare";
import { lineStretch, stopsAlongLine } from "@/lib/route-line";
import { isTripServed, searchLandmarks } from "@/lib/search";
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
  const rides = options
    .flatMap((option) =>
      option.trip.kind === "ride" ? [{ ...option, trip: option.trip }] : [],
    )
    .sort(
      (a, b) =>
        (a.price?.regular ?? Infinity) - (b.price?.regular ?? Infinity) ||
        a.route.lptrp_no - b.route.lptrp_no,
    );
  const wrongWay = options.flatMap((option) =>
    option.trip.kind === "wrongWay" ? [option.trip] : [],
  )[0];
  const [first] = rides;
  // Each LTFRB period once, under all the fares it priced.
  const periods = [
    ...new Map(
      rides.flatMap((ride) =>
        ride.price ? [[ride.price.period.id, ride.price.period] as const] : [],
      ),
    ).values(),
  ];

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
            <WrongWayNote walkMinutes={wrongWay.walkMinutes} />
          </div>
        )}
        {first && (
          <>
            {/* The map draws the cheapest ride; picking another comes next. */}
            {first.stretch && (
              <MapTrip lptrpNo={first.route.lptrp_no} stretch={first.stretch} />
            )}
            <p className="small mt-4 mb-2 text-kerb">
              {rides.length === 1
                ? "1 route serves this trip"
                : `${rides.length} routes serve this trip, cheapest first`}
            </p>
            <div className="flex flex-col gap-3">
              {rides.map((ride) =>
                ride.price ? (
                  <RouteOptionCard
                    key={ride.route.lptrp_no}
                    route={ride.route}
                    fare={ride.price}
                    from={nameOf(from)}
                    to={nameOf(to)}
                    rideKm={ride.trip.pass.rideKm}
                    walkMinutes={ride.trip.walkMinutes}
                  />
                ) : (
                  <p key={ride.route.lptrp_no} className="body text-kerb">
                    {ride.route.name}: no LTFRB fare is published for this trip
                    yet.
                  </p>
                ),
              )}
            </div>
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
