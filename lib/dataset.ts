// Turns the raw contents of the data files into one checked Dataset. Each file
// is parsed with its schema, then the records are checked against each other.
// Every problem is collected, so one build shows all of them at once.
import * as z from "zod";

import {
  FarePeriodSchema,
  OsmPlacesSchema,
  PlaceSchema,
  RouteLineSchema,
  RoutePhotoSchema,
  RouteSchema,
  RouteStopSchema,
  type FarePeriod,
  type OsmPlaces,
  type Place,
  type Route,
  type RouteLine,
  type RoutePhoto,
  type RouteStop,
} from "./schema";

/** The files that make up a dataset, relative to the data folder. */
export const DATA_FILES = {
  routes: "routes.json",
  places: "places.json",
  routeStops: "route-stops.json",
  fares: "fares.json",
  lines: "lines",
  photos: "route-photos.json",
  osmPlaces: "osm-places.json",
} as const;

/** No OpenStreetMap places yet: the search has its landmarks only. */
const NO_OSM_PLACES: OsmPlaces = {
  attribution: "© OpenStreetMap contributors",
  licence: "ODbL-1.0",
  osm_date: "1970-01-01",
  landmark_names: [],
  landmark_addresses: [],
  places: [],
};

/** The data files' contents before checking. Lines are keyed by file name, for example "7.geojson". */
export type RawDataset = {
  routes: unknown;
  places: unknown;
  routeStops: unknown;
  fares: unknown;
  lines: Record<string, unknown>;
  /** Missing until the first photo is added: no photos. */
  photos?: unknown;
  /** Missing until scripts/osm-places.mts has run: no places. */
  osmPlaces?: unknown;
};

export type Dataset = {
  routes: readonly Route[];
  places: readonly Place[];
  routeStops: readonly RouteStop[];
  fares: readonly FarePeriod[];
  lines: readonly RouteLine[];
  photos: readonly RoutePhoto[];
  osmPlaces: OsmPlaces;
};

export class DataError extends Error {
  constructor(readonly problems: readonly string[]) {
    const count =
      problems.length === 1 ? "1 problem" : `${problems.length} problems`;
    super(
      `The route data has ${count}:\n${problems.map((p) => `- ${p}`).join("\n")}`,
    );
    this.name = "DataError";
  }
}

const LINE_FILE = /^(\d+)\.geojson$/;

