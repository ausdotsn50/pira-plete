import type { Fare } from "@/lib/fare";
import { routeTitle, vehicleText } from "@/lib/route-words";
import type { Route } from "@/lib/schema";

import { cx } from "./cx";
import { Money } from "./Money";

type RouteOptionCardProps = {
  route: Route;
  fare: Fare;
  /** Whole km from the fare matrix (decision 0006). */
  rideKm: number;
  /** Set when walking is quicker than riding round the loop (decision 0008). */
  walkMinutes?: number;
  /** The route the map draws: a civic border and "Shown on the map". */
  chosen?: boolean;
};

/**
 * One route that serves the trip (board 8, decision 0012): the destination
 * and what tells it apart, the vehicle and the ride, and both fares on the
 * right, the regular one large. The same card whether one route serves the
 * trip or several. "Details" joins "Shown on the map" with the trip details.
 */
export function RouteOptionCard({
  route,
  fare,
  rideKm,
  walkMinutes,
  chosen = false,
}: RouteOptionCardProps) {
  const { title, detail } = routeTitle(route.name);
  return (
    <section
      // The full LPTRP name; the card shows the short one.
      aria-label={route.name}
      className={cx(
        "flex flex-col rounded-card border bg-surface",
        // Border and outline make 2px without moving the content by 1px.
        chosen ? "border-civic outline outline-civic" : "border-line-card",
      )}
    >
      <div className="flex items-start justify-between gap-4 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="card-title text-balance">{title}</h2>
          {detail && <p className="small">{detail}</p>}
          <p className="caption text-kerb">
            {vehicleText(route)}, {rideKm} km ride
          </p>
          {walkMinutes !== undefined && (
            <p className="caption text-kerb">
              Walking is quicker: about {walkMinutes} minutes.
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Money amount={fare.regular} className="fare-card" />
          <span className="caption text-kerb">
            <Money amount={fare.discounted} /> discounted
          </span>
        </div>
      </div>
      {chosen && (
        <p className="label flex min-h-tap items-center border-t border-divider px-4 text-kerb">
          Shown on the map
        </p>
      )}
    </section>
  );
}
