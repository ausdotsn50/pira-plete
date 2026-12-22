// Drafts a pin for each fare-guide landmark of a route that has no pin yet,
// for checking by eye (ADR 0018).
//
//   pnpm data:draft-pins <lptrp_no> <sources> <drafts>
//   pnpm data:draft-pins 10 exclude/docs/data-sources exclude/drafts
//
// <sources> holds the transcribed fare guides (fare-matrices/guides.json)
// and the accepted pins files; <drafts> holds the working files: the road of
// the route along its LPTRP streets, and the review files. The road comes from
// scripts/draw-road.mts, and a person checks it first. Without it, this stops.
//
// 1. The landmarks and km come from the route's fare guide (guides.json).
// 2. Anchors are the landmarks that already have a pin (route 7's pins, the
//    route's own hand pins) and the terminal, each at its nearest point of the
//    road, in chainage order.
// 3. Each landmark without a pin is put at its km between the anchors before
//    and after it, along the road.
// 4. If an OpenStreetMap place with the same name is within 500 m, the pin
//    moves to the point of the road nearest to that place (ADR 0024). So does
//    the pin of an OpenStreetMap hint.
// 5. A landmark that is "not found" in a landmark list gets no draft. Each
//    drafted landmark without an entry is added to <sources>/route-<n>-
//    landmarks.json as a draft. Entries that are there never change.
//
// Writes <sources>/route-<n>-pins.draft.geojson (read by
// scripts/build-routes.mts as draft pins), and <drafts>/route-<n>-review
// .geojson with a geojson.io link to it. Nothing in data/ is touched.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { guidePlaceId } from "./guide-places.mts";
import {
  landmarkListFile,
  landmarkResults,
  listProblems,
  readLandmarkLists,
  withDrafts,
} from "./landmark-list.mts";
import { pointOnRoad } from "./road-point.mts";
import { PLACES } from "./route-streets.mts";

type Position = [number, number];
type Row = { km: number; landmark: string };
type Guide = {
  file: string;
  page: number;
  plate: string;
  lptrp_no: number | null;
  directions: { printed_name: string; rows: Row[] }[];
};

const [lptrpArg, sourcesArg, draftsArg] = process.argv.slice(2);
if (!lptrpArg || !sourcesArg || !draftsArg) {
  throw new Error("Usage: pnpm data:draft-pins <lptrp_no> <sources> <drafts>");
}
// Named once checked, so the functions below see them as strings.
const SOURCES: string = sourcesArg;
const DRAFTS: string = draftsArg;
const lptrpNo = Number(lptrpArg);

// Which guide each route takes (ADR 0017), and which of its two printed
// directions runs from the terminal to downtown (inbound).
export const ROUTE_GUIDES: Record<
  number,
  {
    file: string;
    page: number;
    inbound: 0 | 1;
    terminal: Position;
    hints?: Record<string, { position: Position; note: string }>;
  }
> = {
  8: {
    file: "traditional",
    page: 3,
    inbound: 1,
    terminal: PLACES["New Bus Terminal"]!,
  },
  10: {
    file: "traditional",
    page: 22,
    inbound: 1,
    terminal: PLACES["DZR Airport"]!,
    // OpenStreetMap places that are probably the guide's landmark. Anchors
    // for the landmarks around them, and drafts like the rest.
    hints: {
      "Shell Gas Station (Burayan)": {
        position: [125.01329, 11.21075],
        note: "OpenStreetMap Shell on Purok 4 Burayan Road",
      },
    },
  },
  11: {
    file: "traditional",
    page: 15,
    inbound: 1,
    terminal: PLACES["Tagpuro Villa Sofia"]!,
  },
};

const config = ROUTE_GUIDES[lptrpNo];
if (!config)
  throw new Error(`Route ${lptrpNo} has no guide set up in ROUTE_GUIDES`);

const roadFile = join(DRAFTS, `route-${lptrpNo}-lptrp.geojson`);
if (!existsSync(roadFile))
  throw new Error(
    `Route ${lptrpNo} has no road yet: ${roadFile} does not exist. Draw it first with pnpm data:draw-road ${lptrpNo} ${DRAFTS}, and check it by eye`,
  );

const guides = JSON.parse(
  readFileSync(`${SOURCES}/fare-matrices/guides.json`, "utf8"),
).guides as Guide[];
const guide = guides.find(
  (g) => g.file === config.file && g.page === config.page,
);
if (!guide) throw new Error(`No guide ${config.file} p. ${config.page}`);
const inbound = guide.directions[config.inbound]!;
const outbound = guide.directions[1 - config.inbound]!;
const inboundKm = inbound.rows.at(-1)!.km;
const circuitKm = Number((inboundKm + outbound.rows.at(-1)!.km).toFixed(3));

