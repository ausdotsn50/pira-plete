import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { InfoNote } from "@/components/InfoNote";
import { MapSheet } from "@/components/MapSheet";
import { MapTrip } from "@/components/MapTrip";
import { RoutePhotoCard } from "@/components/RoutePhotoCard";
import { Tabs } from "@/components/Tabs";
import { routeRepository } from "@/lib/data";
import { routeTitle, vehicleText } from "@/lib/route-words";

import { optionsHref, tripOptions } from "../../../trip-data";

export const metadata: Metadata = { title: "Trip details – Pira Plete" };

// Like the route pages: every listed page is prerendered, and the page reads
// its address outside a Suspense boundary on purpose, so a route that
// doesn't ride the trip still answers 404: there's nothing to show
// instantly anyway.
export const instant = false;

/**
 * Every route under every landmark pair the options page lists. A route
 * that doesn't ride the trip reaches notFound() while prerendering, so it's
 * served as a real 404.
 */
export function generateStaticParams() {
  return routeRepository
    .listRoutes({ includeIncomplete: true })
    .map((route) => ({ route: String(route.lptrp_no) }));
}

/**
 * One route's details for a trip (board 10, decision 0012): the map on the
 * ride, the route's photo card with its name, and the Fare and Info tabs,
 * still to be designed.
 */
export default async function TripDetailsPage({
  params,
}: PageProps<"/trip/[from]/[to]/[route]">) {
  const { from, to, route: lptrpNo } = await params;
  const { rides } = await tripOptions(from, to);
  const ride = rides.find(
    (option) => String(option.route.lptrp_no) === lptrpNo,
  );
  if (!ride) notFound();

  const { route } = ride;
  const { title } = routeTitle(route.name);
  // Back to the options with this route still picked; the cheapest needs no
  // ?route.
  const back = optionsHref(
    from,
    to,
    ride === rides[0] ? undefined : route.lptrp_no,
  );

  return (
    <>
      <BackButton href={back} label="Back to trip options" />
      {ride.stretch && (
        <MapTrip
          trip={{
            kind: "ride",
            lptrpNo: route.lptrp_no,
            stretch: ride.stretch,
          }}
        />
      )}
      <MapSheet label={route.name} size="tall">
        {/* The route's photo card, as on the routes list (decision 0010):
            the vehicle's photo, or without one, dark with a faint bus. */}
        <div className="mt-5">
          <RoutePhotoCard
            photo={routeRepository.routePhoto(route)}
            title={title}
            caption={`${vehicleText(route)}, ${route.name}`}
            routeName={title}
          />
        </div>
        <div className="mt-6">
          <Tabs
            label="Trip details"
            tabs={[
              {
                id: "fare",
                label: "Fare",
                panel: (
                  <InfoNote>
                    Coming soon: the fare for this ride and its source.
                  </InfoNote>
                ),
              },
              {
                id: "info",
                label: "Info",
                panel: (
                  <InfoNote>
                    Coming soon: the stops on this ride, and how to spot its
                    vehicle.
                  </InfoNote>
                ),
              },
            ]}
          />
        </div>
      </MapSheet>
    </>
  );
}
