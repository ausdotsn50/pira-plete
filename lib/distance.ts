// Ride distance along a route (UC02): km come from the fare matrix's
// chainage, which is what fares are charged on, never from the traced line,
// which follows the road's centreline and comes out a little different.
import { distanceKm, type LatLng } from "./geo";
import type { RouteStop } from "./schema";
import { km, type Km } from "./types";

/** The stops a trip boards and gets off at, and the km it rides between them. */
export type Pass = { from: RouteStop; to: RouteStop; rideKm: Km };

/**
 * The forward arc from one chainage to another: km ridden in the direction
 * of travel, wrapping past the end of the circuit. Never abs(to − from).
 *
 * Counted in whole metres, as every chainage is, so a loop of 15.6 km leaves
 * no stray digits: a whole km stays whole, for its row of the fare table.
 */
export const forwardKm = (
  fromKm: number,
  toKm: number,
  circuitKm: number,
): Km => {
  const circuit = Math.round(circuitKm * 1000);
  const metres = Math.round((toKm - fromKm) * 1000) % circuit;
  return km(((metres + circuit) % circuit) / 1000);
};

/**
 * A ride's km as written on screen: "5" for a whole km, "8.8" for a part km,
 * with one decimal as the fare guides print it. A place's measured km has
 * more decimals than the measuring can support, so they never show. A ride
 * under 50 m is "0.1", never "0.0".
 */
export const formatKm = (rideKm: number): string =>
  Number.isInteger(rideKm) ? String(rideKm) : Math.max(0.1, rideKm).toFixed(1);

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

/** Walking pace for walk times, in km/h. */
export const WALK_KMH = 5;
/** A ride this many times longer than the straight line is roundabout. */
export const ROUNDABOUT_RATIO = 3;

/**
 * What the trip options show for a trip on one route:
 * - "ride": the pass and its km. walkMinutes is set when the ride is
 *   roundabout (more than 3× the straight line) but under half the loop,
 *   such as Sto Niño Church → Corner Sto Niño St round the downtown loop:
 *   the fare shows, with a note that walking is quicker.
 * - "wrongWay": the ride would go more than halfway round the loop and is
 *   roundabout, so the route only goes the other way here. Both tests are
 *   needed: a backward trip always rides more than half the loop, while a
 *   short forward ride round the downtown loop can be over 3×. No fare,
 *   only walk guidance, so nobody is shown a full-circuit fare for a walk.
 * Undefined when the route doesn't serve both places. A landmark with no pin
 * is judged by its stand-in pin (standInPins in route-line.ts), which the
 * caller adds to `places`. With no pin at all there's no straight line to
 * compare, so it's a ride: the line checks (T11) keep that off live routes.
 */
export type Trip =
  | { kind: "ride"; pass: Pass; walkMinutes?: number }
  | { kind: "wrongWay"; pass: Pass; straightKm: Km; walkMinutes: number };

export function tripBetween(
  stops: readonly RouteStop[],
  circuitKm: number,
  // Anything with an id and a pin: a landmark, a place on the map, or a
  // stand-in pin. The first entry of a place that has a pin wins.
  places: readonly { id: string; coords?: LatLng }[],
  fromPlaceId: string,
  toPlaceId: string,
): Trip | undefined {
  const pass = shortestForwardPass(stops, circuitKm, fromPlaceId, toPlaceId);
  if (!pass) return undefined;
  const pinOf = (id: string) =>
    places.find((place) => place.id === id && place.coords)?.coords;
  const from = pinOf(fromPlaceId);
  const to = pinOf(toPlaceId);
  if (!from || !to) return { kind: "ride", pass };

  const straightKm = distanceKm(from, to);
  const walkMinutes = Math.max(1, Math.round((straightKm / WALK_KMH) * 60));
  if (pass.rideKm <= ROUNDABOUT_RATIO * straightKm) {
    return { kind: "ride", pass };
  }
  return pass.rideKm > circuitKm / 2
    ? { kind: "wrongWay", pass, straightKm, walkMinutes }
    : { kind: "ride", pass, walkMinutes };
}
