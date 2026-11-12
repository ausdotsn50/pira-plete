// Builds every LPTRP route into data/routes.json, routes 7 and 9's stops and
// places into data/places.json and data/route-stops.json, and route 9's line
// into data/lines/9.geojson, from:
//   - the LPTRP (LTFRB MC 2024-035): all 20 routes' structure, as street lists
//   - fare-landmark matrix 084402: route 7's landmarks and their km
//   - pins placed by hand on an OpenStreetMap map, one per route 7 place
//   - route 7's traced line, data/lines/7.geojson (pnpm data:trace)
//
//   pnpm data:routes <folder holding the source files>
//
// Every route is listed and has a page with its LPTRP facts (decision 0015).
// Only route 7 has a matrix so far; route 9 rides part of route 7's loop, so
// it takes that part's km and line (decision 0016). Those two get stops, a
// circuit and a fare class. It rewrites those files whole; a general matrix
// ingest comes later. lib/dataset.ts checks the result on every build and
// test run.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const LPTRP_FILE = "lptrp-2024-035-routes.json";
const MATRIX_FILE = "matrix-084402-marasbaras.json";
const PINS_FILE = "route-7-pins.geojson";

const LPTRP_ROUTES = 20;
const LPTRP_NO = 7;
const PLATE = "084402";

// Entered by hand: the LPTRP file doesn't have these.
const FRANCHISE_CASES = ["VIII-2019-0147"]; // from the operator's fare guide (TAMADOTCO)

// Our stable ID for each landmark as the matrix prints it. The display name
// stays in the sticker's wording until proper names are added.
const PLACE_IDS: Record<string, string> = {
  NIA: "nia",
  "Mikyu Mart": "mikyu-mart",
  Robinsons: "robinsons-south",
  "AEP Signshop": "aep-signshop",
  "Kalipayan Road": "kalipayan-road",
  "Redemptorist Church": "redemptorist-church",
  "Sto Niño Church": "sto-nino-church",
  Savemore: "savemore",
  "Corner Sto Niño St": "corner-sto-nino-st",
};

// Other names a place goes by, so later matrices can be matched to it.
const NAMES_SEEN: Record<string, string[]> = {
  // "Robinsons South" is the LPTRP's name for it (routes 9 and 19).
  "robinsons-south": ["Robinsons South", "Robinsons Tacloban"],
};

type LptrpRoute = {
  lptrp_no: number;
  /** "r07-marasbaras": the slug, after the route number. */
  id: string;
  name: string;
  mode: string;
  authorized_units: number;
  official_length_km: number;
  sequence: { name: string }[];
  /** Notes made while transcribing the LPTRP, not the LTFRB's words. */
  flags?: string[];
};

type Direction = "inbound" | "outbound";
type MatrixRow = { km: number; landmark: string };
type Matrix = {
  plate: string;
  document: string;
  lptrp_no: number;
  directions: Record<Direction, { rows: MatrixRow[] }>;
};

type Pins = {
  features: {
    properties: { id?: unknown };
    geometry: { type: string; coordinates: unknown[] };
  }[];
};

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: pnpm data:routes <folder holding the source files>");
  process.exit(1);
}

const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(path.join(folder, file), "utf8"));

// Everything wrong is collected, then reported at once, before anything is written.
const problems: string[] = [];

// --- The routes, from the LPTRP ---

const lptrpRoutes = (readJson(LPTRP_FILE) as { routes: LptrpRoute[] }).routes;

// All of the circuit's routes, numbered 1 to 20 in order, each ID starting
// with its own number ("r07-").
if (lptrpRoutes.length !== LPTRP_ROUTES) {
  problems.push(
    `${LPTRP_FILE} has ${lptrpRoutes.length} routes, not ${LPTRP_ROUTES}`,
  );
}
lptrpRoutes.forEach((route, i) => {
  if (route.lptrp_no !== i + 1) {
    problems.push(`route ${i + 1} is numbered ${route.lptrp_no}`);
  }
  const prefix = `r${String(route.lptrp_no).padStart(2, "0")}-`;
  if (!route.id.startsWith(prefix)) {
    problems.push(
      `route ${route.lptrp_no}'s ID "${route.id}" isn't "${prefix}…"`,
    );
  }
});

const lptrp = lptrpRoutes.find((route) => route.lptrp_no === LPTRP_NO);
if (!lptrp) {
  console.error(`${LPTRP_FILE} has no route ${LPTRP_NO}`);
  process.exit(1);
}

// --- Stops and places, from the matrix ---

