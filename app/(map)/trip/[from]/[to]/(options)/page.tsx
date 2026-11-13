import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { MapSheet } from "@/components/MapSheet";
import { MapTrip } from "@/components/MapTrip";
import { InfoNote } from "@/components/InfoNote";
import { RememberTrip } from "@/components/RememberTrip";
import { RouteOptionCard } from "@/components/RouteOptionCard";
import { RoutePicker } from "@/components/RoutePicker";
import { RouteSheet } from "@/components/RouteSheet";
import { WrongWayNote } from "@/components/WrongWayNote";
import { routeRepository } from "@/lib/data";
import { isPlaceId, isTripServed } from "@/lib/search";
import { faresDiffer } from "@/lib/trip-options";

import {
  detailsHref,
  isKnownPlace,
  landmarkPairs,
  searchHref,
  shownRoutes,
  tripOptions,
  type Ride,
} from "../../../trip-data";

// Landmark pairs are prerendered; a trip from any other place on the map is
// worked out on its first visit (decision 0014), so the page reads its address
// outside a Suspense boundary on purpose: nothing to show instantly anyway.
export const instant = false;

/**
 * Every pair of landmarks. Pairs no shown route serves, the same place twice
 * included, reach notFound() while prerendering, so they're served as real
 * 404s. An id that isn't a landmark or a place on the map can't be listed here:
 * it gets the not-found page with noindex, but a 200 status, because the page
 * has already started streaming.
 */
export function generateStaticParams() {
  return landmarkPairs();
}

/**
 * Trip options (UC02 part 1, boards F1 and F2, on the map since decision
 * 0012): the routes that serve the trip, each with its ride in whole matrix
 * km and both fares; or, for a backward trip on the one-way downtown loop,
 * walk guidance and no fare (decision 0008).
 *
 * The sheet opens with how many routes serve the trip, the commuter's first
 * question, and the trip under it, so they can check it's the one they
 * searched. Each route's fare guide is cited on its details, not here: the
 * routes of one trip can be different vehicles, with different guides.
 */
export default async function TripPage({
  params,
}: PageProps<"/trip/[from]/[to]">) {
  const { from, to } = await params;
  const offMatrix = isPlaceId(from) || isPlaceId(to);
  if (from === to || !isKnownPlace(from) || !isKnownPlace(to)) notFound();
  if (!offMatrix && !isTripServed(routeRepository, shownRoutes(), from, to)) {
    notFound();
  }

  const { rides, wrongWay, nameOf, pinOf } = await tripOptions(from, to);
  // The walk the map draws for a wrong-way trip: the rule only applies when
  // both places have a pin (decision 0008), so both are found.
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
            highlight: ride.highlight,
          },
        ]
      : [],
  );

  // The routes that serve the trip, or why none does. A few lines, so the
  // sheet just fits them.
  if (!first) {
    return (
      <>
        <BackButton href={searchHref(from, to)} label="Back to search" />
        <MapSheet label="Trip options">
          {/* Fades in over the loading placeholder (loading.tsx). */}
          <div className="flex flex-col motion-safe:animate-fade-in">
            <h1 className="sr-only">
              Trip options, {nameOf(from)} to {nameOf(to)}
            </h1>
            <RememberTrip from={from} to={to} />
            {!wrongWay && (
              <div className="mt-6">
                <InfoNote>
                  No route passes near both {nameOf(from)} and {nameOf(to)}.
                </InfoNote>
              </div>
            )}
            {wrongWay && (
              <div className="mt-6">
                {walkFrom && walkTo && (
                  <MapTrip
                    trip={{
                      kind: "walk",
                      from: walkFrom,
                      to: walkTo,
                      highlight: {
                        start: { role: "From", name: nameOf(from) },
                        finish: { role: "To", name: nameOf(to) },
                        stopIds: [],
                      },
                    }}
                  />
                )}
                <WrongWayNote walkMinutes={wrongWay.walkMinutes} />
              </div>
            )}
          </div>
        </MapSheet>
      </>
    );
  }

  return (
    <>
      <BackButton href={searchHref(from, to)} label="Back to search" />
      {/* A sheet that drags (RouteSheet), so a long list of routes can't
          cover the ride: it opens no taller than half the screen, the cards
          scroll inside it, and it drags up to show them all or down to its
          heading to show the whole ride. */}
      <RouteSheet
        label="Trip options"
        header={
          // 22px extra bold over a 14px line, 4px apart, then 20px to the
          // cards (16 here, 4 above the cards): one group, then the cards.
          // All that shows at the lowest height, so the sheet still says
          // what it is.
          <div className="flex flex-col gap-1 pb-4 motion-safe:animate-fade-in">
            <h1 className="sheet-title tracking-[-0.01em]">
              {several
                ? `${rides.length} routes serve this trip`
                : "1 route serves this trip"}
            </h1>
            <p className="small text-muted">
              {nameOf(from)} to {nameOf(to)}
              {faresDiffer(rides) && ", cheapest first"}
            </p>
          </div>
        }
      >
        {/* Fades in over the loading placeholder (loading.tsx). 4px of room
            above the first card, inside the scrolling part: its 2px border
            is half outline, and its focus ring reaches 4px out, and the
            scrolling part cuts off whatever pokes past its top. */}
        <div className="flex flex-col pt-1 motion-safe:animate-fade-in">
          <RememberTrip from={from} to={to} />
          {several ? (
            // Several routes: pick one, and the map draws it.
            <RoutePicker trips={trips}>
              {rides.map((ride) => (
                <Option
                  key={ride.route.lptrp_no}
                  ride={ride}
                  pick={{ name: "route", checked: ride === first }}
                  detailsHref={detailsHref(from, to, ride.route.lptrp_no)}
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
                    highlight: first.highlight,
                  }}
                />
              )}
              <Option
                ride={first}
                chosen
                detailsHref={detailsHref(from, to, first.route.lptrp_no)}
              />
            </>
          )}
        </div>
      </RouteSheet>
    </>
  );
}

/** One route's card, or a line saying it has no published fare yet. */
function Option({
  ride,
  chosen,
  pick,
  detailsHref,
}: {
  ride: Ride;
  chosen?: boolean;
  pick?: { name: string; checked: boolean };
  detailsHref: string;
}) {
  if (!ride.price) {
    return (
      <p className="body text-muted">
        {ride.route.name}: no LTFRB fare is published for this trip yet.
      </p>
    );
  }
  return (
    <RouteOptionCard
      route={ride.route}
      fare={ride.price}
      // The same photo as the route's row in the Routes list.
      photo={routeRepository.routePhoto(ride.route)}
      rideKm={ride.rideKm}
      about={ride.estimated}
      walkMinutes={ride.trip.walkMinutes}
      chosen={chosen}
      pick={pick}
      detailsHref={detailsHref}
    />
  );
}
