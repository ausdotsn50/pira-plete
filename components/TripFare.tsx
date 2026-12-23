import { formatKm } from "@/lib/distance";
import type { Fare } from "@/lib/fare";
import { formatWholePeso, wholePeso } from "@/lib/money";
import type { Km } from "@/lib/types";

import { Money } from "./Money";
import { Tag } from "./Tag";

type TripFareProps = {
  fare: Fare;
  /** The exact km the fare is charged on. */
  rideKm: Km;
  /** The km comes from a place's point on the route. */
  estimated: boolean;
};

/**
 * A trip's Fare tab: both fares as two ruled rows, who pays each
 * under its name and the fare at 30px on the right, the discounted one in
 * teal as on the trip options; then, for a part km, that the fares are
 * calculated and not printed by the LTFRB, and a Provisional tag while
 * nobody has found the rate on the LTFRB website; then, when a fare has centavos,
 * the whole pesos to have ready.
 *
 * A list of terms for screen readers: "Regular, Everyone else, ₱16.00".
 * The fare guide is named in the sheet's small print and on the Info tab.
 */
export function TripFare({ fare, rideKm, estimated }: TripFareProps) {
  const rows = [
    {
      name: "Regular",
      who: "Everyone else",
      amount: fare.regular,
      className: "fare-card",
    },
    {
      name: "Discounted, 20% off",
      who: "Student, senior, PWD",
      amount: fare.discounted,
      className: "fare-card text-action",
    },
  ];
  return (
    <>
      <dl className="flex flex-col">
        {rows.map((row) => (
          <div
            key={row.name}
            className="flex items-center justify-between gap-3 border-b border-line-card py-3.5"
          >
            <dt className="flex flex-col">
              <span className="body font-bold">{row.name}</span>
              <span className="caption text-muted">{row.who}</span>
            </dt>
            <dd>
              <Money amount={row.amount} className={row.className} />
            </dd>
          </div>
        ))}
      </dl>
      {fare.period.provisional && (
        // The rate's guide isn't on the LTFRB website yet; the fare guide in
        // the small print says the same.
        <p className="mt-3">
          <Tag size="sm">Provisional</Tag>
        </p>
      )}
      {fare.calculated && (
        <p className="caption mt-3 text-muted">
          Calculated for {estimated ? "about " : ""}
          {formatKm(rideKm)} km. The LTFRB fare table lists whole km only.
        </p>
      )}
      <PayBox fare={fare} />
    </>
  );
}

/**
 * The coins to have ready (UC10): each fare to its nearest whole peso, so
 * ₱12.75 is ₱13. Its own tinted box, so it's never read as the official
 * fare. Not shown when both fares are whole pesos already: it would only
 * repeat them.
 */
export function PayBox({ fare }: { fare: Fare }) {
  const regular = wholePeso(fare.regular);
  const discounted = wholePeso(fare.discounted);
  if (regular === fare.regular && discounted === fare.discounted) return null;
  return (
    <p className="mt-5 rounded-control bg-action-tint px-3.5 py-3 text-[15px] leading-[1.4] font-semibold text-action-dark">
      Have {formatWholePeso(regular)} ready for regular,{" "}
      {formatWholePeso(discounted)} for discounted
    </p>
  );
}