const matrix = readJson(MATRIX_FILE) as Matrix;
if (matrix.plate !== PLATE || matrix.lptrp_no !== LPTRP_NO) {
  problems.push(
    `${MATRIX_FILE} is plate ${matrix.plate} for route ${matrix.lptrp_no}`,
  );
}
if (!matrix.document.startsWith("LTFRB Traditional PUJ")) {
  problems.push(
    `${MATRIX_FILE} is not a traditional PUJ fare guide: "${matrix.document}"`,
  );
}

const { inbound, outbound } = matrix.directions;
for (const [direction, rows] of [
  ["inbound", inbound.rows],
  ["outbound", outbound.rows],
] as const) {
  rows.forEach((row, i) => {
    if (row.km !== i)
      problems.push(`${direction} row ${i}: expected km ${i}, got ${row.km}`);
  });
}
// The two directions make one loop: each ends where the other starts.
if (inbound.rows.at(-1)?.landmark !== outbound.rows[0]?.landmark) {
  problems.push("inbound doesn't end where outbound starts");
}
if (outbound.rows.at(-1)?.landmark !== inbound.rows[0]?.landmark) {
  problems.push("outbound doesn't end where inbound starts");
}

const inboundKm = inbound.rows.length - 1;
const circuitKm = inboundKm + outbound.rows.length - 1;

// Inbound starts at NIA, at the LPTRP terminal end, which is km 0 of the loop.
// Outbound starts where inbound ends.
const startKm: Record<Direction, number> = { inbound: 0, outbound: inboundKm };

const stops: {
  lptrp_no: number;
  place_id: string;
  chainage_km: number;
  printed_direction: Direction;
  printed_km: number;
  matrix_plate: string;
}[] = [];
const names = new Map<string, string>();

for (const direction of ["inbound", "outbound"] as const) {
  const rows = matrix.directions[direction].rows;
  // A direction's last row is the other direction's km 0 row: a terminal is
  // printed twice, and the stop keeps the row where it's km 0.
  for (const row of rows.slice(0, -1)) {
    const landmark = row.landmark.normalize("NFC");
    const placeId = PLACE_IDS[landmark];
    if (!placeId) {
      problems.push(`no place ID for the matrix landmark "${landmark}"`);
      continue;
    }
    names.set(placeId, landmark);
    stops.push({
      lptrp_no: LPTRP_NO,
      place_id: placeId,
      chainage_km: (startKm[direction] + row.km) % circuitKm,
      printed_direction: direction,
      printed_km: row.km,
      matrix_plate: PLATE,
    });
  }
}
stops.sort((a, b) => a.chainage_km - b.chainage_km);

// --- Pins ---

const pins = readJson(PINS_FILE) as Pins;
const coords = new Map<
  string,
  { lat: number; lng: number; source: "manual" }
>();

pins.features.forEach((feature, i) => {
  const id = feature.properties.id;
  const [lng, lat] = feature.geometry.coordinates;
  if (typeof id !== "string") {
    problems.push(`pin ${i} has no id`);
  } else if (!names.has(id)) {
    problems.push(`pin ${i}: "${id}" is not one of route ${LPTRP_NO}'s places`);
  } else if (coords.has(id)) {
    problems.push(`pin ${i}: "${id}" is pinned twice`);
  } else if (feature.geometry.type !== "Point") {
    problems.push(
      `pin ${i}: "${id}" is a ${feature.geometry.type}, not a Point`,
    );
  } else if (typeof lng !== "number" || typeof lat !== "number") {
    problems.push(`pin ${i}: "${id}" has no longitude and latitude`);
  } else {
    // GeoJSON writes [longitude, latitude].
    coords.set(id, { lat, lng, source: "manual" });
  }
});

// --- Route 9, from route 7's matrix and line (local decision 0016) ---
//
// Route 9 (Robinsons South) runs route 7's loop without the NIA stretch:
// Dina rode it and confirmed that, and that it's a traditional PUJ
// (2026-10-24). So its landmarks are route 7's from Robinsons round to
// Robinsons, each 2 km earlier on its own loop with the same matrix km
// between them, and its line is route 7's traced line between its two
// passes of Robinsons. A confirmed inference, so no flag.

const SHARED_NO = 9;
const SHARED_TERMINAL = "robinsons-south";

const terminalKms = stops
  .filter((stop) => stop.place_id === SHARED_TERMINAL)
  .map((stop) => stop.chainage_km);
if (terminalKms.length !== 2) {
  problems.push(
    `route ${SHARED_NO}: route ${LPTRP_NO} should pass ${SHARED_TERMINAL} twice, not ${terminalKms.length} times`,
  );
}
const [sharedFromKm = 0, sharedToKm = 0] = terminalKms;
const sharedCircuitKm = sharedToKm - sharedFromKm;
const sharedStops = stops
  .filter(
    (stop) => stop.chainage_km >= sharedFromKm && stop.chainage_km < sharedToKm,
  )
  .map((stop) => ({
    ...stop,
    lptrp_no: SHARED_NO,
    chainage_km: stop.chainage_km - sharedFromKm,
  }));

