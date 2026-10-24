import type { Fare } from "@/lib/fare";
import type { Route } from "@/lib/schema";

import { LiveryLine } from "./LiveryLine";
import { Money } from "./Money";
import { RoadBar } from "./RoadBar";

type RouteOptionCardProps = {
  route: Route;
  fare: Fare;
  from: string;
  to: string;
  /** Whole km from the fare matrix (decision 0006). */
  rideKm: number;
  /** Set when walking is quicker than riding round the loop (decision 0008). */
  walkMinutes?: number;
};

/**
 * One route that serves the trip (H03): the route, the regular fare large,
 * the trip as a road, its km, and the discounted fare. Both fares always
 * show. "Details" comes with the trip detail (UC02 part 2).
 */
export function RouteOptionCard({
  route,
  fare,
  from,
  to,
  rideKm,
  walkMinutes,
}: RouteOptionCardProps) {
  return (
    <section
      aria-label={route.name}
      className="flex flex-col gap-3 rounded-card border border-line-card bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="card-title">{route.name}</h2>
          <LiveryLine
            vehicleClass={route.vehicle_class}
            colour={route.livery_colour}
          />
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <Money amount={fare.regular} className="fare-card" />
          <span className="caption text-kerb">regular</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <RoadBar />
        <div className="caption flex justify-between gap-3 font-bold">
          <span>{from}</span>
          <span className="text-right">{to}</span>
        </div>
        <p className="caption text-kerb">
          {rideKm} km ride
          {walkMinutes !== undefined && (
            <>
              <br />
              Walking is quicker: about {walkMinutes} minutes.
            </>
          )}
        </p>
      </div>
      <p className="small flex items-center gap-1 border-t border-divider pt-3">
        <Money amount={fare.discounted} className="font-bold" />
        student, senior, PWD
      </p>
    </section>
  );
}
