// A route line (data/lines) checked against the route plan (LPTRP) and the
// fare guide, T8 to T11. A route only counts as complete when its line passes:
//   T8  its streets, in order, are the LPTRP's
//   T9  the downtown loop runs once, one way, in the LPTRP's order
//   T10 its length is within 0.5 km of the closer of the two official lengths
//   T11 from each pinned landmark to the next, it is within 0.2 km of the guide
// The limits are in ADR 0021.
import { distanceKm, type LatLng } from "./geo";
import type { Place, Route, RouteLine, RouteStop } from "./schema";
import { km, type Km } from "./types";

/** T8: an unlisted link longer than this means the line left the LPTRP streets. */
export const MAX_UNLISTED_KM = km(0.15);
/** T10: how far the line's length may be from the closer official length. */
export const MAX_LENGTH_DIFFERENCE_KM = km(0.5);
/** T11: how far a stretch between two landmarks may be from the fare guide's. */
export const STRETCH_TOLERANCE_KM = km(0.2);

/** A distance to the metre, for messages: 20.1574 is 20.157. */
export const toMetre = (distance: number): Km =>
  km(Number(distance.toFixed(3)));

/**
 * How far a difference is over its limit, to the metre: 16.22 − 14.22 is
 * exactly 2 km here, whatever the floating point says. Undefined within it.
 */
export function kmOverLimit(difference: number, limit: Km): Km | undefined {
  const over = toMetre(difference - limit);
  return over > 0 ? over : undefined;
}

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

/** The line's length compared with the closer of the two official lengths. */
export type LengthOffOfficial = {
  source: "route plan" | "fare guide";
  officialKm: Km;
  /** How far apart they are, to the metre. */
  offKm: Km;
  /** How far that is over the limit, when it is. */
  overKm?: Km;
};

/**
 * T10: how far a line's length is from the closer official length. The fare
 * guide's total is the circuit; a route without a guide has only the route
 * plan's length.
 */
export function lengthOffOfficial(
  lengthKm: number,
  route: Pick<Route, "official_length_km" | "circuit_km">,
): LengthOffOfficial {
  const planKm = route.official_length_km;
  const guideKm = route.circuit_km;
  const closer =
    guideKm !== undefined &&
    Math.abs(lengthKm - guideKm) < Math.abs(lengthKm - planKm)
      ? { source: "fare guide" as const, officialKm: km(guideKm) }
      : { source: "route plan" as const, officialKm: km(planKm) };
  const difference = Math.abs(lengthKm - closer.officialKm);
  const overKm = kmOverLimit(difference, MAX_LENGTH_DIFFERENCE_KM);
  const compared = { ...closer, offKm: toMetre(difference) };
  return overKm === undefined ? compared : { ...compared, overKm };
}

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

  // T10.
  const lengthKm = lineLengthKm(line);
  const { source, officialKm, offKm, overKm } = lengthOffOfficial(
    lengthKm,
    route,
  );
  if (overKm !== undefined) {
    problems.push(
      `T10: the line is ${toMetre(lengthKm)} km, ${offKm} km from the ${source}'s ${officialKm} km (${overKm} km over the ${MAX_LENGTH_DIFFERENCE_KM} km limit)`,
    );
  }

  // T11. Each stretch is measured on its own, so a small difference doesn't
  // add up along the route. The line is a loop: the last landmark's next one
  // is the first, past the end of the line.
  const found: { name: string; chainageKm: number; lineKm: number }[] = [];
  for (const { stop, place, lineKm } of stopsAlongLine(line, stops, places)) {
    if (lineKm === undefined) {
      problems.push(`T11: ${place.name} isn't found along the line`);
    } else {
      found.push({ name: place.name, chainageKm: stop.chainage_km, lineKm });
    }
  }
  const first = found[0];
  if (first && found.length > 1 && route.circuit_km !== undefined) {
    found.push({
      name: first.name,
      chainageKm: toMetre(first.chainageKm + route.circuit_km),
      lineKm: first.lineKm + lengthKm,
    });
  }
  found.slice(1).forEach((to, i) => {
    const from = found[i]!;
    const onLineKm = to.lineKm - from.lineKm;
    const inGuideKm = to.chainageKm - from.chainageKm;
    const offKm = Math.abs(onLineKm - inGuideKm);
    const overKm = kmOverLimit(offKm, STRETCH_TOLERANCE_KM);
    if (overKm !== undefined) {
      problems.push(
        `T11: ${from.name} (km ${from.chainageKm}) to ${to.name} (km ${to.chainageKm}) is ${toMetre(onLineKm)} km along the line and ${toMetre(inGuideKm)} km in the fare guide, ${toMetre(offKm)} km apart (${overKm} km over the ${STRETCH_TOLERANCE_KM} km limit)`,
      );
    }
  });

  return problems;
}

/** Longitude, latitude: a point of the line. */
type LngLat = [lng: number, lat: number];

/**
 * The stretch of the line a trip rides, from where you board to where you
 * get off, for the map to draw. `pass` is the trip's pair of stops
 * (`shortestForwardPass`) and `stopsOnLine` places the pinned stops on the
 * line (`stopsAlongLine`); a stop without a pin is placed by its chainage,
 * scaled to the line's length. A pass that wraps past km 0 (Robinsons at
 * km 12 to NIA) runs on from the line's end to its start.
 */
export function lineStretch(
  line: RouteLine,
  stopsOnLine: readonly StopOnLine[],
  pass: { from: RouteStop; to: RouteStop },
  circuitKm: number,
): LngLat[] {
  const coords = line.geometry.coordinates;
  const vertexKm = [0];
  for (let i = 1; i < coords.length; i++) {
    vertexKm.push(
      vertexKm[i - 1]! +
        distanceKm(toLatLng(coords[i - 1]!), toLatLng(coords[i]!)),
    );
  }
  const lineKm = vertexKm.at(-1)!;

  const stopKm = (stop: RouteStop) =>
    stopsOnLine.find(
      (found) =>
        found.stop.place_id === stop.place_id &&
        found.stop.chainage_km === stop.chainage_km,
    )?.lineKm ?? (stop.chainage_km * lineKm) / circuitKm;
  const fromKm = stopKm(pass.from);
  const toKm = stopKm(pass.to);

  // The point `along` km down the line, between its two nearest vertices.
  const pointAt = (along: number): LngLat => {
    let i = 1;
    while (i < vertexKm.length - 1 && vertexKm[i]! < along) i++;
    const [aLng, aLat] = coords[i - 1]!;
    const [bLng, bLat] = coords[i]!;
    const span = vertexKm[i]! - vertexKm[i - 1]!;
    const t = span > 0 ? (along - vertexKm[i - 1]!) / span : 0;
    return [aLng + t * (bLng - aLng), aLat + t * (bLat - aLat)];
  };
  // The line between two km, its ends cut exactly where the stops are.
  const between = (startKm: number, endKm: number): LngLat[] => [
    pointAt(startKm),
    ...coords
      .filter((_, i) => vertexKm[i]! > startKm && vertexKm[i]! < endKm)
      .map(([lng, lat]): LngLat => [lng, lat]),
    pointAt(endKm),
  ];

  return toKm > fromKm
    ? between(fromKm, toKm)
    : [...between(fromKm, lineKm), ...between(0, toKm).slice(1)];
}
