// How the app reads route data. Pages depend on this interface, not on where
// the data lives: data.ts builds one from the JSON files, tests from fixtures.
import { isComplete, missingParts, type MissingPart } from "./completeness";
import type { Dataset } from "./dataset";
import type {
  FarePeriod,
  OsmPlaces,
  Place,
  Route,
  RouteLine,
  RoutePhoto,
  RouteStop,
} from "./schema";

export type ListRoutesOptions = {
  /** Also list routes that aren't complete yet. For development and previews only. */
  includeIncomplete: boolean;
};

export interface RouteRepository {
  /** Routes in LPTRP number order. */
  listRoutes(options: ListRoutesOptions): Route[];
  /** What a route still needs before it can show in production. */
  missingParts(route: Route): MissingPart[];
  /** Every LTFRB fare period, for fare() to pick from. */
  farePeriods(): readonly FarePeriod[];
  /** A route's stops in loop order, from km 0. */
  routeStops(route: Route): RouteStop[];
  /** Every place, on any route. */
  places(): readonly Place[];
  /** The named OpenStreetMap places near the routes, not fare landmarks. */
  osmPlaces(): OsmPlaces;
  /** The route's traced line, if it has one. */
  routeLine(route: Route): RouteLine | undefined;
  /**
   * The route's main photo, if it has one: the first front view, or else the
   * first side view (decision 0010). A wide frame can prefer the side view:
   * it's wide, and the side board carries the route's words ("Tacloban San
   * Jose Airport"), where an upright front view loses its top and bottom.
   */
  routePhoto(route: Route, prefer?: RoutePhoto["view"]): RoutePhoto | undefined;
}

/**
 * The landmarks as the app shows them. One linked to the map goes by the map's
 * name, so it reads the same on the map and in the app; its matrix name and the
 * map's other names for it still find it in search.
 */
function placesWithMapNames(dataset: Dataset): Place[] {
  const linked = new Map(
    dataset.osmPlaces.landmark_names.map((names) => [names.place_id, names]),
  );
  return dataset.places.map((place) => {
    const names = linked.get(place.id);
    if (!names) return place;
    const name = names.name ?? place.name;
    const others = [place.name, ...place.names_seen, ...names.osm_names];
    return {
      ...place,
      name,
      names_seen: [...new Set(others)].filter((other) => other !== name),
    };
  });
}

/** A repository over a dataset that parseDataset has already checked. */
export function createRouteRepository(dataset: Dataset): RouteRepository {
  const places = placesWithMapNames(dataset);
  return {
    listRoutes: ({ includeIncomplete }) =>
      dataset.routes
        .filter((route) => includeIncomplete || isComplete(route, dataset))
        .sort((a, b) => a.lptrp_no - b.lptrp_no),
    missingParts: (route) => missingParts(route, dataset),
    farePeriods: () => dataset.fares,
    routeStops: (route) =>
      dataset.routeStops
        .filter((stop) => stop.lptrp_no === route.lptrp_no)
        .sort((a, b) => a.chainage_km - b.chainage_km),
    places: () => places,
    osmPlaces: () => dataset.osmPlaces,
    routeLine: (route) =>
      dataset.lines.find((line) => line.properties.lptrp_no === route.lptrp_no),
    routePhoto: (route, prefer = "front") =>
      dataset.photos
        .filter((photo) => photo.lptrp_no === route.lptrp_no)
        .sort(
          (a, b) =>
            Number(b.view === prefer) - Number(a.view === prefer) || a.n - b.n,
        )[0],
  };
}
