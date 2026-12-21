// Traces a route's line along its LPTRP streets and saves it as
// data/lines/<lptrp_no>.geojson, with the street each piece is on.
//
//   pnpm data:trace 7 <sources folder> [--refresh] [--checked-by-eye]
//
// The road path comes from the public OSRM server (OpenStreetMap data), asked
// once: the answer is kept in <sources>/osrm-route-<n>.json and reused, and
// --refresh asks again (after the via-points change). Waypoints are the
// route's pinned stops in chainage order, back to km 0, plus the via-points
// in <sources>/route-<n>-via.json that keep the router on the LPTRP streets.
// A person checks the line by eye in geojson.io; --checked-by-eye records that.
//
// Each route needs its own street names (STREETS) below. A downtown loop
// (LOOPS) is saved as a segment by the route that traced it first (route 7's
// south loop); other routes on the same loop don't overwrite it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const OSRM = "https://router.project-osrm.org/route/v1/driving";

// OpenStreetMap's names for each LPTRP street, as normalized by normalize().
// The LPTRP's own name always matches; other names only once agreed by eye.
const STREETS: Record<number, Record<string, string[]>> = {
  7: {
    // OpenStreetMap names the whole road from Marasbaras to Real Street
    // "Tacloban-Baybay South Road"; the LPTRP calls this stretch Tabuan
    // National Highway. Same road, checked by eye on 2026-10-24.
    "Tabuan National Highway": ["Tacloban-Baybay South Road"],
    "Real Street": [],
    "Justice Romualdez Street": [],
    "Rizal Avenue": [],
    "Avenida Veteranos": [],
  },
  8: {
    "Sergio Osmeña Avenue": ["President Sergio Osmeña Avenue"],
    // No road is named Sabang Road on OpenStreetMap; Mendiola Boulevard joins
    // Osmeña Avenue, Veteranos and Quezon Boulevard where the LPTRP puts it.
    // To check by eye.
    "Sabang Road": ["Mendiola Boulevard"],
    "Avenida Veteranos": [],
    "Real Street": [],
    "Justice Romualdez Street": [],
    "Quezon Boulevard": [],
  },
  10: {
    // OpenStreetMap names the LPTRP's one road by its stretches. To check by eye.
    "Picas-San Jose-DZR Airport Road": [
      "Airport Road",
      "San Jose Road",
      "Picas Road",
      "Purok 4 Burayan Road",
    ],
    // As on route 7: the stretch of Tacloban-Baybay South Road by Robinsons.
    "Real Street": ["Tacloban-Baybay South Road"],
    "Justice Romualdez Street": [],
    "Rizal Avenue": [],
    "Avenida Veteranos": [],
  },
};

// The downtown loop each route uses, saved as its own segment so the other
// routes on it can reuse it: from where the line leaves `before` onto the
// first loop street until it is back on `after`.
const LOOPS: Record<
  number,
  { name: string; before: string; streets: string[]; after: string }
> = {
  7: {
    name: "south-loop",
    before: "Real Street",
    streets: ["Justice Romualdez Street", "Rizal Avenue", "Avenida Veteranos"],
    after: "Real Street",
  },
};

// Douglas–Peucker tolerance: keeps every bend wider than this.
const SIMPLIFY_M = 5;

type Position = [lng: number, lat: number];
type Via = { after_km: number; lat: number; lng: number; note?: string };
type Waypoint = { label: string; km?: number; position: Position };
type OsrmStep = {
  name: string;
  ref?: string;
  distance: number;
  geometry: { coordinates: Position[] };
};
type OsrmRoute = {
  code: string;
  message?: string;
  routes: {
    distance: number;
    legs: { distance: number; steps: OsrmStep[] }[];
  }[];
  waypoints: { name: string; distance: number; location: Position }[];
};
type Piece = { osm: string; lptrp: string | null; coordinates: Position[] };

