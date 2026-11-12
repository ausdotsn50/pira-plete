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
  /** The names of the routes it's on, in LPTRP order: the result's second line. */
  routes?: readonly string[];
  /** The result's second line for a place on the map, instead of its routes. */
  detail?: string;
};

/** One route's landmarks, in route order. */
export type RouteLandmarks = {
  lptrpNo: number;
  name: string;
  landmarks: Landmark[];
};

/**
 * A pin or the phone's location only takes the name of a place this close
 * (decision 0014): near enough to mean that place, so a pin out on the water
 * doesn't snap to a building. Walking to a route is a separate, longer limit
 * (WALK_TO_ROUTE_KM in route-point.ts).
 */
export const LOCATION_RADIUS_KM = km(0.15);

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
  const addresses = new Map(
    repository
      .osmPlaces()
      .landmark_addresses.map((address) => [address.place_id, address]),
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
        routes: [route.name],
        detail: addressLine(addresses.get(place.id) ?? {}) || undefined,
      });
    }
    return {
      lptrpNo: route.lptrp_no,
      name: route.name,
      landmarks: [...landmarks.values()],
    };
  });
}

/**
 * Every landmark once, in the order the routes list them. A place on more
 * than one route keeps the first route's position and lists every route.
 */
export function uniqueLandmarks(routes: readonly RouteLandmarks[]): Landmark[] {
  const landmarks = new Map<string, Landmark>();
  for (const route of routes) {
    for (const landmark of route.landmarks) {
      const seen = landmarks.get(landmark.id);
      landmarks.set(
        landmark.id,
        seen
          ? {
              ...seen,
              routes: [...(seen.routes ?? []), ...(landmark.routes ?? [])],
            }
          : landmark,
      );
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
 * The landmarks whose name or other names contain what was typed. Those
 * with a name that starts with it come first; otherwise they keep the order
 * given. Typing nothing keeps them all.
 */
export function filterLandmarks(
  landmarks: readonly Landmark[],
  query: string,
): readonly Landmark[] {
  const wanted = foldForSearch(query);
  if (!wanted) return landmarks;
  const startsWith: Landmark[] = [];
  const contains: Landmark[] = [];
  for (const landmark of landmarks) {
    const names = [landmark.name, ...(landmark.aliases ?? [])].map(
      foldForSearch,
    );
    if (names.some((name) => name.startsWith(wanted))) {
      startsWith.push(landmark);
    } else if (names.some((name) => name.includes(wanted))) {
      contains.push(landmark);
    }
  }
  return [...startsWith, ...contains];
}

/** A place on the map in an address, as "node-123" for its record node/123. */
export const placeIdFor = (osmId: string) => osmId.replace("/", "-");

/** Whether an id is a place on the map, not one of our landmarks. */
export const isPlaceId = (id: string) => /^(node|way|relation)-\d+$/.test(id);

/** The place's record on the map, from its id in an address. */
export const osmIdFor = (id: string) => id.replace("-", "/");

/** One place as the search receives it, kept small: id, name, lat, lng, second line. */
export type PlaceRow = [string, string, number, number, string];

/**
 * A place's second line, as transit apps write it: "Real Street, Barangay
 * 66-A, Tacloban City", with only the parts the map could tell.
 */
export const addressLine = (place: {
  street?: string;
  barangay?: string;
  city?: string;
}) => [place.street, place.barangay, place.city].filter(Boolean).join(", ");

/**
 * Every place on the map for the search (decision 0014). The address tells
 * repeated names apart; with none, the routes that pass near are all there is.
 */
export function searchPlaceRows(
  repository: RouteRepository,
  routes: readonly Route[],
): PlaceRow[] {
  const shown = new Map(routes.map((route) => [route.lptrp_no, route.name]));
  return repository.osmPlaces().places.map((place) => {
    const onRoutes = place.lptrp_nos.flatMap((no) => shown.get(no) ?? []);
    return [
      placeIdFor(place.osm_id),
      place.name,
      place.lat,
      place.lng,
      addressLine(place) || onRoutes.join(", "),
    ];
  });
}

/** A row back as something the search and the map's pin can pick. */
export const placeFromRow = ([
  id,
  name,
  lat,
  lng,
  detail,
]: PlaceRow): Landmark => ({
  id,
  name,
  pin: { lat, lng },
  ...(detail && { detail }),
});

/** The nearest pinned place within 150 m of a position, if there is one. */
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
