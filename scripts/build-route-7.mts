// Builds route 7 (Tacloban City – Marasbaras) into data/routes.json,
// data/places.json and data/route-stops.json, from three sources:
//   - the LPTRP (LTFRB MC 2024-035): the route's structure
//   - fare-landmark matrix 084402: the landmarks and their km
//   - pins placed by hand on an OpenStreetMap map, one per place
//
//   pnpm data:route7 <folder holding the three source files>
//
// Route 7 only, so it rewrites those files whole; a general matrix ingest
// comes later. lib/dataset.ts checks the result on every build and test run.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const LPTRP_FILE = "lptrp-2024-035-routes.json";
const MATRIX_FILE = "matrix-084402-marasbaras.json";
const PINS_FILE = "route-7-pins.geojson";

const LPTRP_NO = 7;
const PLATE = "084402";

// Entered by hand: the LPTRP file doesn't have these.
const SLUG = "marasbaras";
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
  name: string;
  mode: string;
  authorized_units: number;
  official_length_km: number;
  sequence: { name: string }[];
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
  console.error(
    "Usage: pnpm data:route7 <folder holding the three source files>",
  );
  process.exit(1);
}

const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(path.join(folder, file), "utf8"));

// Everything wrong is collected, then reported at once, before anything is written.
const problems: string[] = [];

// --- The route, from the LPTRP ---

const lptrp = (readJson(LPTRP_FILE) as { routes: LptrpRoute[] }).routes.find(
  (route) => route.lptrp_no === LPTRP_NO,
);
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

if (problems.length > 0) {
  console.error(
    `Nothing written. ${problems.length} problem(s):\n- ${problems.join("\n- ")}`,
  );
  process.exit(1);
}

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

const route = {
  lptrp_no: lptrp.lptrp_no,
  name: lptrp.name,
  slug: SLUG,
  vehicle_class: "traditional_puj",
  lptrp_mode: lptrp.mode,
  authorized_units: lptrp.authorized_units,
  official_length_km: lptrp.official_length_km,
  street_sequence: lptrp.sequence.map((entry) => entry.name),
  circuit_km: circuitKm,
  franchise_cases: FRANCHISE_CASES,
  // Differences from the LPTRP, in words. Never fixed silently.
  flags:
    circuitKm === lptrp.official_length_km
      ? []
      : [
          `The fare matrix (plate ${PLATE}) gives a ${circuitKm} km circuit; the LPTRP gives ${lptrp.official_length_km} km.`,
        ],
};

const write = (file: string, records: unknown[]) =>
  writeFileSync(
    path.join(process.cwd(), "data", file),
    `${JSON.stringify(records, null, 2)}\n`,
  );

write("routes.json", [route]);
write("places.json", places);
write("route-stops.json", stops);

const unpinned = places
  .filter((place) => !place.coords)
  .map((place) => place.id);
console.log(
  `Wrote route ${LPTRP_NO}: ${stops.length} stops, ${places.length} places, ${coords.size} pinned` +
    (unpinned.length > 0 ? ` (not pinned yet: ${unpinned.join(", ")})` : "") +
    ".",
);