const args = process.argv.slice(2);
const lptrpNo = Number(args[0]);
const sources = args[1];
const refresh = args.includes("--refresh");
const checkedByEye = args.includes("--checked-by-eye");
if (!Number.isInteger(lptrpNo) || !sources) {
  console.error(
    "Usage: pnpm data:trace <lptrp_no> <sources folder> [--refresh] [--checked-by-eye]",
  );
  process.exit(1);
}
const streetNames = STREETS[lptrpNo];
const loop = LOOPS[lptrpNo];
if (!streetNames) {
  console.error(`Route ${lptrpNo} isn't set up for tracing yet.`);
  process.exit(1);
}

const dataDir = path.join(process.cwd(), "data");
const readJson = <T,>(file: string): T =>
  JSON.parse(readFileSync(file, "utf8")) as T;

// ---------- the route, its stops and their pins ----------

const route = readJson<
  { lptrp_no: number; name: string; official_length_km: number }[]
>(path.join(dataDir, "routes.json")).find((r) => r.lptrp_no === lptrpNo);
if (!route) throw new Error(`No route ${lptrpNo} in data/routes.json`);

const pins = new Map(
  readJson<
    { id: string; name: string; coords?: { lat: number; lng: number } }[]
  >(path.join(dataDir, "places.json")).map((place) => [place.id, place]),
);
const stops = readJson<
  { lptrp_no: number; place_id: string; chainage_km: number }[]
>(path.join(dataDir, "route-stops.json"))
  .filter((stop) => stop.lptrp_no === lptrpNo)
  .sort((a, b) => a.chainage_km - b.chainage_km);

const viaFile = path.join(sources, `route-${lptrpNo}-via.json`);
const vias: Via[] = existsSync(viaFile) ? readJson<Via[]>(viaFile) : [];

// Each pinned stop in chainage order, its via-points after it, and km 0
// again at the end to close the circuit. Unpinned stops are skipped.
const waypoints: Waypoint[] = [];
for (const [index, stop] of stops.entries()) {
  const place = pins.get(stop.place_id);
  if (place?.coords) {
    waypoints.push({
      label: place.name,
      km: stop.chainage_km,
      position: [place.coords.lng, place.coords.lat],
    });
  }
  const next = stops[index + 1]?.chainage_km ?? Infinity;
  for (const via of vias) {
    if (via.after_km >= stop.chainage_km && via.after_km < next) {
      waypoints.push({
        label: `via${via.note ? ` (${via.note})` : ""}`,
        position: [via.lng, via.lat],
      });
    }
  }
}
const first = waypoints[0];
if (!first) throw new Error(`Route ${lptrpNo} has no pinned stops`);
waypoints.push({ ...first, label: `${first.label} (back to km 0)` });

// ---------- OSRM, asked once ----------

const cacheFile = path.join(sources, `osrm-route-${lptrpNo}.json`);
let osrm: OsrmRoute;
if (existsSync(cacheFile) && !refresh) {
  osrm = readJson<OsrmRoute>(cacheFile);
} else {
  const coordinates = waypoints
    .map(({ position }) => position.map((n) => n.toFixed(6)).join(","))
    .join(";");
  // Each landmark is passed in both directions but pinned on one side of the
  // road, so asking for the curb side (approaches=curb) made the router loop
  // round to touch it from that side. A heading instead: the compass
  // direction from the previous waypoint (to the next, for the first) makes
  // each pin snap to the road, or the carriageway, going the trip's way,
  // within 60 m, so the router passes it without turning. (OSRM rejects
  // curb and a heading together.)
  const headingDegrees = (from: Position, to: Position) => {
    const rad = Math.PI / 180;
    const y = Math.sin((to[0] - from[0]) * rad) * Math.cos(to[1] * rad);
    const x =
      Math.cos(from[1] * rad) * Math.sin(to[1] * rad) -
      Math.sin(from[1] * rad) *
        Math.cos(to[1] * rad) *
        Math.cos((to[0] - from[0]) * rad);
    return Math.round((Math.atan2(y, x) / rad + 360) % 360);
  };
  const bearings = waypoints
    .map((waypoint, i) => {
      const previous = waypoints[i - 1];
      const next = waypoints[i + 1];
      const heading = previous
        ? headingDegrees(previous.position, waypoint.position)
        : headingDegrees(waypoint.position, next!.position);
      return `${heading},90`;
    })
    .join(";");
  const radiuses = waypoints.map(() => "60").join(";");
  const url = `${OSRM}/${coordinates}?overview=full&geometries=geojson&steps=true&bearings=${bearings}&radiuses=${radiuses}`;
  const response = await fetch(url, {
    headers: { "User-Agent": "pira-plete trace-route (one-off)" },
  });
  osrm = (await response.json()) as OsrmRoute;
  if (osrm.code !== "Ok") {
    throw new Error(`OSRM: ${osrm.code} ${osrm.message ?? ""}`);
  }
  writeFileSync(cacheFile, `${JSON.stringify(osrm)}\n`);
}
const osrmRoute = osrm.routes[0];
if (!osrmRoute) throw new Error("OSRM returned no route");

