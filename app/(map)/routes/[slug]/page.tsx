import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { InfoNote } from "@/components/InfoNote";
import { RideStops } from "@/components/RideStops";
import { RoutePhotoCard } from "@/components/RoutePhotoCard";
import { RoutePlanSource } from "@/components/RoutePlanSource";
import { RouteSheet } from "@/components/RouteSheet";
import { routeRepository } from "@/lib/data";
import { routeHref } from "@/lib/route-map";
import { routeTitle, vehicleText } from "@/lib/route-words";

// Every LPTRP route has a page, complete or not: a route with only its LPTRP
// row shows that row. Trips and fares still use complete routes only.
const allRoutes = () => routeRepository.listRoutes({ includeIncomplete: true });

/** /routes/7-marasbaras: the LPTRP number, then the route's slug. */
const slugOf = (route: { lptrp_no: number; slug: string }) =>
  routeHref(route).replace("/routes/", "");

const routeFor = (slug: string) => allRoutes().find((r) => slugOf(r) === slug);

export function generateStaticParams() {
  return allRoutes().map((route) => ({ slug: slugOf(route) }));
}

export async function generateMetadata({
  params,
}: PageProps<"/routes/[slug]">): Promise<Metadata> {
  const route = routeFor((await params).slug);
  return {
    title: route ? `${routeTitle(route.name).title} – Pira Plete` : "Route",
  };
}

// Every route's page is prerendered from generateStaticParams. The page
// reads its address outside a Suspense boundary on purpose, so an unknown
// route still answers 404: there's nothing to show instantly anyway.
export const instant = false;

/**
 * A route's page, in a sheet that opens at half and drags between low, half
 * and tall (RouteSheet). Top to bottom, the same for every route, each part
 * shown when its data exists:
 *   1. its name, set as the Routes heading is: over its photo when there is
 *      one, at the photo card's 176px; on its own when there isn't (no dark
 *      card stands in: it would be the heaviest thing on the page and say
 *      nothing)
 *   2. two facts from the LTFRB route plan, in one ruled row, and the
 *      vehicle types of its LTFRB fare guides under them, when it has any,
 *      in the data's order: nothing says which type is more common. A
 *      route the route plan gives to another kind of vehicle (route 20's
 *      premium mini bus) says that jeepney fares don't apply
 *   3. its approved landmarks in order, with their km, when a fare-landmark
 *      matrix has given them; otherwise its streets in order, from the route
 *      plan, as a stand-in
 *   4. the route plan as its source, with the map credit
 * The map draws the route when it has a traced line; otherwise it shows the
 * whole city. A route without a matrix shows no fare, km or stop count.
 */
export default async function RoutePage({
  params,
}: PageProps<"/routes/[slug]">) {
  const route = routeFor((await params).slug);
  if (!route) notFound();

  const { title } = routeTitle(route.name);
  // The photo sits in a wide strip, so a side view first: it's wide, and its
  // side board carries the route's words.
  const photo = routeRepository.routePhoto(route, "side");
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
  const terminal = route.street_sequence[0];
  // Route 20 is a premium mini bus: the jeepney rates don't cover it.
  const notJeepney = !/^PUJ\b/i.test(route.lptrp_mode);

  return (
    <>
      <BackButton href="/routes" label="Back to routes" />
      <RouteSheet
        label={route.name}
        footnote={<RoutePlanSource />}
        header={
          photo ? (
            // With a photo, the name sits over it, on a shade at its foot.
            <RoutePhotoCard
              photo={photo}
              title={title}
              caption={route.name}
              routeName={title}
              large
            />
          ) : (
            // Without one, just the name: no dark card standing in for it.
            <div className="flex flex-col gap-1">
              <h1 className="text-[24px] leading-[1.2] font-extrabold">
                {title}
              </h1>
              <p className="body text-muted">{route.name}</p>
            </div>
          )
        }
      >
        {/* Two facts as one ruled row, no boxes: label under value on
            screen, label first for screen readers. */}
        <dl
          aria-label="About this route"
          className="mt-4 grid grid-cols-2 border-y border-line-card"
        >
          <div className="flex flex-col-reverse justify-end gap-0.5 py-3 pr-4">
            <dt className="caption text-muted">Length in the route plan</dt>
            <dd className="text-[17px] leading-[1.3] font-bold tabular-nums">
              {route.official_length_km} km
            </dd>
          </div>
          <div className="flex flex-col-reverse justify-end gap-0.5 border-l border-line-card py-3 pl-4">
            <dt className="caption text-muted">Vehicle class</dt>
            <dd className="text-[17px] leading-[1.3] font-bold">
              {route.lptrp_mode}
            </dd>
          </div>
          {route.fare_guides.length > 0 && (
            <div className="col-span-2 flex flex-col-reverse justify-end gap-0.5 border-t border-line-card py-3">
              <dt className="caption text-muted">LTFRB fare guides</dt>
              <dd className="text-[17px] leading-[1.3] font-bold">
                {vehicleText(route)}
              </dd>
            </div>
          )}
        </dl>
        {notJeepney && (
          <div className="mt-4">
            <InfoNote>Jeepney fares do not apply to this route.</InfoNote>
          </div>
        )}

        {names.length > 0 ? (
          // A fare-landmark matrix gives the approved landmarks with their
          // km: more exact than the route plan's streets, so they take
          // their place.
          <section aria-labelledby="route-landmarks" className="mt-6">
            <h2 id="route-landmarks" className="section-title">
              Approved landmarks in order
            </h2>
            <p className="caption text-muted">
              From {names[0]} and back, in the order of the LTFRB fare-landmark
              matrix
            </p>
            <div className="mt-3">
              <RideStops names={names} details={details} kind="loop" />
            </div>
          </section>
        ) : (
          // Without a matrix, the route plan's streets stand in for them.
          <section aria-labelledby="route-streets" className="mt-6">
            <h2 id="route-streets" className="section-title">
              Streets in order
            </h2>
            <p className="caption text-muted">
              From {terminal} and back, in the route plan’s order
            </p>
            <div className="mt-3">
              <RideStops names={route.street_sequence} kind="loop" />
            </div>
          </section>
        )}
      </RouteSheet>
    </>
  );
}