// Each landmark at its chainage: inbound rows from km 0 at the terminal,
// outbound rows from the end of inbound (ADR 0017). A direction's last row
// is the other's first, so it's left out.
const stops = [
  ...inbound.rows
    .slice(0, -1)
    .map((row) => ({ ...row, chainage: row.km, direction: "inbound" })),
  ...outbound.rows.slice(0, -1).map((row) => ({
    ...row,
    chainage: Number((inboundKm + row.km).toFixed(3)),
    direction: "outbound",
  })),
].map((stop) => ({
  ...stop,
  id: guidePlaceId(stop.landmark.normalize("NFC")),
}));

// What happened to each landmark (ADR 0018).
const { lists, problems } = readLandmarkLists(SOURCES);
const { results, problems: disagreements } = landmarkResults(lists);
problems.push(
  ...disagreements,
  ...listProblems(
    {
      lptrp_no: lptrpNo,
      terminal: stops[0]!.id,
      downtownEnd: guidePlaceId(outbound.rows[0]!.landmark.normalize("NFC")),
      landmarks: stops.map((stop) => stop.id),
    },
    lists,
    results,
  ),
);
if (problems.length > 0) {
  throw new Error(`Nothing written:\n- ${problems.join("\n- ")}`);
}
const isNotFound = (id: string) => results.get(id)?.state === "not found";

// Pins that exist: route 7's places, and every accepted pins file.
const known = new Map<string, { position: Position; how: string }>();
for (const place of JSON.parse(readFileSync("data/places.json", "utf8")) as {
  id: string;
  coords?: { lat: number; lng: number; source: string };
}[]) {
  if (place.coords && place.coords.source === "manual")
    known.set(place.id, {
      position: [place.coords.lng, place.coords.lat],
      how: "existing pin",
    });
}
for (let n = 1; n <= 20; n++) {
  const file = `${SOURCES}/route-${n}-pins.geojson`;
  if (!existsSync(file)) continue;
  for (const f of JSON.parse(readFileSync(file, "utf8")).features) {
    known.set(f.properties.id, {
      position: f.geometry.coordinates,
      how: `hand pin (route ${n} file)`,
    });
  }
}
if (!known.has(stops[0]!.id))
  known.set(stops[0]!.id, {
    position: config.terminal,
    how: "terminal, from OpenStreetMap",
  });
for (const stop of stops) {
  const hint = config.hints?.[stop.landmark];
  if (hint && !known.has(stop.id) && !isNotFound(stop.id)) {
    known.set(stop.id, { position: hint.position, how: hint.note });
  }
}

// ---------- the road ----------
const rad = Math.PI / 180;
const kx = Math.cos(11.24 * rad) * 111.32;
const ky = 110.574;
const kmBetween = (a: Position, b: Position) =>
  Math.hypot((a[0] - b[0]) * kx, (a[1] - b[1]) * ky);

type Path = { line: Position[]; vertexKm: number[] };
const pathOf = (line: Position[]): Path => {
  const vertexKm = [0];
  for (let i = 1; i < line.length; i++)
    vertexKm.push(vertexKm[i - 1]! + kmBetween(line[i - 1]!, line[i]!));
  return { line, vertexKm };
};
const pointAt = ({ line, vertexKm }: Path, atKm: number): Position => {
  let i = 1;
  while (i < line.length - 1 && vertexKm[i]! < atKm) i++;
  const span = vertexKm[i]! - vertexKm[i - 1]!;
  const t =
    span > 0 ? Math.min(1, Math.max(0, (atKm - vertexKm[i - 1]!) / span)) : 0;
  const a = line[i - 1]!;
  const b = line[i]!;
  return [
    Number((a[0] + t * (b[0] - a[0])).toFixed(6)),
    Number((a[1] + t * (b[1] - a[1])).toFixed(6)),
  ];
};
// The km along the path nearest a point, at or after `fromKm`, so a place
// passed twice is found on the right pass.
const kmOnPath = ({ line, vertexKm }: Path, at: Position, fromKm: number) => {
  let best = { off: Infinity, km: fromKm };
  for (let i = 1; i < line.length; i++) {
    if (vertexKm[i]! < fromKm) continue;
    const a = line[i - 1]!;
    const b = line[i]!;
    const ax = (a[0] - at[0]) * kx,
      ay = (a[1] - at[1]) * ky;
    const dx = (b[0] - a[0]) * kx,
      dy = (b[1] - a[1]) * ky;
    const len2 = dx * dx + dy * dy;
    const t =
      len2 > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2)) : 0;
    const off = Math.hypot(ax + t * dx, ay + t * dy);
    const along = Math.max(
      fromKm,
      vertexKm[i - 1]! + t * (vertexKm[i]! - vertexKm[i - 1]!),
    );
    // Prefer the first pass within 120 m over a closer later one.
    if (off < best.off && (best.off > 0.12 || off < 0.03))
      best = { off, km: along };
    if (best.off <= 0.12 && vertexKm[i - 1]! > best.km + 1) break;
  }
  return best.km;
};

