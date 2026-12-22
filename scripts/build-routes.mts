// Builds every LPTRP route into data/routes.json, the stops and places of the
// routes with a fare guide into data/places.json and data/route-stops.json,
// and route 9's line into data/lines/9.geojson, from:
//   - the LPTRP (LTFRB MC 2024-035): all 20 routes' structure, as street lists
//   - the LTFRB fare guides (fare-matrices/guides.json, ADR 0017): each
//     route's landmarks and their km
//   - the pins of each route's landmarks
//   - route 7's traced line, data/lines/7.geojson (pnpm data:trace)
//
//   pnpm data:routes <folder holding the source files>
//
// Every route is listed and has a page with its LPTRP facts.
// Routes in GUIDE_ROUTES take their landmarks and km from their LTFRB fare
// guide. Their pins come from route-<n>-pins.geojson (placed or accepted by
// eye) and, for the rest, route-<n>-pins.draft.geojson (placed by a script,
// ADR 0018), which keep the route out of production until accepted. The
// landmark lists, route-<n>-landmarks.json, must give each accepted pin a
// source, and a landmark that is "not found" there gets no pin and doesn't
// hold its route back. No source goes into data/. Route 9's line is route 7's
// between its two passes of Robinsons. It rewrites these files whole.
// lib/dataset.ts checks the result on every build and test run.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { guidePlaceId } from "./guide-places.mts";
import {
  landmarkResults,
  listProblems,
  pinProblems,
  readLandmarkLists,
} from "./landmark-list.mts";

const LPTRP_FILE = "lptrp-2024-035-routes.json";

const LPTRP_ROUTES = 20;
const LPTRP_NO = 7;

// Other names a place goes by, so later guides can be matched to it.
const NAMES_SEEN: Record<string, string[]> = {
  // "Robinsons South" is the LPTRP's name for it (routes 9 and 19).
  "robinsons-south": ["Robinsons South", "Robinsons Tacloban"],
};

// ADR 0017: the LTFRB fare guide each route takes (its file and page in
// guides.json), and which of its two printed directions runs from the
// terminal to downtown. Only traditional PUJ guides, which prove the class.
// Route 7 has two traditional guides with the same landmarks and km
// (HVU429 and HVU766); it takes the first, and the fare check compares the
// other.
const GUIDES_FILE = "fare-matrices/guides.json";
const GUIDE_ROUTES: Record<
  number,
  { file: string; page: number; inbound: 0 | 1 }
