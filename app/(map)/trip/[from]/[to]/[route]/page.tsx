import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { DiscountNote } from "@/components/DiscountNote";
import { FareBasis } from "@/components/FareBasis";
import { FareDisplay } from "@/components/FareDisplay";
import { InfoNote } from "@/components/InfoNote";
import { LiveryLine } from "@/components/LiveryLine";
import { MapSheet } from "@/components/MapSheet";
import { MapTrip } from "@/components/MapTrip";
import { PayBox } from "@/components/PayBox";
import { ProvenanceLine } from "@/components/ProvenanceLine";
import { RideStops } from "@/components/RideStops";
import { RoutePhotoCard } from "@/components/RoutePhotoCard";
import { Tabs } from "@/components/Tabs";
import { routeRepository } from "@/lib/data";
import { stopsOnPass } from "@/lib/distance";
import { earlierPeriod, scheduledPeriod } from "@/lib/fare";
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
 * ride, the route's photo card with its name, and the Fare and Info tabs.
 * Fare (UC02, UC04, UC08, UC10): both official fares, their source, and the
 * whole-peso amount to have ready. Info (UC03, UC04): how the fare was
 * found, the ride's stops and vehicle, and who gets the discount.
 */
export default async function TripDetailsPage({
  params,
}: PageProps<"/trip/[from]/[to]/[route]">) {
  const { from, to, route: lptrpNo } = await params;
  const { rides, nameOf, today } = await tripOptions(from, to);
  const ride = rides.find(
    (option) => String(option.route.lptrp_no) === lptrpNo,
  );
  if (!ride) notFound();

  const { route, price } = ride;
  const { rideKm, estimated } = ride;
  const periods = routeRepository.farePeriods();
  // A newer LTFRB guide that hasn't started yet (UC08).
  const next = scheduledPeriod(periods, route.vehicle_class, today);
  // The places this ride passes, boarding to getting off. An end that's a
  // place off the matrix isn't among the route's stops, so it joins them here.
  const routeStops = routeRepository.routeStops(route);
  const ends = [ride.trip.pass.from, ride.trip.pass.to].filter(
    (end) => !routeStops.includes(end),
  );
  const stops = stopsOnPass(
    [...routeStops, ...ends],
    ride.trip.pass,
    route.circuit_km ?? ride.trip.pass.rideKm,
  ).map((stop) => nameOf(stop.place_id));
  const { title } = routeTitle(route.name);
  const photo = routeRepository.routePhoto(route);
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
            photo={photo}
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
                panel: price ? (
                  <div className="flex flex-col gap-4">
                    <p className="small text-muted">
                      {nameOf(from)} to {nameOf(to)},{" "}
                      {estimated ? "about " : ""}
                      {rideKm} km ride
                    </p>
                    <FareDisplay fare={price} />
                    <ProvenanceLine period={price.period} next={next} />
                    <PayBox
                      regular={price.regular}
                      discounted={price.discounted}
                    />
                  </div>
                ) : (
                  <InfoNote>
                    {title}: no LTFRB fare is published for this trip yet.
                  </InfoNote>
                ),
              },
              {
                id: "info",
                label: "Info",
                panel: (
                  <div className="flex flex-col gap-6">
                    {price && (
                      <FareBasis
                        fare={price}
                        rideKm={rideKm}
                        measuredKm={
                          estimated ? ride.trip.pass.rideKm : undefined
                        }
                        earlier={earlierPeriod(periods, price.period)}
                      />
                    )}
                    <section
                      aria-labelledby="this-ride"
                      className="flex flex-col gap-3"
                    >
                      <h2 id="this-ride" className="section-title">
                        This ride
                      </h2>
                      <div className="flex flex-col gap-0.5">
                        <p className="secondary">
                          LPTRP route {route.lptrp_no}, {route.name}
                        </p>
                        <LiveryLine
                          vehicleClass={route.vehicle_class}
                          colour={route.livery_colour}
                        />
                      </div>
                      <RideStops names={stops} />
                    </section>
                    <div className="border-t border-divider pt-5">
                      <DiscountNote />
                    </div>
                  </div>
                ),
              },
            ]}
          />
        </div>
      </MapSheet>
    </>
  );
}
