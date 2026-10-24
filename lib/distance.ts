// Ride distance along a route (decision 0006): km come from the fare
// matrix's chainage, never from the traced line. UC02 part 1 adds the walk
// rule and fares on top of this.
import type { RouteStop } from "./schema";
import { km, type Km } from "./types";

/** The stops a trip boards and gets off at, and the km it rides between them. */
export type Pass = { from: RouteStop; to: RouteStop; rideKm: Km };

/**
 * The forward arc from one chainage to another: km ridden in the direction
 * of travel, wrapping past the end of the circuit. Never abs(to − from).
 */
export const forwardKm = (
  fromKm: number,
  toKm: number,
  circuitKm: number,
): Km => km((((toKm - fromKm) % circuitKm) + circuitKm) % circuitKm);

/**
 * The pass a trip rides between two places: of every pair of stops for them
 * (a place on the two-way stretch has one stop each way), the one with the
 * shortest forward ride. Robinsons → NIA boards at km 12 for 2 km, not km 2
 * for 12 km. Undefined when the route doesn't stop at both, or they're the
 * same place.
 */
export function shortestForwardPass(
  stops: readonly RouteStop[],
  circuitKm: number,
  fromPlaceId: string,
  toPlaceId: string,
): Pass | undefined {
  if (fromPlaceId === toPlaceId) return undefined;
  let best: Pass | undefined;
  for (const from of stops) {
    if (from.place_id !== fromPlaceId) continue;
    for (const to of stops) {
      if (to.place_id !== toPlaceId) continue;
      const rideKm = forwardKm(from.chainage_km, to.chainage_km, circuitKm);
      if (rideKm > 0 && (!best || rideKm < best.rideKm)) {
        best = { from, to, rideKm };
      }
    }
  }
  return best;
}

/**
 * Every stop a pass rides through, in ride order, from boarding to getting
 * off, wrapping past km 0. Stops without a pin are included.
 */
export function stopsOnPass(
  stops: readonly RouteStop[],
  pass: Pass,
  circuitKm: number,
): RouteStop[] {
  return stops
    .filter(
      (stop) =>
        forwardKm(pass.from.chainage_km, stop.chainage_km, circuitKm) <=
        pass.rideKm,
    )
    .sort(
      (a, b) =>
        forwardKm(pass.from.chainage_km, a.chainage_km, circuitKm) -
        forwardKm(pass.from.chainage_km, b.chainage_km, circuitKm),
    );
}
