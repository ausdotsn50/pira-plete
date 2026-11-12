// The point check (UC05): how far a spot on the map is from the nearest
// route, and which way the route runs there. Lines are in the direction of
// travel (each is traced in chainage order), so a segment's bearing is the
// way the vehicles go.
import type { LatLng } from "./geo";
import { km, type Km } from "./types";

/** A route's line as the map has it: [lng, lat] points in travel order. */
export type CheckLine = {
  lptrpNo: number;
  name: string;
  coordinates: readonly (readonly [number, number])[];
};

/** Within this of a route, the spot is worth walking from (the UC05 rule). */
export const WALK_RADIUS_KM = km(0.4);
/** Two passes this close to each other are the same street, both ways. */
const SAME_STREET_KM = 0.03;

export type PointCheck =
  | {
      kind: "near";
      lptrpNo: number;
      name: string;
      /** Straight-line distance from the spot to the line. */
      offKm: Km;
      /** Which way the route runs there: a compass word, or both ways. */
      runs: Compass | "both ways";
    }
  | { kind: "off" };

export type Compass =
  | "north"
  | "northeast"
  | "east"
  | "southeast"
  | "south"
  | "southwest"
  | "west"
  | "northwest";

const COMPASS: Compass[] = [
  "north",
  "northeast",
  "east",
  "southeast",
  "south",
  "southwest",
  "west",
  "northwest",
];

/** A bearing in degrees clockwise from north, as one of 8 compass words. */
export function compassWord(bearing: number): Compass {
  const index = Math.round((((bearing % 360) + 360) % 360) / 45) % 8;
  return COMPASS[index]!;
}

type Hit = { offKm: number; bearing: number };

/** Each segment's nearest distance to the spot, and its bearing. */
function segmentHits(line: CheckLine, spot: LatLng): Hit[] {
  // A flat projection around the spot, in km: accurate to well under a
  // metre over the few hundred metres that matter here.
  const kmPerLng = 111.32 * Math.cos((spot.lat * Math.PI) / 180);
  const kmPerLat = 110.574;
  const hits: Hit[] = [];
  const points = line.coordinates;
  for (let i = 1; i < points.length; i++) {
    const [aLng, aLat] = points[i - 1]!;
    const [bLng, bLat] = points[i]!;
    const p = {
      x: (aLng - spot.lng) * kmPerLng,
      y: (aLat - spot.lat) * kmPerLat,
    };
    const q = {
      x: (bLng - spot.lng) * kmPerLng,
      y: (bLat - spot.lat) * kmPerLat,
    };
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) continue;
    const t = Math.min(1, Math.max(0, -(p.x * dx + p.y * dy) / lengthSquared));
    hits.push({
      offKm: Math.hypot(p.x + t * dx, p.y + t * dy),
      // Clockwise from north: x is east, y is north.
      bearing: (Math.atan2(dx, dy) * 180) / Math.PI,
    });
  }
  return hits;
}

/** The difference between two bearings, 0 to 180 degrees. */
const turn = (a: number, b: number) => {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
};

/**
 * The nearest route within 400 m of a spot, how far it is, and which way it
 * runs there. A two-way stretch, where the line passes the same street
 * twice in opposite directions, runs both ways.
 */
export function checkPoint(
  lines: readonly CheckLine[],
  spot: LatLng,
): PointCheck {
  let best: { line: CheckLine; hits: Hit[]; offKm: number } | undefined;
  for (const line of lines) {
    const hits = segmentHits(line, spot);
    const offKm = Math.min(...hits.map((hit) => hit.offKm));
    if (!best || offKm < best.offKm) best = { line, hits, offKm };
  }
  if (!best || !(best.offKm <= WALK_RADIUS_KM)) return { kind: "off" };

  const { line, hits, offKm } = best;
  const close = hits.filter((hit) => hit.offKm <= offKm + SAME_STREET_KM);
  const nearest = close.reduce((a, b) => (b.offKm < a.offKm ? b : a));
  const bothWays = close.some(
    (hit) => turn(hit.bearing, nearest.bearing) > 135,
  );
  return {
    kind: "near",
    lptrpNo: line.lptrpNo,
    name: line.name,
    offKm: km(offKm),
    runs: bothWays ? "both ways" : compassWord(nearest.bearing),
  };
}

/**
 * A walk as commuters say it: to the nearest 10 m, at least 10 m. "About
 * 200 m" never claims more than the map and the pin can tell.
 */
export function walkMetres(distance: Km): number {
  return Math.max(10, Math.round((distance * 1000) / 10) * 10);
}
