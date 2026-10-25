import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";

import { ProvenanceLine } from "@/components/ProvenanceLine";
import { RouteOptionCard } from "@/components/RouteOptionCard";
import { RouteSketch } from "@/components/RouteSketch";
import { TripHeader } from "@/components/TripHeader";
import { WrongWayNote } from "@/components/WrongWayNote";
import { routeRepository } from "@/lib/data";
import { manilaDate } from "@/lib/dates";
import { stopsOnPass, tripBetween } from "@/lib/distance";
import { fare } from "@/lib/fare";
import { stopsAlongLine } from "@/lib/route-line";
import { routeSketch } from "@/lib/route-sketch";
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
 * Trip options (UC02 part 1, H03 and H04): the route that serves the trip,
 * its ride in whole matrix km and both fares; or, for a backward trip on the
 * one-way downtown loop, walk guidance and no fare (decision 0008).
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

  // Every route that serves the trip (UC07): what it rides, its fare, and its
  // sketch.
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
        stops: stopsOnPass(stops, trip.pass, route.circuit_km),
        sketch:
          trip.kind === "ride" && line
            ? routeSketch(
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
    <div className="mx-auto flex min-h-dvh w-full max-w-screen flex-col bg-shoulder">
      <TripHeader from={nameOf(from)} to={nameOf(to)} />
      <main className="flex flex-col gap-3 px-4 pt-4.5 pb-5">
        <h1 className="sr-only">Trip options</h1>
        {!first && wrongWay && (
          <WrongWayNote walkMinutes={wrongWay.walkMinutes} />
        )}
        {first && (
          <>
            <p className="secondary px-1 text-kerb">
              {rides.length === 1
                ? "1 route serves this trip"
                : `${rides.length} routes serve this trip, cheapest first`}
            </p>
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
            {first.sketch && (
              <RouteSketch
                sketch={first.sketch}
                title={`Route ${first.route.lptrp_no}, ${first.route.name}, with ${nameOf(from)} to ${nameOf(to)} highlighted`}
              />
            )}
            <section className="flex flex-col gap-2 px-1 pt-2">
              <h2 className="label text-kerb">Stops on this trip</h2>
              <ol className="body flex flex-col gap-1">
                {first.stops.map((stop) => (
                  <li key={`${stop.place_id} ${stop.chainage_km}`}>
                    {nameOf(stop.place_id)}
                  </li>
                ))}
              </ol>
            </section>
            {periods.map((period) => (
              <div key={period.id} className="px-1 pt-2">
                <ProvenanceLine period={period} />
              </div>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
