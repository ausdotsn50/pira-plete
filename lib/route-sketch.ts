// The geometry of a route sketch (decision 0007): the traced line projected
// to screen pixels, framed on one trip, with that trip's stretch, direction
// arrows and the pinned stops. Plain numbers and path strings only; the
// RouteSketch component draws them as SVG.
import type { Pass } from "./distance";
import { distanceKm } from "./geo";
import type { RouteLine } from "./schema";
import type { StopOnLine } from "./route-line";

export type StopRole = "board" | "getOff" | "trip" | "route";

export type SketchStop = {
  placeId: string;
  name: string;
  x: number;
  y: number;
  role: StopRole;
  /**
   * False when its label fits nowhere without overlapping; the dot stays.
   * Where you board and get off are always labelled.
   */
  labelled: boolean;
  /** The label's anchor point, and which way the text runs from it. */
  labelX: number;
  labelY: number;
  labelAnchor: "start" | "end" | "middle";
};

export type Sketch = {
  width: number;
  height: number;
  /** The whole route, drawn under the trip; the SVG clips it to the frame. */
  routePath: string;
  /** The trip's stretch of the line, from boarding to getting off. */
  tripPath: string;
  /** The trip's length along the line, in km. */
  tripKm: number;
  /** Direction arrows along the trip; angle in degrees, 0 pointing right. */
  arrows: { x: number; y: number; angle: number }[];
  stops: SketchStop[];
};

/** The content width on a 390px screen with 24px gutters (H10). */
export const SKETCH_WIDTH = 342;
const MIN_HEIGHT = 240;
const MAX_HEIGHT = 420;
/** Around the trip: a quarter of its size, and at least this many km. */
const MIN_MARGIN_KM = 0.3;
const ARROW_EVERY_KM = 0.6;
/** How far an arrow keeps from a stop's dot, in px. */
const ARROW_CLEARANCE_PX = 16;
/** Label sizes in px, as the component draws them. */
export const LABEL_PX = 14;
export const MAIN_LABEL_PX = 15;
const ROLE_WORD: Partial<Record<StopRole, string>> = {
  board: "Board",
  getOff: "Get off",
};

type Point = { x: number; y: number };
type Position = RouteLine["geometry"]["coordinates"][number];

/**
 * The sketch for one trip. `pass` is the trip's pair of stops
 * (`shortestForwardPass`); `stopsOnLine` places every pinned stop on the line
 * (`stopsAlongLine`). A stop without a pin is placed by its chainage, scaled
 * to the line's length.
 */