> = {
  7: { file: "traditional", page: 1, inbound: 1 },
  8: { file: "traditional", page: 3, inbound: 1 },
  9: { file: "traditional", page: 26, inbound: 1 },
  10: { file: "traditional", page: 22, inbound: 1 },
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

// --- Routes from the LTFRB fare guides (ADR 0017) ---

type GuideRow = { km: number; landmark: string };
type Guide = {
  file: string;
  page: number;
  vehicle_class: string;
  plate: string;
  case_no: string;
  lptrp_no: number | null;
  directions: { printed_name: string; rows: GuideRow[] }[];
};
type GuideStop = {
  lptrp_no: number;
  place_id: string;
  chainage_km: number;
  printed_direction: Direction;
  printed_km: number;
  matrix_plate: string;
};
type PinSource = "manual" | "draft";

const guides = (readJson(GUIDES_FILE) as { guides: Guide[] }).guides;
const guideRoutes = new Map<
  number,
  { guide: Guide; circuitKm: number; stops: GuideStop[] }
>();
// Route 7's places under its guide's spelling. They keep only that name, as
// they did when route 7 came from the photo of the same sticker.
const names = new Map<string, string>();
// The other routes' places: each one's name and other spellings, in the order
// first seen.
const guideNames = new Map<string, Set<string>>();

for (const [no, config] of Object.entries(GUIDE_ROUTES)) {
  const lptrpNo = Number(no);
  const guide = guides.find(
    (candidate) =>
      candidate.file === config.file && candidate.page === config.page,
  );
  if (!guide) {
    problems.push(
      `route ${lptrpNo}: no guide ${config.file} p. ${config.page}`,
    );
    continue;
  }
  if (guide.lptrp_no !== lptrpNo) {
    problems.push(
      `route ${lptrpNo}: guide ${config.file} p. ${config.page} is matched to route ${guide.lptrp_no}`,
    );
  }
  if (guide.vehicle_class !== "traditional_puj") {
    problems.push(
      `route ${lptrpNo}: guide ${config.file} p. ${config.page} is a ${guide.vehicle_class} guide`,
    );
  }
  const directionRows = {
    inbound: guide.directions[config.inbound]?.rows ?? [],
    outbound: guide.directions[1 - config.inbound]?.rows ?? [],
  };
  const { inbound: inRows, outbound: outRows } = directionRows;
  // The two directions make one loop: each ends where the other starts.
  if (inRows.at(-1)?.landmark !== outRows[0]?.landmark) {
    problems.push(
      `route ${lptrpNo}: inbound doesn't end where outbound starts`,
    );
  }
  if (outRows.at(-1)?.landmark !== inRows[0]?.landmark) {
    problems.push(
      `route ${lptrpNo}: outbound doesn't end where inbound starts`,
    );
  }
  // Inbound starts at the LPTRP terminal end, which is km 0 of the loop.
  // Outbound starts where inbound ends.
  const inKm = inRows.at(-1)?.km ?? 0;
  const guideCircuitKm = Number((inKm + (outRows.at(-1)?.km ?? 0)).toFixed(3));
  const guideStops: GuideStop[] = [];
  for (const direction of ["inbound", "outbound"] as const) {
    const start = direction === "inbound" ? 0 : inKm;
    // A direction's last row is the other direction's km 0 row: a terminal is
    // printed twice, and the stop keeps the row where it's km 0.
    for (const row of directionRows[direction].slice(0, -1)) {
      const landmark = row.landmark.normalize("NFC");
      const placeId = guidePlaceId(landmark);
      if (lptrpNo === LPTRP_NO) {
        names.set(placeId, landmark);
      } else if (!names.has(placeId)) {
        const seen = guideNames.get(placeId) ?? new Set<string>();
        seen.add(landmark);
        guideNames.set(placeId, seen);
      }
      guideStops.push({
        lptrp_no: lptrpNo,
        place_id: placeId,
        chainage_km: Number(((start + row.km) % guideCircuitKm).toFixed(3)),
        printed_direction: direction,
        printed_km: row.km,
        matrix_plate: guide.plate,
      });
    }
  }
  guideStops.sort((a, b) => a.chainage_km - b.chainage_km);
  guideRoutes.set(lptrpNo, {
    guide,
    circuitKm: guideCircuitKm,
    stops: guideStops,
  });
}

const stops = guideRoutes.get(LPTRP_NO)?.stops ?? [];

// --- Route 9, from route 7's loop ---
//
// Route 9 (Robinsons South) runs route 7's loop without the NIA stretch, and
// is a traditional PUJ: both confirmed by riding it. So its landmarks are
// route 7's from Robinsons round to Robinsons, each 2 km earlier on its own
// loop with the same km between them, and its line is route 7's traced line
// between its two passes of Robinsons. A confirmed inference, so no flag.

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
const sharedStops = stops
  .filter(
    (stop) => stop.chainage_km >= sharedFromKm && stop.chainage_km < sharedToKm,
  )
  .map((stop) => ({
    ...stop,
    lptrp_no: SHARED_NO,
    chainage_km: stop.chainage_km - sharedFromKm,
  }));

// Route 9's own guide must give the same km as route 7's guide; a km that
// differs would be a flag, so check it here.
const route9 = guideRoutes.get(SHARED_NO);
if (route9) {
  const byKm = (list: GuideStop[]) =>
    list.map((stop) => `${stop.chainage_km} ${stop.place_id}`).join(", ");
  if (byKm(route9.stops) !== byKm(sharedStops)) {
    problems.push(
      `route ${SHARED_NO}: its guide gives ${byKm(route9.stops)}; route ${LPTRP_NO}'s guide gives ${byKm(sharedStops)}. Record the difference as a flag before building.`,
    );
  }
}

// --- The landmark lists: what happened to each landmark (ADR 0018) ---

const { lists: landmarkLists, problems: listFileProblems } =
  readLandmarkLists(folder);
const { results: landmarkResult, problems: disagreements } =
  landmarkResults(landmarkLists);
problems.push(...listFileProblems, ...disagreements);
for (const [lptrpNo, { stops: routeStops }] of guideRoutes) {
  // Each direction starts at one end of the route.
  const endOf = (direction: Direction) =>
    routeStops.find(
      (stop) => stop.printed_direction === direction && stop.printed_km === 0,
    )?.place_id ?? "";
  problems.push(
    ...listProblems(
      {
        lptrp_no: lptrpNo,
        terminal: endOf("inbound"),
        downtownEnd: endOf("outbound"),
        landmarks: routeStops.map((stop) => stop.place_id),
      },
      landmarkLists,
      landmarkResult,
    ),
  );
}
const isNotFound = (id: string) =>
  landmarkResult.get(id)?.state === "not found";

// --- Pins: accepted ones first, then drafts ---

const coords = new Map<
  string,
  { lat: number; lng: number; source: PinSource }
>();
for (const lptrpNo of [...guideRoutes.keys(), 11]) {
  const placesOfRoute = new Set(
    guideRoutes.get(lptrpNo)?.stops.map((stop) => stop.place_id),
  );
  for (const [file, source] of [
    [`route-${lptrpNo}-pins.geojson`, "manual"],
    [`route-${lptrpNo}-pins.draft.geojson`, "draft"],
  ] as const) {
    if (!existsSync(path.join(folder, file))) continue;
    const features = (readJson(file) as Pins).features;
    const seen = new Set<string>();
    features.forEach((feature, i) => {
      const id = feature.properties.id;
      const [lng, lat] = feature.geometry.coordinates;
      if (typeof id !== "string") {
        problems.push(`${file} pin ${i} has no id`);
      } else if (
        feature.geometry.type !== "Point" ||
        typeof lng !== "number" ||
        typeof lat !== "number"
      ) {
        problems.push(
          `${file} pin ${i}: "${id}" has no longitude and latitude`,
        );
      } else if (source === "manual" && seen.has(id)) {
        problems.push(`${file} pin ${i}: "${id}" is pinned twice`);
      } else if (
        source === "manual" &&
        placesOfRoute.size > 0 &&
        !placesOfRoute.has(id)
      ) {
        problems.push(
          `${file} pin ${i}: "${id}" is not one of route ${lptrpNo}'s places`,
        );
      } else if (source === "draft" && isNotFound(id)) {
        // A draft from before the landmark was looked for.
      } else if (!coords.has(id)) {
        // A pin placed or accepted by eye is never replaced by a draft.
        coords.set(id, { lat, lng, source });
      }
      if (typeof id === "string") seen.add(id);
    });
  }
}

problems.push(
  ...pinProblems(
    new Map(
      [...names.keys(), ...guideNames.keys()].map((id) => [
        id,
        coords.get(id)?.source,
      ]),
    ),
    landmarkResult,
  ),
);

// --- Route 9's line, cut from route 7's ---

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
// stays the reference, since the guide km belongs to it. `pnpm data:places`
// lists the candidates. Some landmarks have no
// record to link to yet. A linked landmark shows under the map's name.
const OSM_IDS: Record<string, string> = {
  nia: "way/100451173",
  "robinsons-south": "relation/16820706",
  "redemptorist-church": "node/11168504634",
  "sto-nino-church": "way/65160929",
  savemore: "node/3836785861",
};

const places = [
  ...[...names].map(([id, name]) => ({
    id,
    name,
    names_seen: NAMES_SEEN[id] ?? [],
    coords: coords.get(id),
    osm_id: OSM_IDS[id],
  })),
  // The guide routes' own places, under the guide's first spelling.
  ...[...guideNames].map(([id, spellings]) => {
    const [name = id, ...others] = spellings;
    return {
      id,
      name,
      names_seen: [...others, ...(NAMES_SEEN[id] ?? [])],
      coords: coords.get(id),
      osm_id: OSM_IDS[id],
    };
  }),
];

// One record per LPTRP route, keys in the same order for every route. What
// only a fare guide can tell (circuit, fare class, franchise cases) is left
// out for a route without one, which JSON drops when undefined.
const routeRecord = (entry: LptrpRoute) => {
  const fromGuide = guideRoutes.get(entry.lptrp_no);
  if (fromGuide) return guideRouteRecord(entry, fromGuide);
  const streets = entry.sequence.map((item) => item.name);
  const first = streets[0];
  const last = streets.at(-1);
  return {
    lptrp_no: entry.lptrp_no,
    name: entry.name,
    slug: entry.id.replace(/^r\d{2}-/, ""),
    vehicle_class: undefined,
    lptrp_mode: entry.mode,
    authorized_units: entry.authorized_units,
    official_length_km: entry.official_length_km,
    street_sequence: streets,
    circuit_km: undefined,
    franchise_cases: [],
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
    ],
  };
};

