// Trip search (UC01): the landmarks a commuter picks from, in route order,
// and the one nearest to where they are.
import { distanceKm, type LatLng } from "./geo";
import type { RouteRepository } from "./repository";
import type { Route } from "./schema";
import { km } from "./types";

/** A place a commuter can pick as where they board or get off. */
export type Landmark = {
  id: string;
  name: string;
  /** Where it is pinned on the map; missing while it isn't pinned yet. */
  pin?: LatLng;
};

/** "Use my location" only picks a landmark this close (the UC01 rule). */
export const LOCATION_RADIUS_KM = km(0.4);

/**
 * Every place on the routes, in route order: along each route's loop from
 * km 0, each place where it first appears. Never alphabetical: route order
 * teaches the geography.
 */
export function searchLandmarks(
  repository: RouteRepository,
  routes: readonly Route[],
): Landmark[] {
  const placesById = new Map(
    repository.places().map((place) => [place.id, place]),
  );
  const landmarks = new Map<string, Landmark>();
  for (const route of routes) {
    for (const stop of repository.routeStops(route)) {
      const place = placesById.get(stop.place_id);
      if (!place || landmarks.has(place.id)) continue;
      landmarks.set(place.id, {
        id: place.id,
        name: place.name,
        pin: place.coords && { lat: place.coords.lat, lng: place.coords.lng },
      });
    }
  }
  return [...landmarks.values()];
}

/** The nearest pinned landmark within 400 m of a position, if there is one. */
export function nearestLandmark(
  landmarks: readonly Landmark[],
  position: LatLng,
): Landmark | undefined {
  let nearest: Landmark | undefined;
  let nearestKm = Infinity;
  for (const landmark of landmarks) {
    if (!landmark.pin) continue;
    const distance = distanceKm(landmark.pin, position);
    if (distance < nearestKm) {
      nearest = landmark;
      nearestKm = distance;
    }
  }
  return nearestKm <= LOCATION_RADIUS_KM ? nearest : undefined;
}

/** Whether one of the routes has both places as stops, and they differ. */
export function isTripServed(
  repository: RouteRepository,
  routes: readonly Route[],
  from: string,
  to: string,
): boolean {
  if (from === to) return false;
  return routes.some((route) => {
    const placeIds = new Set(
      repository.routeStops(route).map((stop) => stop.place_id),
    );
    return placeIds.has(from) && placeIds.has(to);
  });
}
