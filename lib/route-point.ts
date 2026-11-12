// A place that isn't a matrix landmark, on a route (decision 0006, board
// anywhere). The line only says where the place falls; its km comes from the
// two pinned landmarks either side, so the line's small errors don't add up and
// a point at a landmark gets exactly that landmark's matrix km. The result is a
// stop like any other, so the pass, the wrong-way rule and the map's stretch
// work on it unchanged.
import { distanceKm, type LatLng } from "./geo";
import { lineLengthKm, stopsAlongLine, type StopOnLine } from "./route-line";
import type { Place, RouteLine, RouteStop } from "./schema";
import { km, type Km } from "./types";

/** Within this of the line, board right there. */
export const BOARD_HERE_KM = km(0.15);
/** Within this of the line, walk to it. Farther, this route doesn't pass here. */
export const WALK_TO_ROUTE_KM = km(0.4);
/** Places this far apart on the line are separate passes of the same street. */
const SAME_PASS_KM = 0.3;
/** Another pass this much farther off than the nearest is still the street. */
const SAME_STREET_KM = 0.03;

/** Where a point falls on the line: its km along it, and how far off it is. */
export type LinePass = { lineKm: Km; offKm: Km };

/**
 * Where a point falls on the line, once per pass: a two-way stretch runs both
 * ways down one centreline, so a point beside it has two. Empty when the line
 * is more than 400 m away.
 */
export function passesNear(line: RouteLine, point: LatLng): LinePass[] {
  const kmPerLng = 111.32 * Math.cos((point.lat * Math.PI) / 180);
  const kmPerLat = 110.574;
  const hits: { offKm: number; along: number }[] = [];
  const coords = line.geometry.coordinates;
  let startKm = 0;
  for (let i = 1; i < coords.length; i++) {
    const [aLng, aLat] = coords[i - 1]!;
    const [bLng, bLat] = coords[i]!;
    const segmentKm = distanceKm(
      { lat: aLat, lng: aLng },
      { lat: bLat, lng: bLng },
    );
    if (segmentKm > 0) {
      const px = (aLng - point.lng) * kmPerLng;
      const py = (aLat - point.lat) * kmPerLat;
      const dx = (bLng - point.lng) * kmPerLng - px;
      const dy = (bLat - point.lat) * kmPerLat - py;
      const t = Math.min(
        1,
        Math.max(0, -(px * dx + py * dy) / (dx * dx + dy * dy)),
      );
      hits.push({
        offKm: Math.hypot(px + t * dx, py + t * dy),
        along: startKm + t * segmentKm,
      });
    }
    startKm += segmentKm;
  }

  const nearest = Math.min(...hits.map((hit) => hit.offKm));
  if (!(nearest <= WALK_TO_ROUTE_KM)) return [];
  const passes: { offKm: number; along: number }[] = [];
  for (const hit of hits) {
    if (hit.offKm > nearest + SAME_STREET_KM) continue;
    const last = passes.at(-1);
    if (!last || hit.along - last.along > SAME_PASS_KM) passes.push(hit);
    else if (hit.offKm < last.offKm) passes[passes.length - 1] = hit;
  }
  return passes.map((pass) => ({
    lineKm: km(pass.along),
    offKm: km(pass.offKm),
  }));
}

/** A pinned stop's km on the matrix, and where it falls on the line. */
export type Anchor = { chainageKm: number; lineKm: number };

/**
 * The matrix km of a point on the line (decision 0006):
 * A's km + (point − A on the line) ÷ (B − A on the line) × (B's km − A's km),
 * for the two anchors either side, going round past the end of the loop. To
 * the nearest metre, so a point at a landmark gets exactly its matrix km.
 */
export function matrixKmAt(
  lineKm: number,
  anchors: readonly Anchor[],
  lineLength: number,
  circuitKm: number,
): Km {
  const first = anchors[0];
  const last = anchors.at(-1);
  if (!first || !last) return km((lineKm * circuitKm) / lineLength);

  let a = last;
  let b = first;
  for (let i = 1; i < anchors.length; i++) {
    if (lineKm >= anchors[i - 1]!.lineKm && lineKm <= anchors[i]!.lineKm) {
      a = anchors[i - 1]!;
      b = anchors[i]!;
      break;
    }
  }
  const wraps = a === last;
  const spanLine = wraps
    ? lineLength - a.lineKm + b.lineKm
    : b.lineKm - a.lineKm;
  const spanKm = wraps
    ? circuitKm - a.chainageKm + b.chainageKm
    : b.chainageKm - a.chainageKm;
  const along =
    wraps && lineKm < a.lineKm
      ? lineKm + lineLength - a.lineKm
      : lineKm - a.lineKm;
  const chainage = a.chainageKm + (along / (spanLine || 1)) * spanKm;
  return km(Math.round((chainage % circuitKm) * 1000) / 1000);
}

/** The whole km a ride is charged: the nearest, at least 1 (decision 0006). */
export const chargedKm = (rideKm: number): Km =>
  km(Math.max(1, Math.round(rideKm)));

/** A place off the matrix, as a route sees it. */
export type PointOnRoute = {
  /** How far it is from the line, for "Walk about N m to the route". */
  offKm: Km;
  /** Its stops on the route, one per pass, for finding the trip's pass. */
  stops: RouteStop[];
  /** The same stops placed on the line, for the map's stretch. */
  onLine: StopOnLine[];
};

/**
 * A place as stops on a route: undefined when the route's line is more than
 * 400 m away, or it has no pinned stops to take km from.
 */
export function pointOnRoute(
  line: RouteLine,
  stops: readonly RouteStop[],
  places: readonly Place[],
  circuitKm: number,
  point: { id: string; name: string; coords: LatLng },
): PointOnRoute | undefined {
  const pinned = stopsAlongLine(line, stops, places);
  const anchors = pinned.flatMap((found) =>
    found.lineKm === undefined
      ? []
      : [{ chainageKm: found.stop.chainage_km, lineKm: found.lineKm }],
  );
  const template = pinned[0];
  if (!template) return undefined;
  const passes = passesNear(line, point.coords);
  if (passes.length === 0) return undefined;

  const length = lineLengthKm(line);
  const onLine = passes.map((pass): StopOnLine => {
    const stop: RouteStop = {
      ...template.stop,
      place_id: point.id,
      chainage_km: matrixKmAt(pass.lineKm, anchors, length, circuitKm),
    };
    return {
      stop,
      place: {
        id: point.id,
        name: point.name,
        names_seen: [],
        coords: { ...point.coords, source: "survey" },
      },
      lineKm: pass.lineKm,
    };
  });
  return {
    offKm: km(Math.min(...passes.map((pass) => pass.offKm))),
    stops: onLine.map((found) => found.stop),
    onLine,
  };
}