// A route from a fare guide (ADR 0017): a traditional PUJ guide proves the
// class, and the guide's out and back km make the circuit.
function guideRouteRecord(
  entry: LptrpRoute,
  { guide, circuitKm: guideCircuitKm }: { guide: Guide; circuitKm: number },
) {
  const streets = entry.sequence.map((item) => item.name);
  const first = streets[0];
  const last = streets.at(-1);
  const official = entry.official_length_km;
  return {
    lptrp_no: entry.lptrp_no,
    name: entry.name,
    slug: entry.id.replace(/^r\d{2}-/, ""),
    vehicle_class: "traditional_puj",
    lptrp_mode: entry.mode,
    authorized_units: entry.authorized_units,
    official_length_km: official,
    street_sequence: streets,
    circuit_km: guideCircuitKm,
    franchise_cases: [guide.case_no],
    flags: [
      ...(entry.flags ?? []).map((flag) => `LPTRP transcription: ${flag}`),
      ...(first === last
        ? []
        : [
            `The LPTRP's street sequence starts at "${first}" and ends at "${last}"; kept as written.`,
          ]),
      ...(guideCircuitKm !== official
        ? [
            `The LTFRB fare guide (plate ${guide.plate}) gives a ${guideCircuitKm} km circuit; the LPTRP gives ${official} km.`,
          ]
        : []),
    ],
  };
}