export function routeSketch(
  line: RouteLine,
  stopsOnLine: readonly StopOnLine[],
  pass: Pass,
  circuitKm: number,
  width = SKETCH_WIDTH,
): Sketch {
  const coords = line.geometry.coordinates;

  // Km along the line at each vertex.
  const vertexKm = [0];
  for (let i = 1; i < coords.length; i++) {
    vertexKm.push(
      vertexKm[i - 1]! + distanceKm(latLng(coords[i - 1]!), latLng(coords[i]!)),
    );
  }
  const lineKm = vertexKm.at(-1)!;

  // Flat km around the line's mean latitude, x east and y south (screen).
  const meanLat = coords.reduce((sum, [, lat]) => sum + lat, 0) / coords.length;
  const origin = coords[0]!;
  const kmPerLng = 111.32 * Math.cos((meanLat * Math.PI) / 180);
  const kmPerLat = 110.574;
  const flat = ([lng, lat]: Position): Point => ({
    x: (lng - origin[0]) * kmPerLng,
    y: -(lat - origin[1]) * kmPerLat,
  });
  const flatLine = coords.map(flat);

  // Where a stop sits along the line: found by its pin, or by its chainage.
  const stopKm = (stop: Pass["from"]) =>
    stopsOnLine.find(
      (found) =>
        found.stop.place_id === stop.place_id &&
        found.stop.chainage_km === stop.chainage_km,
    )?.lineKm ?? (stop.chainage_km * lineKm) / circuitKm;
  const fromKm = stopKm(pass.from);
  let toKm = stopKm(pass.to);
  // A pass that wraps past km 0 (Robinsons km 12 → NIA) runs on past the end.
  if (toKm <= fromKm) toKm += lineKm;

  const pointAt = (km: number): Point => {
    const along = Math.min(Math.max(km, 0), lineKm);
    let i = 1;
    while (i < vertexKm.length - 1 && vertexKm[i]! < along) i++;
    const a = flatLine[i - 1]!;
    const b = flatLine[i]!;
    const span = vertexKm[i]! - vertexKm[i - 1]!;
    const t = span > 0 ? (along - vertexKm[i - 1]!) / span : 0;
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
  };
  // The line between two km, with its end points cut exactly.
  const stretch = (startKm: number, endKm: number): Point[] => [
    pointAt(startKm),
    ...flatLine.filter(
      (_, i) => vertexKm[i]! > startKm && vertexKm[i]! < endKm,
    ),
    pointAt(endKm),
  ];
  const tripKm = toKm - fromKm;
  const trip =
    toKm <= lineKm
      ? stretch(fromKm, toKm)
      : [...stretch(fromKm, lineKm), ...stretch(0, toKm - lineKm).slice(1)];

  // The frame: the trip plus a margin, as wide as the screen allows.
  const xs = trip.map((p) => p.x);
  const ys = trip.map((p) => p.y);
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  const margin = Math.max(
    MIN_MARGIN_KM,
    0.25 * Math.max(maxX - minX, maxY - minY),
  );
  minX -= margin;
  maxX += margin;
  minY -= margin;
  maxY += margin;
  let scale = width / (maxX - minX);
  let height = (maxY - minY) * scale;
  if (height < MIN_HEIGHT) {
    const extra = (MIN_HEIGHT / scale - (maxY - minY)) / 2;
    minY -= extra;
    height = MIN_HEIGHT;
  } else if (height > MAX_HEIGHT) {
    scale = MAX_HEIGHT / (maxY - minY);
    const extra = (width / scale - (maxX - minX)) / 2;
    minX -= extra;
    height = MAX_HEIGHT;
  }
  const toScreen = (p: Point): Point => ({
    x: (p.x - minX) * scale,
    y: (p.y - minY) * scale,
  });
  const path = (points: Point[]) =>
    points
      .map(toScreen)
      .map(
        (p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      )
      .join(" ");

  // Arrows evenly along the trip, each pointing the way it runs there.
  const arrowCount = Math.max(1, Math.floor(tripKm / ARROW_EVERY_KM));
  const arrows = Array.from({ length: arrowCount }, (_, i) => {
    const km = fromKm + ((i + 0.5) * tripKm) / arrowCount;
    const at = (k: number) => toScreen(pointAt(k > lineKm ? k - lineKm : k));
    const here = at(km);
    const ahead = at(km + 0.02);
    const behind = at(km - 0.02);
    return {
      x: Number(here.x.toFixed(1)),
      y: Number(here.y.toFixed(1)),
      angle: Math.round(
        (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI,
      ),
    };
  });

  // The pinned stops inside the frame, each place once.
  const onTrip = (km: number | undefined) =>
    km !== undefined &&
    ((km >= fromKm && km <= toKm) ||
      (km + lineKm >= fromKm && km + lineKm <= toKm));
  const roleOf = (found: StopOnLine): StopRole =>
    found.stop.place_id === pass.from.place_id
      ? "board"
      : found.stop.place_id === pass.to.place_id
        ? "getOff"
        : onTrip(found.lineKm)
          ? "trip"
          : "route";
  const byPlace = new Map<string, StopOnLine>();
  for (const found of stopsOnLine) {
    const seen = byPlace.get(found.stop.place_id);
    // A place passed twice is drawn once; prefer the pass the trip rides.
    if (!seen || (!onTrip(seen.lineKm) && onTrip(found.lineKm))) {
      byPlace.set(found.stop.place_id, found);
    }
  }
  const order: StopRole[] = ["board", "getOff", "trip", "route"];
  const candidates = [...byPlace.values()]
    .map((found) => {
      const p = toScreen(
        flat([found.place.coords.lng, found.place.coords.lat]),
      );
      return { found, role: roleOf(found), x: p.x, y: p.y };
    })
    .filter(({ x, y }) => x >= 0 && x <= width && y >= 0 && y <= height)
    .sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));

  // Each label tries right of its dot, then left, then centred above, then
  // below, and takes the first spot inside the frame that overlaps no label
  // already placed and no other dot. Board and get-off go first and always
  // get a spot; another stop's label is skipped when nothing is clear.
  type Box = { left: number; right: number; top: number; bottom: number };
  const DOT_PX = 9;
  const dots: (Box & { placeId: string })[] = candidates.map(
    ({ found, x, y }) => ({
      placeId: found.stop.place_id,
      left: x - DOT_PX,
      right: x + DOT_PX,
      top: y - DOT_PX,
      bottom: y + DOT_PX,
    }),
  );
  const overlaps = (a: Box, b: Box) =>
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top;
  const placed: Box[] = [];
  const stops = candidates.map(({ found, role, x, y }): SketchStop => {
    const main = role === "board" || role === "getOff";
    const size = main ? MAIN_LABEL_PX : LABEL_PX;
    const text = `${found.place.name}${ROLE_WORD[role] ? ` ${ROLE_WORD[role]}` : ""}`;
    const textWidth = text.length * size * 0.56;
    const half = size * 0.7;
    // Centred labels slide sideways to stay inside the frame.
    const centreX = Math.min(Math.max(x, textWidth / 2), width - textWidth / 2);
    const spots = [
      {
        labelX: x + 12,
        labelY: y,
        labelAnchor: "start" as const,
        left: x + 12,
      },
      {
        labelX: x - 12,
        labelY: y,
        labelAnchor: "end" as const,
        left: x - 12 - textWidth,
      },
      {
        labelX: centreX,
        labelY: y - 18,
        labelAnchor: "middle" as const,
        left: centreX - textWidth / 2,
      },
      {
        labelX: centreX,
        labelY: y + 20,
        labelAnchor: "middle" as const,
        left: centreX - textWidth / 2,
      },
    ].map((spot) => ({
      ...spot,
      box: {
        left: spot.left,
        right: spot.left + textWidth,
        top: spot.labelY - half,
        bottom: spot.labelY + half,
      },
    }));
    const inside = spots.filter(
      ({ box }) =>
        box.left >= 0 &&
        box.right <= width &&
        box.top >= 0 &&
        box.bottom <= height,
    );
    const clear = inside.find(
      ({ box }) =>
        !placed.some((other) => overlaps(box, other)) &&
        !dots.some(
          (dot) => dot.placeId !== found.stop.place_id && overlaps(box, dot),
        ),
    );
    const chosen = clear ?? (main ? (inside[0] ?? spots[2]) : undefined);
    if (chosen) placed.push(chosen.box);
    return {
      placeId: found.stop.place_id,
      name: found.place.name,
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      role,
      labelled: chosen !== undefined,
      labelX: Number((chosen ?? spots[0]!).labelX.toFixed(1)),
      labelY: Number((chosen ?? spots[0]!).labelY.toFixed(1)),
      labelAnchor: (chosen ?? spots[0]!).labelAnchor,
    };
  });

  // An arrow on top of a stop's dot hides both: drop it, keeping at least
  // the one nearest the middle of the trip.
  const clear = arrows.filter((arrow) =>
    stops.every(
      (stop) =>
        Math.hypot(arrow.x - stop.x, arrow.y - stop.y) >= ARROW_CLEARANCE_PX,
    ),
  );
  const shownArrows =
    clear.length > 0
      ? clear
      : arrows.slice(
          Math.floor(arrows.length / 2),
          Math.floor(arrows.length / 2) + 1,
        );

  return {
    width,
    height: Math.round(height),
    routePath: path(flatLine),
    tripPath: path(trip),
    tripKm,
    arrows: shownArrows,
    stops,
  };
}

const latLng = ([lng, lat]: Position) => ({ lat, lng });
