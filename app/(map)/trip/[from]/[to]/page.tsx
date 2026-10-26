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
import { isTripServed } from "@/lib/search";
import { farePeriods } from "@/lib/trip-options";

import {
  detailsHref,
  landmarkPairs,
  shownRoutes,
  tripOptions,
  type Ride,
} from "../../trip-data";

/**
 * Every pair of landmarks. Pairs no shown route serves, the same place twice
 * included, reach notFound() while prerendering, so they're served as real
 * 404s. An id that isn't a landmark at all can't be listed here: it gets the
 * not-found page with noindex, but a 200 status, because the page has
 * already started streaming.
 */
export function generateStaticParams() {
  return landmarkPairs();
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
  if (!isTripServed(routeRepository, shownRoutes(), from, to)) notFound();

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
            <p className="small mt-4 mb-2 text-muted">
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
      rideKm={ride.trip.pass.rideKm}
      walkMinutes={ride.trip.walkMinutes}
      chosen={chosen}
      pick={pick}
      detailsHref={detailsHref}
    />
  );
}
