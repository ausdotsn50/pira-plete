import { notFound } from "next/navigation";

import { NewTripLink } from "@/components/NewTripLink";
import { RouteSketch } from "@/components/RouteSketch";
import { routeRepository } from "@/lib/data";
import { shortestForwardPass, stopsOnPass } from "@/lib/distance";
import { stopsAlongLine } from "@/lib/route-line";
import { routeSketch } from "@/lib/route-sketch";
import { isTripServed, searchLandmarks } from "@/lib/search";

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

/** Trip options (UC02, H03). A placeholder until UC02 builds it. */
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
    landmarks.find((landmark) => landmark.id === id)?.name;

  // The first route that serves the trip, the pass it rides, and its sketch
  // when the route has a line. UC07 shows every route that serves it.
  const trip = routes.flatMap((route) => {
    const stops = routeRepository.routeStops(route);
    const pass =
      route.circuit_km !== undefined &&
      shortestForwardPass(stops, route.circuit_km, from, to);
    if (!pass || route.circuit_km === undefined) return [];
    const line = routeRepository.routeLine(route);
    const sketch =
      line &&
      routeSketch(
        line,
        stopsAlongLine(line, stops, routeRepository.places()),
        pass,
        route.circuit_km,
      );
    return [
      {
        route,
        sketch,
        stops: stopsOnPass(stops, pass, route.circuit_km),
      },
    ];
  })[0];

  return (
    <main className="mx-auto flex w-full max-w-screen flex-col items-start gap-6 p-6">
      <NewTripLink />
      <h1 className="page-title">Trip options</h1>
      <dl className="flex flex-col gap-2">
        <div>
          <dt className="label text-kerb">From</dt>
          <dd className="body font-bold">{nameOf(from)}</dd>
        </div>
        <div>
          <dt className="label text-kerb">To</dt>
          <dd className="body font-bold">{nameOf(to)}</dd>
        </div>
      </dl>
      {trip?.sketch && (
        <RouteSketch
          sketch={trip.sketch}
          title={`Route ${trip.route.lptrp_no}, ${trip.route.name}, with ${nameOf(from)} to ${nameOf(to)} highlighted`}
        />
      )}
      {trip && (
        <section className="flex flex-col gap-2">
          <h2 className="label text-kerb">Stops on this trip</h2>
          <ol className="body flex flex-col gap-1">
            {trip.stops.map((stop) => (
              <li key={`${stop.place_id} ${stop.chainage_km}`}>
                {nameOf(stop.place_id) ?? stop.place_id}
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className="body text-kerb">Trip options are coming soon.</p>
    </main>
  );
}
