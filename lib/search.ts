// Trip search (UC01): the landmarks a commuter picks from, in route order,
// the ones matching what they type, and the one nearest to where they are.
import { distanceKm, type LatLng } from "./geo";
import type { RouteRepository } from "./repository";
import type { Route } from "./schema";
import { km } from "./types";

/** A place a commuter can pick as where they board or get off. */
export type Landmark = {
  id: string;
  name: string;
  /** Other names commuters use for it (names_seen), also found by search. */
  aliases?: readonly string[];
  /** Where it is pinned on the map; missing while it isn't pinned yet. */
  pin?: LatLng;
};

/** One route's landmarks, listed under its name before the commuter types. */
export type RouteLandmarks = {
  lptrpNo: number;
  name: string;
  landmarks: Landmark[];
};

/** "Use my location" only picks a landmark this close (the UC01 rule). */
export const LOCATION_RADIUS_KM = km(0.4);

/**
 * Each route's places in route order: along its loop from km 0, each place
 * where it first appears. Never alphabetical: route order teaches the
 * geography.
 */
export function landmarksByRoute(
  repository: RouteRepository,
  routes: readonly Route[],
): RouteLandmarks[] {
  const placesById = new Map(
    repository.places().map((place) => [place.id, place]),
  );
  return routes.map((route) => {
    const landmarks = new Map<string, Landmark>();
    for (const stop of repository.routeStops(route)) {
      const place = placesById.get(stop.place_id);
      if (!place || landmarks.has(place.id)) continue;
      landmarks.set(place.id, {
        id: place.id,
        name: place.name,
        aliases: place.names_seen,
        pin: place.coords && { lat: place.coords.lat, lng: place.coords.lng },
      });
    }
    return {
      lptrpNo: route.lptrp_no,
      name: route.name,
      landmarks: [...landmarks.values()],
    };
  });
}

/** Every landmark once, in the order the routes list them. */
export function uniqueLandmarks(routes: readonly RouteLandmarks[]): Landmark[] {
  const landmarks = new Map<string, Landmark>();
  for (const route of routes) {
    for (const landmark of route.landmarks) {
      if (!landmarks.has(landmark.id)) landmarks.set(landmark.id, landmark);
    }
  }
  return [...landmarks.values()];
}

/** Every place on the routes, once each, in route order. */
export function searchLandmarks(
  repository: RouteRepository,
  routes: readonly Route[],
): Landmark[] {
  return uniqueLandmarks(landmarksByRoute(repository, routes));
}

/**
 * Text as search compares it: lower case, without accents, apostrophes or
 * other punctuation, and single spaces. "Sto. Niño" becomes "sto nino".
 */
export function foldForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * The landmarks whose name or other names contain what was typed, anywhere,
 * in the order given. Typing nothing keeps them all.
 */
export function filterLandmarks(
  landmarks: readonly Landmark[],
  query: string,
): readonly Landmark[] {
  const wanted = foldForSearch(query);
  if (!wanted) return landmarks;
  return landmarks.filter((landmark) =>
    [landmark.name, ...(landmark.aliases ?? [])].some((name) =>
      foldForSearch(name).includes(wanted),
    ),
  );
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