type Position = [number, number];
type LineStreet = {
  lptrp_name: string | null;
  osm_name: string;
  from_km: number;
  to_km: number;
};
type Line = {
  type: "Feature";
  properties: {
    lptrp_no: number;
    path_source: string;
    path_confidence: string;
    streets: LineStreet[];
  };
  geometry: { type: "LineString"; coordinates: Position[] };
};

const lineFile = (lptrpNo: number) =>
  path.join(process.cwd(), "data", "lines", `${lptrpNo}.geojson`);
const tracedLine = JSON.parse(readFileSync(lineFile(LPTRP_NO), "utf8")) as Line;

// The haversine formula, as lib/geo.ts distanceKm, so the km match the app's.
const EARTH_RADIUS_KM = 6371.0088;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const distanceKm = ([lngA, latA]: Position, [lngB, latB]: Position) => {
  const h =
    Math.sin(radians(latB - latA) / 2) ** 2 +
    Math.cos(radians(latA)) *
      Math.cos(radians(latB)) *
      Math.sin(radians(lngB - lngA) / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
};

const linePoints = tracedLine.geometry.coordinates;
const kmAtPoint = [0];
for (let i = 1; i < linePoints.length; i++) {
  kmAtPoint.push(
    kmAtPoint[i - 1]! + distanceKm(linePoints[i - 1]!, linePoints[i]!),
  );
}
const lineLengthKm = kmAtPoint.at(-1)!;

// The km along the line nearest a pin, looking only between two km, since
// the loop passes Robinsons twice; as lib/route-line.ts kmAlongLine.
const kmAlong = (
  pin: { lat: number; lng: number },
  fromKm: number,
  toKm: number,
) => {
  const kmPerLng = 111.32 * Math.cos(radians(pin.lat));
  const kmPerLat = 110.574;
  const flat = ([lng, lat]: Position) => ({
    x: (lng - pin.lng) * kmPerLng,
    y: (lat - pin.lat) * kmPerLat,
  });
  let best: { offKm: number; along: number } | undefined;
  for (let i = 1; i < linePoints.length; i++) {
    const startKm = kmAtPoint[i - 1]!;
    const segmentKm = kmAtPoint[i]! - startKm;
    if (segmentKm <= 0 || kmAtPoint[i]! < fromKm || startKm > toKm) continue;
    const tMin = Math.max(0, (fromKm - startKm) / segmentKm);
    const tMax = Math.min(1, (toKm - startKm) / segmentKm);
    const p = flat(linePoints[i - 1]!);
    const q = flat(linePoints[i]!);
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const t = Math.min(
      tMax,
      Math.max(tMin, -(p.x * dx + p.y * dy) / (dx * dx + dy * dy)),
    );
    const offKm = Math.hypot(p.x + t * dx, p.y + t * dy);
    if (!best || offKm < best.offKm)
      best = { offKm, along: startKm + t * segmentKm };
  }
  return best?.along;
};

const terminalPin = coords.get(SHARED_TERMINAL);
const cutFromKm = terminalPin && kmAlong(terminalPin, 0, lineLengthKm / 2);
const cutToKm =
  terminalPin && kmAlong(terminalPin, lineLengthKm / 2, lineLengthKm);
if (cutFromKm === undefined || cutToKm === undefined) {
  problems.push(
    `route ${SHARED_NO}: ${SHARED_TERMINAL} isn't found twice along route ${LPTRP_NO}'s line`,
  );
}

if (problems.length > 0) {
  console.error(
    `Nothing written. ${problems.length} problem(s):\n- ${problems.join("\n- ")}`,
  );
  process.exit(1);
}

// Route 7's line from its first pass of Robinsons to its second, with the
// street stretches moved to start at km 0.
const round = (value: number, places: number) =>
  Math.round(value * 10 ** places) / 10 ** places;
const pointAtKm = (atKm: number): Position => {
  let i = 1;
  while (i < linePoints.length - 1 && kmAtPoint[i]! < atKm) i++;
  const [lngA, latA] = linePoints[i - 1]!;
  const [lngB, latB] = linePoints[i]!;
  const segmentKm = kmAtPoint[i]! - kmAtPoint[i - 1]!;
  const t = segmentKm > 0 ? (atKm - kmAtPoint[i - 1]!) / segmentKm : 0;
  return [
    round(lngA + t * (lngB - lngA), 6),
    round(latA + t * (latB - latA), 6),
  ];
};
const fromKm = cutFromKm!;
const toKm = cutToKm!;
const sharedLine: Line = {
  type: "Feature",
  properties: {
    lptrp_no: SHARED_NO,
    path_source: tracedLine.properties.path_source,
    path_confidence: tracedLine.properties.path_confidence,
    streets: tracedLine.properties.streets
      .filter((street) => street.to_km > fromKm && street.from_km < toKm)
      .map((street) => ({
        ...street,
        from_km: round(Math.max(street.from_km, fromKm) - fromKm, 3),
        to_km: round(Math.min(street.to_km, toKm) - fromKm, 3),
      })),
  },
  geometry: {
    type: "LineString",
    coordinates: [
      pointAtKm(fromKm),
      ...linePoints.filter(
        (_, i) => kmAtPoint[i]! > fromKm && kmAtPoint[i]! < toKm,
      ),
      pointAtKm(toKm),
    ],
  },
};

// --- Write the three files ---

// Each landmark's record on the map, confirmed by eye: a link only. Our pin
// stays the reference, since the matrix km belongs to it (decisions 0002 and
// 0004). `pnpm data:places` lists the candidates. Some landmarks have no
// record to link to yet. A linked landmark shows under the map's name.
const OSM_IDS: Record<string, string> = {
  nia: "way/100451173",
  "robinsons-south": "relation/16820706",
  "redemptorist-church": "node/11168504634",
  "sto-nino-church": "way/65160929",
  savemore: "node/3836785861",
};

const places = [...names].map(([id, name]) => ({
  id,
  name,
  names_seen: NAMES_SEEN[id] ?? [],
  coords: coords.get(id),
  osm_id: OSM_IDS[id],
}));

// One record per LPTRP route, keys in the same order for every route. What
// only a matrix can tell (circuit, fare class, franchise cases) is set for
// route 7, and the circuit and fare class for route 9 from route 7's matrix;
// it's left out for the rest, which JSON drops when undefined.
const routeRecord = (entry: LptrpRoute) => {
  const fromMatrix = entry.lptrp_no === LPTRP_NO;
  const shared = entry.lptrp_no === SHARED_NO;
  const streets = entry.sequence.map((item) => item.name);
  const first = streets[0];
  const last = streets.at(-1);
  return {
    lptrp_no: entry.lptrp_no,
    name: entry.name,
    slug: entry.id.replace(/^r\d{2}-/, ""),
    // The matrix's title ("LTFRB Traditional PUJ", checked above) proves it
    // for route 7; Dina confirmed it for route 9 (2026-10-24).
    vehicle_class: fromMatrix || shared ? "traditional_puj" : undefined,
    lptrp_mode: entry.mode,
    authorized_units: entry.authorized_units,
    official_length_km: entry.official_length_km,
    street_sequence: streets,
    circuit_km: fromMatrix ? circuitKm : shared ? sharedCircuitKm : undefined,
    franchise_cases: fromMatrix ? FRANCHISE_CASES : [],
    // Notes and differences from the LPTRP, in words. Never fixed silently.
    flags: [
      ...(entry.flags ?? []).map((flag) => `LPTRP transcription: ${flag}`),
      // Each route is a loop; where the LPTRP doesn't close it (route 1),
      // it's kept as written. The quotes let the schema check both ends.
      ...(first === last
        ? []
        : [
            `The LPTRP's street sequence starts at "${first}" and ends at "${last}"; kept as written.`,
          ]),
      ...(fromMatrix && circuitKm !== entry.official_length_km
        ? [
            `The fare matrix (plate ${PLATE}) gives a ${circuitKm} km circuit; the LPTRP gives ${entry.official_length_km} km.`,
          ]
        : []),
    ],
  };
};

const routes = lptrpRoutes.map(routeRecord);

const write = (file: string, records: unknown[]) =>
  writeFileSync(
    path.join(process.cwd(), "data", file),
    `${JSON.stringify(records, null, 2)}\n`,
  );

write("routes.json", routes);
write("places.json", places);
write("route-stops.json", [...stops, ...sharedStops]);
writeFileSync(lineFile(SHARED_NO), `${JSON.stringify(sharedLine)}\n`);

const unpinned = places
  .filter((place) => !place.coords)
  .map((place) => place.id);
console.log(
  `Wrote ${routes.length} routes from the LPTRP. Route ${LPTRP_NO}: ${stops.length} stops, ${places.length} places, ${coords.size} pinned` +
    (unpinned.length > 0 ? ` (not pinned yet: ${unpinned.join(", ")})` : "") +
    `. Route ${SHARED_NO} from route ${LPTRP_NO}: ${sharedStops.length} stops, a ${sharedCircuitKm} km circuit, a ${round(toKm - fromKm, 2)} km line.`,
);
