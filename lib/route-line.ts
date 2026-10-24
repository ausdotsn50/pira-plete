// A route's traced line (data/lines) checked against the LPTRP and the fare
// matrix, T8 to T11. A route only counts as complete when its line passes:
//   T8  its streets, in order, are the LPTRP's
//   T9  the downtown loop runs once, one way, in the LPTRP's order
//   T10 its length is within 3% of the LPTRP's
//   T11 each pinned stop sits within 0.2 km of its chainage along it
import { distanceKm, type LatLng } from "./geo";
import type { Place, Route, RouteLine, RouteStop } from "./schema";
import { km, type Km } from "./types";

/** T8: an unlisted link longer than this means the line left the LPTRP streets. */
export const MAX_UNLISTED_KM = km(0.15);
/** T10: how far the line's length may be from the LPTRP's, as a share. */
export const LENGTH_TOLERANCE = 0.03;
/** T11: how far a stop's km along the line may be from its chainage. */
export const STOP_TOLERANCE_KM = km(0.2);

type Position = RouteLine["geometry"]["coordinates"][number];

const toLatLng = ([lng, lat]: Position): LatLng => ({ lat, lng });

/** The line's length, along every bend. */
export function lineLengthKm(line: RouteLine): Km {
  const points = line.geometry.coordinates;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceKm(toLatLng(points[i - 1]!), toLatLng(points[i]!));
  }
  return km(total);
}

/**
 * The km along the line of its point nearest to `pin`, looking only between
 * `fromKm` and `toKm`: a loop passes some places twice (Robinsons at km 2 and
 * km 12), and the window says which pass is meant. Undefined when the window
 * is off the line.
 */
export function kmAlongLine(
  line: RouteLine,
  pin: LatLng,
  fromKm: number,
  toKm: number,
): Km | undefined {
  // A flat projection around the pin, in km: accurate to well under a metre
  // over the few km a window covers.
  const kmPerLng = 111.32 * Math.cos((pin.lat * Math.PI) / 180);
  const kmPerLat = 110.574;
  const flat = ([lng, lat]: Position) => ({
    x: (lng - pin.lng) * kmPerLng,
    y: (lat - pin.lat) * kmPerLat,
  });

  const points = line.geometry.coordinates;
  let best: { offKm: number; along: number } | undefined;
  let startKm = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const segmentKm = distanceKm(toLatLng(a), toLatLng(b));
    const endKm = startKm + segmentKm;
    if (segmentKm > 0 && endKm >= fromKm && startKm <= toKm) {
      // How far along this segment (0 to 1) the window allows.
      const tMin = Math.max(0, (fromKm - startKm) / segmentKm);
      const tMax = Math.min(1, (toKm - startKm) / segmentKm);
      const p = flat(a);
      const q = flat(b);
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const t = Math.min(
        tMax,
        Math.max(tMin, -(p.x * dx + p.y * dy) / (dx * dx + dy * dy)),
      );
      const offKm = Math.hypot(p.x + t * dx, p.y + t * dy);
      if (!best || offKm < best.offKm) {
        best = { offKm, along: startKm + t * segmentKm };
      }
    }
    startKm = endKm;
  }
  return best && km(best.along);
}

/** A pinned stop and where it sits along the line. */
export type StopOnLine = {
  stop: RouteStop;
  place: Place & { coords: NonNullable<Place["coords"]> };
  /** Km along the line; undefined when the stop isn't found near it. */
  lineKm: Km | undefined;
};

/**
 * Each pinned stop's place along the line, in chainage order. Each is looked
 * for within 1 km either side of where its chainage puts it, counting on from
 * the previous pinned stop's place on the line, so a place passed twice
 * (Robinsons at km 2 and km 12) is matched on the right pass even when the
 * stops between have no pin. Stops without a pin are left out.
 */
export function stopsAlongLine(
  line: RouteLine,
  stops: readonly RouteStop[],
  places: readonly Place[],
): StopOnLine[] {
  const placesById = new Map(places.map((place) => [place.id, place]));
  const found: StopOnLine[] = [];
  let previous = { chainageKm: 0, lineKm: 0 };
  for (const stop of [...stops].sort((a, b) => a.chainage_km - b.chainage_km)) {
    const place = placesById.get(stop.place_id);
    const coords = place?.coords;
    if (!place || !coords) continue;
    const expectedKm =
      previous.lineKm + (stop.chainage_km - previous.chainageKm);
    const lineKm = kmAlongLine(
      line,
      coords,
      Math.max(previous.lineKm, expectedKm - 1),
      expectedKm + 1,
    );
    found.push({ stop, place: { ...place, coords }, lineKm });
    if (lineKm !== undefined)
      previous = { chainageKm: stop.chainage_km, lineKm };
  }
  return found;
}

// Consecutive pieces of the same street become one.
const collapse = (names: readonly string[]) =>
  names.filter((name, i) => name !== names[i - 1]);

const listOf = (names: readonly string[]) => names.join(" → ");

/**
 * What's wrong with a route's line, one line per problem, each starting with
 * the test it fails. Empty when the line passes T8 to T11.
 */
export function lineProblems(
  route: Route,
  line: RouteLine,
  stops: readonly RouteStop[],
  places: readonly Place[],
): string[] {
  const problems: string[] = [];
  const streets = line.properties.streets;

  // T8. The street sequence starts and ends at the terminal, a place.
  const listed = route.street_sequence.slice(1, -1);
  for (const street of streets) {
    const lengthKm = street.to_km - street.from_km;
    if (street.lptrp_name === null && lengthKm > MAX_UNLISTED_KM) {
      problems.push(
        `T8: ${Math.round(lengthKm * 1000)} m on ${street.osm_name || "an unnamed road"} from km ${street.from_km.toFixed(2)}, a street the LPTRP doesn't list`,
      );
    }
  }
  const onLine = collapse(streets.flatMap((street) => street.lptrp_name ?? []));
  if (listOf(onLine) !== listOf(listed)) {
    problems.push(
      `T8: the line runs ${listOf(onLine)}; the LPTRP lists ${listOf(listed)}`,
    );
  }

  // T9. The downtown loop is the streets the LPTRP lists only once; the rest
  // are passed both ways.
  const loop = listed.filter(
    (name) => listed.indexOf(name) === listed.lastIndexOf(name),
  );
  const loopOnLine = onLine.filter((name) => loop.includes(name));
  if (listOf(loopOnLine) !== listOf(loop)) {
    problems.push(
      `T9: the downtown loop runs ${listOf(loopOnLine)}; the LPTRP lists ${listOf(loop)}, once and one way`,
    );
  }

  // T10
  const lengthKm = lineLengthKm(line);
  const official = route.official_length_km;
  if (Math.abs(lengthKm - official) > official * LENGTH_TOLERANCE) {
    problems.push(
      `T10: the line is ${lengthKm.toFixed(2)} km; the LPTRP gives ${official} km (±${LENGTH_TOLERANCE * 100}%)`,
    );
  }

  // T11
  for (const { stop, place, lineKm } of stopsAlongLine(line, stops, places)) {
    if (lineKm === undefined) {
      problems.push(`T11: ${place.name} isn't found along the line`);
    } else if (Math.abs(lineKm - stop.chainage_km) > STOP_TOLERANCE_KM) {
      problems.push(
        `T11: ${place.name} is at km ${lineKm.toFixed(2)} along the line; its chainage is ${stop.chainage_km} km (±${STOP_TOLERANCE_KM} km)`,
      );
    }
  }

  return problems;
}