const routes = lptrpRoutes.map(routeRecord);

const write = (file: string, records: unknown[]) =>
  writeFileSync(
    path.join(process.cwd(), "data", file),
    `${JSON.stringify(records, null, 2)}\n`,
  );

write("routes.json", routes);
write("places.json", places);
write(
  "route-stops.json",
  [...guideRoutes.keys()]
    .sort((a, b) => a - b)
    .flatMap((lptrpNo) => guideRoutes.get(lptrpNo)!.stops),
);
writeFileSync(lineFile(SHARED_NO), `${JSON.stringify(sharedLine)}\n`);

// The landmarks without a pin: looked for and not found, or not done yet.
const withoutPin = (ids: string[]) =>
  [
    ["not found", ids.filter(isNotFound)] as const,
    ["not pinned yet", ids.filter((id) => !isNotFound(id))] as const,
  ]
    .filter(([, some]) => some.length > 0)
    .map(([word, some]) => `, ${word}: ${some.join(", ")}`)
    .join("");

console.log(
  `Wrote ${routes.length} routes from the LPTRP. Route ${SHARED_NO}'s line from route ${LPTRP_NO}'s: ${round(toKm - fromKm, 2)} km.`,
);
for (const [
  lptrpNo,
  { guide, circuitKm: guideCircuitKm, stops: guideStops },
] of guideRoutes) {
  const ids = new Set(guideStops.map((stop) => stop.place_id));
  const drafted = [...ids].filter(
    (id) => places.find((place) => place.id === id)?.coords?.source === "draft",
  );
  const unpinned = [...ids].filter(
    (id) => !places.find((place) => place.id === id)?.coords,
  );
  console.log(
    `Route ${lptrpNo} from guide ${guide.file} p. ${guide.page} (plate ${guide.plate}): ${guideStops.length} stops, a ${guideCircuitKm} km circuit, ${drafted.length} draft pins${withoutPin(unpinned)}`,
  );
}