// ---------- OpenStreetMap names ----------
const osm = JSON.parse(readFileSync("data/osm-places.json", "utf8")).places as {
  name: string;
  lat: number;
  lng: number;
  osm_id: string;
}[];
const words = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const nameMatch = (landmark: string, at: Position) => {
  const wanted = words(landmark);
  if (wanted.length < 5) return undefined;
  return osm
    .filter((p) => {
      const have = words(p.name);
      return (
        have === wanted ||
        have.includes(wanted) ||
        (wanted.includes(have) && have.length >= 8)
      );
    })
    .map((p) => ({ p, km: kmBetween([p.lng, p.lat], at) }))
    .filter((c) => c.km <= 0.5)
    .sort((a, b) => a.km - b.km)[0];
};

// Places a landmark between the anchors around it, by chainage.
const interpolate = (
  path: Path,
  anchorAt: { chainage: number; pathKm: number }[],
  chainage: number,
) => {
  const after = anchorAt.findIndex((a) => a.chainage > chainage);
  const a = anchorAt[after - 1]!;
  const b = anchorAt[after]!;
  const pathKm =
    a.pathKm +
    ((chainage - a.chainage) / (b.chainage - a.chainage)) *
      (b.pathKm - a.pathKm);
  return { at: pointAt(path, pathKm), pathKm, a, b };
};
const anchorsOn = (path: Path, pinned: Map<string, { position: Position }>) => {
  const anchorAt: { chainage: number; pathKm: number }[] = [];
  let fromKm = 0;
  for (const stop of stops) {
    const pin = pinned.get(stop.id);
    if (!pin) continue;
    const at = stop.chainage === 0 ? 0 : kmOnPath(path, pin.position, fromKm);
    anchorAt.push({ chainage: stop.chainage, pathKm: at });
    fromKm = at;
  }
  anchorAt.push({ chainage: circuitKm, pathKm: path.vertexKm.at(-1)! });
  return anchorAt;
};

const path = pathOf(
  JSON.parse(readFileSync(roadFile, "utf8")).features.find(
    (f: { geometry: { type: string } }) => f.geometry.type === "LineString",
  ).geometry.coordinates,
);
const anchorAt = anchorsOn(path, known);
const line = path.line;
const roadKm = path.vertexKm.at(-1)!;
const anchors = stops.filter((s) => known.has(s.id));

/** How far along the road from its km an OpenStreetMap place can put a pin. */
const NEAR_KM = 0.5;
const onRoadNote = (offKm: number) =>
  `, the pin on the road ${Math.round(offKm * 1000)} m from it`;

