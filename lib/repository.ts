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
   * first side view (decision 0010).
   */
  routePhoto(route: Route): RoutePhoto | undefined;
}

/** A repository over a dataset that parseDataset has already checked. */
export function createRouteRepository(dataset: Dataset): RouteRepository {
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
    places: () => dataset.places,
    osmPlaces: () => dataset.osmPlaces,
    routeLine: (route) =>
      dataset.lines.find((line) => line.properties.lptrp_no === route.lptrp_no),
    routePhoto: (route) =>
      dataset.photos
        .filter((photo) => photo.lptrp_no === route.lptrp_no)
        .sort(
          (a, b) =>
            Number(b.view === "front") - Number(a.view === "front") ||
            a.n - b.n,
        )[0],
  };
}
