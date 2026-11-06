import { dayBefore, formatDate } from "@/lib/dates";
import type { Fare } from "@/lib/fare";
import type { FarePeriod } from "@/lib/schema";

import { Money } from "./Money";
import { fareClassWords } from "./ProvenanceLine";

type FareBasisProps = {
  fare: Fare;
  /** The whole km ridden, from the route's fare-landmark matrix. */
  rideKm: number;
  /** The km measured along the route, when a place isn't on the matrix. */
  measuredKm?: number;
  /** The guide of the same vehicle class before this one, if any. */
  earlier?: FarePeriod;
};

/**
 * How the fare was found (UC03), on the Info tab: the km ridden and where it
 * comes from, the fare table row used, and the fare guide with its date.
 * The row is the one fare() read, so the numbers here are never worked out a
 * second time.
 */
export function FareBasis({
  fare,
  rideKm,
  measuredKm,
  earlier,
}: FareBasisProps) {
  const { period } = fare;
  return (
    <section aria-labelledby="fare-basis" className="flex flex-col gap-3">
      <h2 id="fare-basis" className="section-title">
        How this fare was found
      </h2>
      <dl className="flex flex-col divide-y divide-divider border-y border-divider">
        <Row label="Distance">
          {measuredKm === undefined ? (
            <>{rideKm} km, from the route’s LTFRB fare-landmark matrix</>
          ) : (
            <>
              About {measuredKm.toFixed(1)} km along the route, charged as{" "}
              {rideKm} km. Estimated between the LTFRB’s fare landmarks.
            </>
          )}
        </Row>
        <Row label="Fare table row">
          {rideKm} km: <Money amount={fare.regular} /> regular,{" "}
          <Money amount={fare.discounted} /> discounted
        </Row>
        <Row label="Source">
          {period.source.trim() ? (
            <>
              LTFRB {fareClassWords(period)} fare guide, effective{" "}
              {formatDate(period.effective_from)}
            </>
          ) : (
            "Source not recorded"
          )}
        </Row>
      </dl>
      {earlier && (
        <p className="caption text-muted">
          Earlier rate: the LTFRB fare guide effective{" "}
          {formatDate(earlier.effective_from)}, used until{" "}
          {formatDate(dayBefore(period.effective_from))}.
        </p>
      )}
    </section>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5">
      <dt className="caption text-muted">{label}</dt>
      <dd className="secondary">{children}</dd>
    </div>
  );
}
