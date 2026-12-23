import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { FareSource } from "@/components/FareSource";
import { InfoNote } from "@/components/InfoNote";
import { MapTrip } from "@/components/MapTrip";
import { RoutePhotoCard } from "@/components/RoutePhotoCard";
import { RouteSheet } from "@/components/RouteSheet";
import { Tabs } from "@/components/Tabs";
import { TripFare } from "@/components/TripFare";
import { TripInfo } from "@/components/TripInfo";
import { routeRepository } from "@/lib/data";
import { routeTitle } from "@/lib/route-words";
import { isPlaceId } from "@/lib/search";
import { findOption, optionKey } from "@/lib/trip-options";

import { optionsHref, tripOptions } from "../../../trip-data";

export const metadata: Metadata = { title: "Trip details – Pira Plete" };

// Like the route pages: every listed page is prerendered, and the page reads
// its address outside a Suspense boundary on purpose, so a route that
// doesn't ride the trip still answers 404: there's nothing to show
// instantly anyway.
export const instant = false;

/**
 * Every option under every landmark pair the options page lists: each route
 * with each of its vehicle types ("7-aircon-modern"), and each route on its
 * own ("7"), the address from before vehicle types. An option that doesn't
 * ride the trip reaches notFound() while prerendering, so it's served as a
 * real 404.
 */
export function generateStaticParams() {
  return routeRepository
    .listRoutes({ includeIncomplete: true })
    .flatMap((route) => [
      { route: optionKey(route.lptrp_no) },
      ...route.fare_guides.map((guide) => ({
        route: optionKey(route.lptrp_no, guide.vehicle_class),
      })),
    ]);
}

/**
 * One option's details for a trip, one route with one vehicle type: the map
 * on the ride, and a sheet with the route's photo card and two tabs. It has
 * one fare and one fare guide, the option's own. An address with only the
 * route number opens the route's cheapest option. Fare has both fares and the coins to
 * have ready; Info has where the km comes from, the landmarks on
 * the way and who pays the discount.
 *
 * The sheet opens tall, since the fares are what the commuter came for, and
 * drags down as far as its photo card to show the ride on the map. Back
 * returns to the options with this route still picked.
 */
export default async function TripDetailsPage({
  params,
}: PageProps<"/trip/[from]/[to]/[route]">) {
  const { from, to, route: key } = await params;
  const { rides, nameOf } = await tripOptions(from, to);
  const ride = findOption(rides, key);
  if (!ride) notFound();

  const { route, price } = ride;
  const { title } = routeTitle(route.name);
  // Back to the options with this option still picked; the cheapest needs
  // no ?route.
  const back = optionsHref(from, to, ride === rides[0] ? undefined : ride.key);
  // A matrix landmark keeps its km on the route; a place on the map is a
  // stop at its point on the route, with no km of its own to show.
  const stops = ride.stops.map((stop) => ({
    name: nameOf(stop.place_id),
    km: isPlaceId(stop.place_id) ? undefined : stop.chainage_km,
  }));

  return (
    <>
      <BackButton href={back} label="Back to trip options" />
      {ride.stretch && (
        <MapTrip
          trip={{
            kind: "ride",
            lptrpNo: route.lptrp_no,
            stretch: ride.stretch,
            highlight: ride.highlight,
          }}
        />
      )}
      <RouteSheet
        label={route.name}
        opensAt="tall"
        footnote={price && <FareSource periods={[price.period]} />}
        header={
          // The route page's photo card: the name over the vehicle, or dark
          // with a faint bus without a photo. The full LPTRP name under it,
          // as on the route page; the vehicle class is in the fare source.
          <RoutePhotoCard
            photo={routeRepository.routePhoto(route)}
            title={title}
            caption={route.name}
            routeName={title}
            large
          />
        }
      >
        <div className="mt-4">
          <Tabs
            label="Trip details"
            panelClassName="pt-2"
            tabs={[
              {
                id: "fare",
                label: "Fare",
                panel: price ? (
                  <TripFare
                    fare={price}
                    rideKm={ride.rideKm}
                    estimated={ride.estimated}
                  />
                ) : (
                  <div className="pt-2">
                    <InfoNote>
                      No LTFRB fare is published for this trip yet.
                    </InfoNote>
                  </div>
                ),
              },
              {
                id: "info",
                label: "Info",
                panel: (
                  <TripInfo
                    rideKm={ride.rideKm}
                    estimated={ride.estimated}
                    period={price?.period}
                    stops={stops}
                  />
                ),
              },
            ]}
          />
        </div>
      </RouteSheet>
    </>
  );
}
