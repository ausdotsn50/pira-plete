// What the routes map draws on top of the street map: each route's traced
// line and the pinned stops along it, as GeoJSON, with the box that holds
// them all. map-style.ts turns these into MapLibre sources and layers.
import type { RouteRepository } from "./repository";
import type { Route } from "./schema";

/** Longitude, latitude: GeoJSON's order. */
type Position = [lng: number, lat: number];

export type RouteFeature = {
  type: "Feature";
  properties: { lptrpNo: number; name: string };
  geometry: { type: "LineString"; coordinates: Position[] };
};

export type StopFeature = {
  type: "Feature";
  properties: {
    placeId: string;
    name: string;
    /**
     * The routes through it, as ",7,9,": map styles can test a text for
     * ",7," but can't read a list from a feature's properties.
     */
    routes: string;
  };
  geometry: { type: "Point"; coordinates: Position };
};

export type RouteMapData = {
  routes: { type: "FeatureCollection"; features: RouteFeature[] };
  stops: { type: "FeatureCollection"; features: StopFeature[] };
  /** West, south, east, north around every line and stop; undefined when there are none. */
  bounds: [number, number, number, number] | undefined;
};

/** A route's page: /routes/7-marasbaras (its LPTRP number, then its slug). */
export function routeHref(route: Pick<Route, "lptrp_no" | "slug">): string {
  return `/routes/${route.lptrp_no}-${route.slug}`;
}

/**
 * The lines and stops of the given routes. A route without a traced line is
 * left out; a place on several routes, or twice on one loop, is one stop,
 * and a place without a pin (Mikyu Mart) isn't drawn.
 */
export function routeMapData(
  repository: RouteRepository,
  routes: readonly Route[],
): RouteMapData {
  const places = new Map(repository.places().map((place) => [place.id, place]));
  const routeFeatures: RouteFeature[] = [];
  const stopFeatures = new Map<string, StopFeature>();

  for (const route of routes) {
    const line = repository.routeLine(route);
    if (!line) continue;
    routeFeatures.push({
      type: "Feature",
      properties: { lptrpNo: route.lptrp_no, name: route.name },
      geometry: { type: "LineString", coordinates: line.geometry.coordinates },
    });
    for (const stop of repository.routeStops(route)) {
      const place = places.get(stop.place_id);
      if (!place?.coords) continue;
      const seen = stopFeatures.get(place.id);
      if (seen) {
        if (!seen.properties.routes.includes(`,${route.lptrp_no},`)) {
          seen.properties.routes += `${route.lptrp_no},`;
        }
        continue;
      }
      stopFeatures.set(place.id, {
        type: "Feature",
        properties: {
          placeId: place.id,
          name: place.name,
          routes: `,${route.lptrp_no},`,
        },
        geometry: {
          type: "Point",
          coordinates: [place.coords.lng, place.coords.lat],
        },
      });
    }
  }

  const positions = [
    ...routeFeatures.flatMap((feature) => feature.geometry.coordinates),
    ...[...stopFeatures.values()].map(
      (feature) => feature.geometry.coordinates,
    ),
  ];
  const lngs = positions.map(([lng]) => lng);
  const lats = positions.map(([, lat]) => lat);

  return {
    routes: { type: "FeatureCollection", features: routeFeatures },
    stops: { type: "FeatureCollection", features: [...stopFeatures.values()] },
    bounds:
      positions.length === 0
        ? undefined
        : [
            Math.min(...lngs),
            Math.min(...lats),
            Math.max(...lngs),
            Math.max(...lats),
          ],
  };
}
