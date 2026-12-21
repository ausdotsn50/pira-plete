import { formatDate } from "@/lib/dates";
import { formatKm } from "@/lib/distance";
import type { FarePeriod } from "@/lib/schema";
import type { Km } from "@/lib/types";

import { cx } from "./cx";
import { RideStops } from "./RideStops";

type TripInfoProps = {
  /** The exact km the fare is charged on. */
  rideKm: Km;
  /** The km comes from a place's point on the route. */
  estimated: boolean;
  /** The LTFRB fare guide the fare comes from, when there is a fare. */
  period?: FarePeriod;
  /**
   * The stops the ride passes, in order, both ends included. A matrix
   * landmark has its km on the route; a place on the map has none of its
   * own, so it shows without one.
   */
  stops: readonly { name: string; km?: number }[];
};

/**
 * A trip's Info tab, by the questions behind the fare: where the km comes
 * from and which guide prices it, the landmarks on the way, so a commuter
 * can follow the ride, and who pays the discounted fare.
 *
 * The two facts are a list of terms, label left and value right, so they
 * read as a reference and not as fares.
 */
export function TripInfo({ rideKm, estimated, period, stops }: TripInfoProps) {
  const facts = [
    {
      term: "Distance",
      value: estimated
        ? `About ${formatKm(rideKm)} km, estimated between landmarks`
        : `${formatKm(rideKm)} km, Tacloban City fare-landmark matrix`,
    },
    ...(period
      ? [
          {
            term: "Fare guide",
            value: `LTFRB, effective ${formatDate(period.effective_from, { short: true })}`,
          },
        ]
      : []),
  ];
  return (
    <>
      <dl className="flex flex-col">
        {facts.map((fact, i) => (
          <div
            key={fact.term}
            className={cx(
              "flex justify-between gap-3 py-2",
              i < facts.length - 1 && "border-b border-line-card",
            )}
          >
            <dt className="small shrink-0 text-muted">{fact.term}</dt>
            <dd className="secondary text-right font-bold">{fact.value}</dd>
          </div>
        ))}
      </dl>

      {stops.length > 1 && (
        <section aria-labelledby="ride-landmarks" className="mt-6">
          <h2 id="ride-landmarks" className="section-title">
            Landmarks on this ride
          </h2>
          <div className="mt-2">
            <RideStops
              names={stops.map((stop) => stop.name)}
              details={stops.map((stop) =>
                stop.km === undefined ? "" : `km ${stop.km}`,
              )}
            />
          </div>
        </section>
      )}

      <section aria-labelledby="ride-discount" className="mt-6">
        <h2 id="ride-discount" className="section-title">
          20% discount
        </h2>
        <p className="secondary mt-1 leading-normal">
          Students, senior citizens and PWDs pay 20% less, every day, including
          weekends and holidays.
        </p>
      </section>
    </>
  );
}