// ---------- geometry helpers (local metres around the route) ----------

const EARTH_RADIUS_M = 6371008.8;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const metres = (a: Position, b: Position) => {
  const dLat = radians(b[1] - a[1]);
  const dLng = radians(b[0] - a[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a[1])) * Math.cos(radians(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
};
const lengthM = (line: Position[]) =>
  line.slice(1).reduce((sum, point, i) => sum + metres(line[i]!, point), 0);

// Douglas–Peucker on a flat projection, which is accurate to well under a
// metre over a few km near the equator.
function simplify(line: Position[], toleranceM: number): Position[] {
  if (line.length <= 2) return line;
  const k = Math.cos(radians(line[0]![1])) * 111320;
  const xy = line.map(([lng, lat]) => [lng * k, lat * 110540] as const);
  const keep = new Array<boolean>(line.length).fill(false);
  keep[0] = keep[line.length - 1] = true;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    const [ax, ay] = xy[start]!;
    const [bx, by] = xy[end]!;
    const dx = bx - ax;
    const dy = by - ay;
    const span = Math.hypot(dx, dy);
    let farthest = -1;
    let farthestM = 0;
    for (let i = start + 1; i < end; i++) {
      const [px, py] = xy[i]!;
      const offM =
        span === 0
          ? Math.hypot(px - ax, py - ay)
          : Math.abs(dx * (ay - py) - dy * (ax - px)) / span;
      if (offM > farthestM) {
        farthest = i;
        farthestM = offM;
      }
    }
    if (farthestM > toleranceM) {
      keep[farthest] = true;
      stack.push([start, farthest], [farthest, end]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

const round = ([lng, lat]: Position): Position => [
  Number(lng.toFixed(6)),
  Number(lat.toFixed(6)),
];

// ---------- streets: OSM names to LPTRP names ----------

// "Real St." and "Real Street" compare equal.
const normalize = (name: string) =>
  name
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\bst\b/g, "street")
    .replace(/\bave\b/g, "avenue")
    .replace(/\bblvd\b/g, "boulevard")
    .replace(/\s+/g, " ")
    .trim();

const lptrpNameOf = (osm: string): string | null => {
  const wanted = normalize(osm);
  if (!wanted) return null;
  for (const [lptrp, aliases] of Object.entries(streetNames)) {
    if ([lptrp, ...aliases].some((name) => normalize(name) === wanted)) {
      return lptrp;
    }
  }
  return null;
};

// One piece per run of steps on the same road, joined end to end.
const pieces: Piece[] = [];
for (const step of osrmRoute.legs.flatMap((leg) => leg.steps)) {
  const coordinates = step.geometry.coordinates;
  if (step.distance === 0 || coordinates.length < 2) continue;
  const osm = step.name || step.ref || "";
  const last = pieces.at(-1);
  if (last && last.osm === osm) {
    last.coordinates.push(...coordinates.slice(1));
  } else {
    pieces.push({
      osm,
      lptrp: lptrpNameOf(osm),
      coordinates: [...coordinates],
    });
  }
}

// Each piece simplified on its own, so the street boundaries stay exact.
const simplified = pieces.map((piece) => ({
  ...piece,
  coordinates: simplify(piece.coordinates, SIMPLIFY_M).map(round),
}));
const line: Position[] = simplified.flatMap((piece, i) =>
  i === 0 ? piece.coordinates : piece.coordinates.slice(1),
);
let km = 0;
const streets = simplified.map((piece) => {
  const from = km;
  km += lengthM(piece.coordinates) / 1000;
  return {
    lptrp_name: piece.lptrp,
    osm_name: piece.osm,
    from_km: Number(from.toFixed(3)),
    to_km: Number(km.toFixed(3)),
  };
});

// ---------- the downtown loop segment ----------

const loopStart = !loop
  ? -1
  : streets.findIndex(
      (street, i) =>
        street.lptrp_name === loop!.streets[0] &&
        streets.slice(0, i).some((s) => s.lptrp_name === loop!.before),
    );
const loopEnd = !loop
  ? -1
  : streets.findIndex(
      (street, i) => i > loopStart && street.lptrp_name === loop.after,
    );
const loopPieces =
  loopStart >= 0 && loopEnd > loopStart
    ? simplified.slice(loopStart, loopEnd)
    : [];

// ---------- write ----------

const lineFile = path.join(dataDir, "lines", `${lptrpNo}.geojson`);
const feature = {
  type: "Feature",
  properties: {
    lptrp_no: lptrpNo,
    path_source: "router_guess",
    path_confidence: checkedByEye ? "checked_by_eye" : "router_guess",
    streets,
  },
  geometry: { type: "LineString", coordinates: line },
};
writeFileSync(lineFile, `${JSON.stringify(feature)}\n`);

if (loop && loopPieces.length > 0) {
  mkdirSync(path.join(dataDir, "segments"), { recursive: true });
  const segmentFile = path.join(dataDir, "segments", `${loop.name}.geojson`);
  const segment = {
    type: "Feature",
    properties: {
      name: loop.name,
      traced_with_route: lptrpNo,
      streets: loopPieces.map((piece) => piece.lptrp),
    },
    geometry: {
      type: "LineString",
      coordinates: loopPieces.flatMap((piece, i) =>
        i === 0 ? piece.coordinates : piece.coordinates.slice(1),
      ),
    },
  };
  writeFileSync(segmentFile, `${JSON.stringify(segment)}\n`);
}

// ---------- report ----------

const totalKm = lengthM(line) / 1000;
console.log(`Route ${lptrpNo}, ${route.name}`);
console.log(
  `  ${waypoints.length} waypoints, ${line.length} points, ${(readFileSync(lineFile).length / 1024).toFixed(1)} KB`,
);
console.log(
  `  length ${totalKm.toFixed(2)} km against the LPTRP's ${route.official_length_km} km (${(((totalKm - route.official_length_km) / route.official_length_km) * 100).toFixed(1)}%)`,
);
console.log("\nStreets in order (LPTRP name ← OSM name, km):");
for (const street of streets) {
  const lengthKm = street.to_km - street.from_km;
  console.log(
    `  ${(street.lptrp_name ?? "?").padEnd(26)} ← ${(street.osm_name || "(unnamed)").padEnd(32)} ${street.from_km.toFixed(2).padStart(6)} to ${street.to_km.toFixed(2).padStart(6)}  (${(lengthKm * 1000).toFixed(0)} m)`,
  );
}
console.log("\nWaypoints (km along the router's path; where each snapped):");
let legKm = 0;
for (const [i, waypoint] of waypoints.entries()) {
  const snapped = osrm.waypoints[i];
  console.log(
    `  ${legKm.toFixed(2).padStart(6)} km  ${waypoint.label.padEnd(36)} chainage ${waypoint.km ?? "-"}  snapped ${snapped ? `${snapped.distance.toFixed(0)} m onto "${snapped.name}"` : "?"}`,
  );
  legKm += (osrmRoute.legs[i]?.distance ?? 0) / 1000;
}
if (loop) {
  console.log(
    loopPieces.length > 0
      ? `\nDowntown loop saved as data/segments/${loop.name}.geojson (${loopPieces.map((p) => p.lptrp).join(" → ")}).`
      : `\nDowntown loop not found: the line doesn't go ${loop.before} → ${loop.streets.join(" → ")} → ${loop.after}.`,
  );
}