// ---------- draft each unpinned landmark ----------
type Draft = {
  id: string;
  name: string;
  chainage: number;
  position: Position;
  how: string;
  accepted: boolean;
};
const drafts: Draft[] = [];
const seen = new Set<string>();
for (const stop of stops) {
  if (seen.has(stop.id)) continue;
  seen.add(stop.id);
  if (isNotFound(stop.id)) continue;
  const pin = known.get(stop.id);
  const accepted =
    !!pin &&
    (pin.how.startsWith("existing pin") || pin.how.startsWith("hand pin"));
  // The terminal and a hint are OpenStreetMap places: on the road too.
  if (pin && !accepted) {
    const anchor = anchorAt.find((a) => a.chainage === stop.chainage)!;
    const onRoad = pointOnRoad(line, pin.position, {
      km: anchor.pathKm,
      withinKm: NEAR_KM,
    });
    drafts.push({
      id: stop.id,
      name: stop.landmark,
      chainage: stop.chainage,
      position: onRoad.position,
      how: `${pin.how}${onRoadNote(onRoad.offKm)}`,
      accepted: false,
    });
    continue;
  }
  if (pin) {
    drafts.push({
      id: stop.id,
      name: stop.landmark,
      chainage: stop.chainage,
      position: pin.position,
      how: pin.how,
      accepted: true,
    });
    continue;
  }
  const {
    at: onPath,
    pathKm,
    a,
    b,
  } = interpolate(path, anchorAt, stop.chainage);
  const match = nameMatch(stop.landmark, onPath);
  const onRoad =
    match &&
    pointOnRoad(line, [match.p.lng, match.p.lat], {
      km: pathKm,
      withinKm: NEAR_KM,
    });
  drafts.push({
    id: stop.id,
    name: stop.landmark,
    chainage: stop.chainage,
    position: onRoad ? onRoad.position : onPath,
    how:
      match && onRoad
        ? `OpenStreetMap "${match.p.name}" (${match.p.osm_id}), ${Math.round(match.km * 1000)} m from its km on the path${onRoadNote(onRoad.offKm)}`
        : `km ${stop.chainage} on the path between ${a.chainage} and ${b.chainage}`,
    accepted: false,
  });
}

const draftFile = `${SOURCES}/route-${lptrpNo}-pins.draft.geojson`;
writeFileSync(
  draftFile,
  `${JSON.stringify(
    {
      type: "FeatureCollection",
      features: drafts
        .filter((d) => !d.accepted)
        .map((d) => ({
          type: "Feature",
          properties: { id: d.id, name: d.name, how: d.how },
          geometry: { type: "Point", coordinates: d.position },
        })),
    },
    null,
    2,
  )}\n`,
);

const list = lists.find((candidate) => candidate.lptrp_no === lptrpNo) ?? {
  lptrp_no: lptrpNo,
  landmarks: [],
};
const updatedList = withDrafts(
  list,
  drafts.filter((d) => !d.accepted),
);
const added = updatedList.landmarks.length - list.landmarks.length;
if (added > 0) {
  writeFileSync(
    join(SOURCES, landmarkListFile(lptrpNo)),
    `${JSON.stringify(updatedList, null, 2)}\n`,
  );
}

const review = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {
        name: `Route ${lptrpNo} road along the LPTRP streets`,
        km: Number(roadKm.toFixed(2)),
        stroke: "#555555",
      },
      geometry: { type: "LineString", coordinates: line },
    },
    ...drafts.map((d) => ({
      type: "Feature",
      properties: {
        name: `${d.name} (km ${d.chainage})`,
        id: d.id,
        how: d.how,
        "marker-color": d.accepted
          ? "#1a7f5a"
          : d.how.startsWith("OpenStreetMap")
            ? "#e0a100"
            : "#d1495b",
      },
      geometry: { type: "Point", coordinates: d.position },
    })),
  ],
};
const reviewFile = join(DRAFTS, `route-${lptrpNo}-review.geojson`);
writeFileSync(reviewFile, JSON.stringify(review));
writeFileSync(
  join(DRAFTS, `route-${lptrpNo}-review-url.txt`),
  `https://geojson.io/#data=data:application/json,${encodeURIComponent(JSON.stringify(review))}\n`,
);

for (const [i, a] of anchorAt.entries())
  if (i > 0)
    console.error(
      `  anchor km ${anchorAt[i - 1]!.chainage} to ${a.chainage}: guide ${(a.chainage - anchorAt[i - 1]!.chainage).toFixed(1)} km, path ${(a.pathKm - anchorAt[i - 1]!.pathKm).toFixed(2)} km`,
    );
console.log(
  `Route ${lptrpNo}: guide ${config.file} p. ${config.page} (plate ${guide.plate}), circuit ${circuitKm} km; its road has ${anchors.length} anchors and is ${roadKm.toFixed(2)} km`,
);
for (const d of drafts)
  console.log(
    `  ${String(d.chainage).padStart(5)}  ${d.accepted ? "pinned " : "DRAFT  "} ${d.name.padEnd(42)} ${d.how}`,
  );
for (const stop of stops)
  if (isNotFound(stop.id))
    console.log(
      `  ${String(stop.chainage).padStart(5)}  no pin  ${stop.landmark.padEnd(42)} not found`,
    );
if (added > 0)
  console.log(
    `\nAdded ${added} drafts to ${join(SOURCES, landmarkListFile(lptrpNo))}`,
  );
console.log(`\nWrote ${draftFile} and ${reviewFile}`);
