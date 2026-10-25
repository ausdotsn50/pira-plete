import type { VehicleClass } from "@/lib/schema";

import { LiveryLine } from "./LiveryLine";

export type RouteListItem = {
  lptrpNo: number;
  name: string;
  vehicleClass: VehicleClass;
  /** The livery colour as a word, when it's known. */
  liveryColour?: string;
  /** Places on the loop, each counted once. */
  stopCount: number;
};

/**
 * The shown routes under the map: the LPTRP number in a pill, the name, the
 * vehicle and how many stops. The rows become links to each route's page
 * with browse-routes.
 */
export function RouteList({ routes }: { routes: RouteListItem[] }) {
  if (routes.length === 0) {
    return <p className="body text-kerb">No routes to show yet.</p>;
  }
  return (
    <ul className="flex flex-col">
      {routes.map((route) => (
        <li
          key={route.lptrpNo}
          className="flex items-start gap-3 border-b border-divider py-3 last:border-b-0"
        >
          <span className="flex min-w-9 shrink-0 justify-center rounded-pill border border-line bg-surface px-2.5 py-0.5 text-[14px] leading-[1.4] font-bold">
            <span className="sr-only">Route </span>
            {route.lptrpNo}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="card-title">{route.name}</span>
            <LiveryLine
              vehicleClass={route.vehicleClass}
              colour={route.liveryColour}
            />
            <span className="caption text-kerb">
              Loop, {route.stopCount} stops
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
