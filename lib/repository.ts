// How the app reads route data. Pages depend on this interface, not on where
// the data lives: data.ts builds one from the JSON files, tests from fixtures.
import { isComplete, missingParts, type MissingPart } from "./completeness";
import type { Dataset } from "./dataset";
import type { FarePeriod, Route } from "./schema";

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
  };
}