export function parseDataset(raw: RawDataset): Dataset {
  const problems: string[] = [];

  // Parses one file's contents, or records why it failed and returns undefined.
  const parse = <S extends z.ZodType>(
    schema: S,
    file: string,
    value: unknown,
  ) => {
    const result = schema.safeParse(value);
    if (result.success) return result.data;
    const details = z.prettifyError(result.error).replaceAll("\n", "\n    ");
    problems.push(`${file}\n    ${details}`);
    return undefined;
  };

  const routes = parse(z.array(RouteSchema), DATA_FILES.routes, raw.routes);
  const places = parse(z.array(PlaceSchema), DATA_FILES.places, raw.places);
  const routeStops = parse(
    z.array(RouteStopSchema),
    DATA_FILES.routeStops,
    raw.routeStops,
  );
  const fares = parse(z.array(FarePeriodSchema), DATA_FILES.fares, raw.fares);
  const photos = parse(
    z.array(RoutePhotoSchema),
    DATA_FILES.photos,
    raw.photos ?? [],
  );
  const osmPlaces = parse(
    OsmPlacesSchema,
    DATA_FILES.osmPlaces,
    raw.osmPlaces ?? NO_OSM_PLACES,
  );

  const lines: RouteLine[] = [];
  for (const [name, value] of Object.entries(raw.lines)) {
    const file = `${DATA_FILES.lines}/${name}`;
    const fileNo = LINE_FILE.exec(name)?.[1];
    if (fileNo === undefined) {
      problems.push(`${file}: name it after its route, for example 7.geojson`);
      continue;
    }
    const line = parse(RouteLineSchema, file, value);
    if (line === undefined) continue;
    if (line.properties.lptrp_no !== Number(fileNo)) {
      problems.push(
        `${file}: properties.lptrp_no is ${line.properties.lptrp_no}, but the file name says ${fileNo}`,
      );
      continue;
    }
    lines.push(line);
  }

  // The checks below compare files, so they need every file to have parsed.
  if (
    !routes ||
    !places ||
    !routeStops ||
    !fares ||
    !photos ||
    !osmPlaces ||
    problems.length > 0
  ) {
    throw new DataError(problems);
  }

  for (const [route, i] of duplicates(routes, (r) => String(r.lptrp_no))) {
    problems.push(
      `${DATA_FILES.routes}[${i}].lptrp_no: route ${route.lptrp_no} is listed twice`,
    );
  }
  for (const [route, i] of duplicates(routes, (r) => r.slug)) {
    problems.push(
      `${DATA_FILES.routes}[${i}].slug: "${route.slug}" is used by two routes`,
    );
  }
  for (const [place, i] of duplicates(places, (p) => p.id)) {
    problems.push(
      `${DATA_FILES.places}[${i}].id: place "${place.id}" is listed twice`,
    );
  }
  for (const [period, i] of duplicates(fares, (f) => f.id)) {
    problems.push(
      `${DATA_FILES.fares}[${i}].id: fare period "${period.id}" is listed twice`,
    );
  }
  // A trip's fare comes from the latest period that has started, so two
  // periods of one class starting on the same day would be ambiguous.
  for (const [period, i] of duplicates(
    fares,
    (f) => `${f.vehicle_class} ${f.effective_from}`,
  )) {
    problems.push(
      `${DATA_FILES.fares}[${i}].effective_from: two ${period.vehicle_class} periods start on ${period.effective_from}`,
    );
  }

  const routesByNo = new Map(routes.map((route) => [route.lptrp_no, route]));
  const placeIds = new Set(places.map((place) => place.id));

  routeStops.forEach((stop, i) => {
    const at = `${DATA_FILES.routeStops}[${i}]`;
    const route = routesByNo.get(stop.lptrp_no);
    if (!route) {
      problems.push(
        `${at}.lptrp_no: no route ${stop.lptrp_no} in ${DATA_FILES.routes}`,
      );
    } else if (route.circuit_km === undefined) {
      problems.push(
        `${at}.lptrp_no: route ${route.lptrp_no} has stops but no circuit_km in ${DATA_FILES.routes}`,
      );
    } else if (stop.chainage_km >= route.circuit_km) {
      // The end of the loop is km 0 again, so a stop there belongs at 0.
      problems.push(
        `${at}.chainage_km: ${stop.chainage_km} is not below route ${route.lptrp_no}'s circuit of ${route.circuit_km} km`,
      );
    }
    // The stops come from the first of the route's fare guides, which all
    // list the same landmarks at the same km.
    if (route && route.fare_guides[0]?.plate !== stop.matrix_plate) {
      problems.push(
        `${at}.matrix_plate: ${stop.matrix_plate} is not the plate of route ${route.lptrp_no}'s first fare guide in ${DATA_FILES.routes}`,
      );
    }
    if (!placeIds.has(stop.place_id)) {
      problems.push(
        `${at}.place_id: no place "${stop.place_id}" in ${DATA_FILES.places}`,
      );
    }
  });
  for (const [stop, i] of duplicates(
    routeStops,
    (s) => `${s.lptrp_no} ${s.chainage_km}`,
  )) {
    problems.push(
      `${DATA_FILES.routeStops}[${i}].chainage_km: route ${stop.lptrp_no} already has a stop at km ${stop.chainage_km}`,
    );
  }

  photos.forEach((photo, i) => {
    if (!routesByNo.has(photo.lptrp_no)) {
      problems.push(
        `${DATA_FILES.photos}[${i}].lptrp_no: no route ${photo.lptrp_no} in ${DATA_FILES.routes}`,
      );
    }
  });
  for (const [photo, i] of duplicates(
    photos,
    (p) => `${p.lptrp_no} ${p.view} ${p.n}`,
  )) {
    problems.push(
      `${DATA_FILES.photos}[${i}]: route ${photo.lptrp_no} already has ${photo.view} photo ${photo.n}`,
    );
  }

  for (const line of lines) {
    const no = line.properties.lptrp_no;
    if (!routesByNo.has(no)) {
      problems.push(
        `${DATA_FILES.lines}/${no}.geojson: no route ${no} in ${DATA_FILES.routes}`,
      );
    }
  }

  osmPlaces.places.forEach((place, i) => {
    const at = `${DATA_FILES.osmPlaces}.places[${i}]`;
    for (const no of place.lptrp_nos) {
      if (!routesByNo.has(no)) {
        problems.push(
          `${at}.lptrp_nos: no route ${no} in ${DATA_FILES.routes}`,
        );
      }
    }
  });
  for (const [place, i] of duplicates(osmPlaces.places, (p) => p.osm_id)) {
    problems.push(
      `${DATA_FILES.osmPlaces}.places[${i}].osm_id: "${place.osm_id}" is listed twice`,
    );
  }
  // One row per real place: a landmark's record on the map is the landmark.
  const linked = places.flatMap((place) =>
    place.osm_id ? [{ id: place.id, osmId: place.osm_id }] : [],
  );
  for (const [link] of duplicates(linked, (l) => l.osmId)) {
    problems.push(
      `${DATA_FILES.places}: "${link.id}" links to ${link.osmId}, which another landmark already links to`,
    );
  }
  const linkedIds = new Map(linked.map((link) => [link.osmId, link.id]));
  osmPlaces.places.forEach((place, i) => {
    const landmark = linkedIds.get(place.osm_id);
    if (landmark) {
      problems.push(
        `${DATA_FILES.osmPlaces}.places[${i}].osm_id: ${place.osm_id} is the landmark "${landmark}", so it can't also be its own row`,
      );
    }
  });
  osmPlaces.landmark_addresses.forEach((address, i) => {
    if (!placeIds.has(address.place_id)) {
      problems.push(
        `${DATA_FILES.osmPlaces}.landmark_addresses[${i}].place_id: no place "${address.place_id}" in ${DATA_FILES.places}`,
      );
    }
  });
  osmPlaces.landmark_names.forEach((names, i) => {
    if (!placeIds.has(names.place_id)) {
      problems.push(
        `${DATA_FILES.osmPlaces}.landmark_names[${i}].place_id: no place "${names.place_id}" in ${DATA_FILES.places}`,
      );
    }
  });

  if (problems.length > 0) throw new DataError(problems);
  return { routes, places, routeStops, fares, lines, photos, osmPlaces };
}

/** Every record whose key an earlier record already used, with its index. */
function duplicates<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
): [T, number][] {
  const seen = new Set<string>();
  const found: [T, number][] = [];
  items.forEach((item, i) => {
    const key = keyOf(item);
    if (seen.has(key)) found.push([item, i]);
    seen.add(key);
  });
  return found;
}
