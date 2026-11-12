import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { LiveryLine } from "@/components/LiveryLine";
import { MapSheet } from "@/components/MapSheet";
import { RideStops } from "@/components/RideStops";
import { RoutePhotoCard } from "@/components/RoutePhotoCard";
import { routeRepository } from "@/lib/data";
import { routeHref } from "@/lib/route-map";
import { routeTitle } from "@/lib/route-words";

// Local development and Vercel previews also show routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

const shownRoutes = () =>
  routeRepository.listRoutes({ includeIncomplete: showIncomplete });

/** /routes/7-marasbaras: the LPTRP number, then the route's slug. */
const slugOf = (route: { lptrp_no: number; slug: string }) =>
  routeHref(route).replace("/routes/", "");

export function generateStaticParams() {
  return shownRoutes().map((route) => ({ slug: slugOf(route) }));
}

export const metadata: Metadata = { title: "Route – Pira Plete" };

// Every shown route's page is prerendered from generateStaticParams. The
// page reads its address outside a Suspense boundary on purpose, so an
// unknown route still answers 404: there's nothing to show instantly anyway.
export const instant = false;

/**
 * A route's page (UC05, decision 0010): the map draws the route alone with
 * its direction (the layout reads the number from the address); the sheet
 * has its photo, LPTRP number, vehicle, and stops in loop order with their
 * km on the fare-landmark matrix.
 */
export default async function RoutePage({
  params,
}: PageProps<"/routes/[slug]">) {
  const { slug } = await params;
  const route = shownRoutes().find((r) => slugOf(r) === slug);
  if (!route) notFound();

  const { title } = routeTitle(route.name);
  const places = new Map(
    routeRepository.places().map((place) => [place.id, place.name]),
  );
  const stops = [...routeRepository.routeStops(route)].sort(
    (a, b) => a.chainage_km - b.chainage_km,
  );
  const first = stops[0];
  // Round the loop, and back where it started.
  const names = stops.map((stop) => places.get(stop.place_id) ?? stop.place_id);
  const details = stops.map((stop) => `km ${stop.chainage_km}`);
  if (first && route.circuit_km !== undefined) {
    names.push(places.get(first.place_id) ?? first.place_id);
    details.push(`km ${route.circuit_km}`);
  }
  const unique = new Set(stops.map((stop) => stop.place_id)).size;

  return (
    <>
      <BackButton href="/routes" label="Back to routes" />
      <MapSheet label={route.name} size="tall">
        <div className="mt-5">
          <RoutePhotoCard
            photo={routeRepository.routePhoto(route)}
            title={title}
            caption={route.name}
            routeName={title}
          />
        </div>
        <div className="mt-4 flex flex-col gap-0.5">
          <p className="label">LPTRP route {route.lptrp_no}</p>
          <LiveryLine
            vehicleClass={route.vehicle_class}
            colour={route.livery_colour}
          />
          <p className="caption text-muted">
            Loop
            {route.circuit_km !== undefined && `, ${route.circuit_km} km`},{" "}
            {unique} stops
          </p>
        </div>
        <section
          aria-labelledby="route-stops"
          className="mt-5 flex flex-col gap-2"
        >
          <h2 id="route-stops" className="section-title">
            Stops in loop order
          </h2>
          <p className="caption text-muted">
            Km on the route’s LTFRB fare-landmark matrix. It runs one way, so a
            place it passes twice is listed twice.
          </p>
          <RideStops names={names} details={details} kind="loop" />
        </section>
      </MapSheet>
    </>
  );
}
