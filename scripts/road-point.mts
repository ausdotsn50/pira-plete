// The point of a route's road nearest to a place (ADR 0024). The pin of a
// landmark goes there, not on the place itself, because an OpenStreetMap
// record is often a building or a compound beside the road.
// scripts/draft-pins.mts uses it.

export type Position = [lng: number, lat: number];

// A flat projection, in km: accurate over the few km of a city.
const kmPerLng = Math.cos((11.24 * Math.PI) / 180) * 111.32;
const kmPerLat = 110.574;

/** Where a place meets the road, and how far along and off the road that is. */
export type OnRoad = {
  position: Position;
  /** Km along the road from its first point. */
  km: number;
  /** Km from the place to the point. */
  offKm: number;
};

/**
 * The point of the road nearest to the place. A road can pass the same place
 * twice, such as on the way out and on the way back. With `near`, only the
 * part of the road within `withinKm` of the km `km` counts, so the point is
 * on the pass that the landmark belongs to.
 */
export function pointOnRoad(
  line: readonly Position[],
  place: Position,
  near?: { km: number; withinKm: number },
): OnRoad {
  let best: OnRoad | undefined;
  let startKm = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const ax = (place[0] - a[0]) * kmPerLng;
    const ay = (place[1] - a[1]) * kmPerLat;
    const dx = (b[0] - a[0]) * kmPerLng;
    const dy = (b[1] - a[1]) * kmPerLat;
    const spanKm = Math.hypot(dx, dy);
    const endKm = startKm + spanKm;
    let t = spanKm > 0 ? (ax * dx + ay * dy) / (spanKm * spanKm) : 0;
    if (near) {
      // Keep t inside the part of this piece that is near enough.
      const lo = near.km - near.withinKm;
      const hi = near.km + near.withinKm;
      if (endKm < lo || startKm > hi) {
        startKm = endKm;
        continue;
      }
      if (spanKm > 0) {
        t = Math.max(t, (lo - startKm) / spanKm);
        t = Math.min(t, (hi - startKm) / spanKm);
      }
    }
    t = Math.min(1, Math.max(0, t));
    const offKm = Math.hypot(ax - t * dx, ay - t * dy);
    if (!best || offKm < best.offKm) {
      best = {
        position: [
          Number((a[0] + t * (b[0] - a[0])).toFixed(6)),
          Number((a[1] + t * (b[1] - a[1])).toFixed(6)),
        ],
        km: startKm + t * spanKm,
        offKm,
      };
    }
    startKm = endKm;
  }
  if (!best) throw new Error("The road has no part near the km given");
  return best;
}
