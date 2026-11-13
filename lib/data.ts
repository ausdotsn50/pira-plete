// The only module that reads data/. Every file is read and checked when this
// module is first imported, so `next build` fails on malformed data instead
// of shipping it. Everything else reads routes through routeRepository.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { DATA_FILES, DataError, parseDataset } from "./dataset";
import { createRouteRepository, type RouteRepository } from "./repository";

const DATA_DIR = path.join(process.cwd(), "data");

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8"));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new DataError([`${file}: ${reason}`]);
  }
}

// Every line file, by name. Hidden files such as .gitkeep are skipped;
// parseDataset reports any other file not named <lptrp_no>.geojson.
function readLines(): Record<string, unknown> {
  const names = readdirSync(path.join(DATA_DIR, DATA_FILES.lines)).filter(
    (name) => !name.startsWith("."),
  );
  return Object.fromEntries(
    names.map((name) => [name, readJson(`${DATA_FILES.lines}/${name}`)]),
  );
}

/**
 * The files in data/, checked when this module loads, as they hold them:
 * places by their matrix names. The admin's seed copies these; the app reads
 * them through routeRepository.
 */
export const dataset = parseDataset({
  routes: readJson(DATA_FILES.routes),
  places: readJson(DATA_FILES.places),
  routeStops: readJson(DATA_FILES.routeStops),
  fares: readJson(DATA_FILES.fares),
  lines: readLines(),
  // Written by scripts/build-photos.mts; none until the first photo.
  photos: existsSync(path.join(DATA_DIR, DATA_FILES.photos))
    ? readJson(DATA_FILES.photos)
    : [],
  // Written by scripts/osm-places.mts; the search works without it.
  osmPlaces: existsSync(path.join(DATA_DIR, DATA_FILES.osmPlaces))
    ? readJson(DATA_FILES.osmPlaces)
    : undefined,
});

/** Route data from data/, as the app shows it. */
export const routeRepository: RouteRepository = createRouteRepository(dataset);
