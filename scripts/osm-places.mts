// Pulls every named place out of our own street map
// (public/map/tacloban.pmtiles, OpenStreetMap data, decisions 0009 and 0014)
// into data/osm-places.json, so the search works like any map's. A place with
// no route within 400 m stays in, and says so: never a made-up fare.
//
//   pnpm data:places <folder holding osm-admin-areas.json>
//
// Each place gets an address like a transit app's: its street from the map's
// nearest named road, and its barangay and city from the boundary it falls
// inside (scripts/osm-admin-areas.mts saves those). A part it can't tell is left
// out, never guessed.
//
// Reads files already saved, so a rerun gives the same places until the map is
// rebuilt with `pnpm data:tiles`. Also prints the places that might be the same
// as a landmark: those are confirmed by eye and listed in SAME_PLACE below.
// lib/dataset.ts checks the result on every build and test run. Never edit the
// data file by hand; rerun this.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";

import kinds from "../lib/place-kinds.json" with { type: "json" };

const sourceFolder = process.argv[2];
if (!sourceFolder) {
  console.error(
    "Usage: pnpm data:places <folder holding osm-admin-areas.json>",
  );
  process.exit(1);
}

const root = process.cwd();
const dataDir = path.join(root, "data");
const tilesFile = path.join(root, "public/map/tacloban.pmtiles");
const outFile = path.join(dataDir, "osm-places.json");

/** Farther than this from every route, no route serves the place (UC05). */
const NEAR_ROUTE_KM = 0.4;
/** The same name this close is one place mapped twice. */
const SAME_NAME_KM = 0.05;
/** How close to a pin a place with a shared word is worth a look by eye. */
const SAME_PLACE_KM = 0.15;
/** Farther than this from every named road, a place's street is left out. */
const ON_STREET_KM = 0.1;
/** Roads a place can be on: not ferries, runways or footpaths. */
const STREET_KINDS = new Set(["major_road", "minor_road"]);
/** Named on the map as roads, but no one's address: parking, a ferry's route. */
const NOT_A_STREET = /parking|\s-\s/i;
/** How a town's name reads in an address, where it isn't the name itself. */
const TOWN_WORDS: Record<string, string> = { Tacloban: "Tacloban City" };

// Named things on the map that nobody rides to: areas rather than points,
// stops and road furniture, natural features and mapping notes.
const NOT_DESTINATIONS = new Set(kinds.not_destinations);

// A landmark's own record on the map is its osm_id, set in
// scripts/build-route-7.mts. When OpenStreetMap has the same place again under
// another record, the extra ones are listed here by the landmark's id, once
// confirmed by eye. All of them become search names of the landmark rather than
// rows of their own, and our pin stays the reference (decision 0004).
const SAME_PLACE: Record<string, readonly string[]> = {
  "redemptorist-church": ["way/902967633"],
  "sto-nino-church": ["node/12852057986"],
  savemore: ["way/285608106"],
};

// Protomaps keeps the kind of OpenStreetMap record in the high bits of a
// feature's id: 2^44 and up is a node, 2 × 2^44 a way, 3 × 2^44 a relation.
const OSM_KIND_STEP = 2 ** 44;
const OSM_KINDS = ["", "node", "way", "relation"];
function osmIdOf(featureId: number): string | undefined {
  const kind = OSM_KINDS[Math.floor(featureId / OSM_KIND_STEP)];
  return kind ? `${kind}/${featureId % OSM_KIND_STEP}` : undefined;
}

type LngLat = [lng: number, lat: number];
type LineFile = {
  properties: { lptrp_no: number };
  geometry: { coordinates: LngLat[] };
};
type PinnedPlace = {
  id: string;
  name: string;
  coords?: { lat: number; lng: number };
  osm_id?: string;
};
type Found = {
  osm_id: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
};

const readData = <T,>(file: string) =>
  JSON.parse(readFileSync(path.join(dataDir, file), "utf8")) as T;

const lines = readdirSync(path.join(dataDir, "lines"))
  .filter((name) => name.endsWith(".geojson"))
  .map((name) => readData<LineFile>(`lines/${name}`));
const places = readData<PinnedPlace[]>("places.json");
const stops = readData<{ place_id: string }[]>("route-stops.json");
const stopIds = new Set(stops.map((stop) => stop.place_id));
const pins = places.flatMap((place) =>
  place.coords && stopIds.has(place.id)
    ? [{ id: place.id, name: place.name, coords: place.coords }]
    : [],
);

// The boundaries, as Overpass gave them. Each is a set of edges, so a point is
// inside when a line from it crosses an odd number of them, holes included.
type Edge = { lat: number; lon: number }[];
type Area = { name: string; level: string; edges: Edge[]; box: number[] };
const areas = (
  JSON.parse(
    readFileSync(path.join(sourceFolder, "osm-admin-areas.json"), "utf8"),
  ) as {
    elements: {
      tags: { name: string; admin_level: string };
      members: { geometry?: { lat: number; lon: number }[] }[];
    }[];
  }
).elements.map((element): Area => {
  const edges = element.members.flatMap((member): Edge[] =>
    (member.geometry ?? [])
      .slice(1)
      .map((end, i) => [member.geometry![i]!, end]),
  );
  const lats = edges.flat().map((point) => point.lat);
  const lngs = edges.flat().map((point) => point.lon);
  return {
    name: element.tags.name,
    level: element.tags.admin_level,
    edges,
    box: [
      Math.min(...lats),
      Math.max(...lats),
      Math.min(...lngs),
      Math.max(...lngs),
    ],
  };
});
function areaAt(level: string, lat: number, lng: number) {
  return areas.find((area) => {
    if (area.level !== level) return false;
    const [south, north, west, east] = area.box as [
      number,
      number,
      number,
      number,
    ];
    if (lat < south || lat > north || lng < west || lng > east) return false;
    let inside = false;
    for (const [a, b] of area.edges as [Edge[number], Edge[number]][]) {
      if (
        a.lat > lat !== b.lat > lat &&
        lng < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon
      ) {
        inside = !inside;
      }
    }
    return inside;
  })?.name;
}

// The haversine distance, as distanceKm in lib/geo.ts.
const radians = (degrees: number) => (degrees * Math.PI) / 180;
function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const h =
    Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) *
      Math.cos(radians(b.lat)) *
      Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
}

// How far a point is from a line, on the same flat projection as
// lib/point-check.ts, so the two agree on which places are within 400 m.
function offLineKm(coordinates: readonly LngLat[], lat: number, lng: number) {
  const kmPerLng = 111.32 * Math.cos(radians(lat));
  const kmPerLat = 110.574;
  let nearest = Infinity;
  for (let i = 1; i < coordinates.length; i++) {
    const [aLng, aLat] = coordinates[i - 1]!;
    const [bLng, bLat] = coordinates[i]!;
    const px = (aLng - lng) * kmPerLng;
    const py = (aLat - lat) * kmPerLat;
    const dx = (bLng - lng) * kmPerLng - px;
    const dy = (bLat - lat) * kmPerLat - py;
    const squared = dx * dx + dy * dy;
    if (squared === 0) continue;
    const t = Math.min(1, Math.max(0, -(px * dx + py * dy) / squared));
    nearest = Math.min(nearest, Math.hypot(px + t * dx, py + t * dy));
  }
  return nearest;
}

// Our copy rules have no middle dots, and names can arrive with them.
const cleanName = (name: string) =>
  name
    .replace(/\s*[·•]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

// Words of a name, for comparing: lowercase, no accents ("Niño" is "nino").
const SKIP_WORDS = new Set(["the", "and", "of", "st", "sto", "corner"]);
const wordsOf = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !SKIP_WORDS.has(word));

// Every place in the map's most detailed tiles. A place on the edge of two
// tiles comes back from both, with the same id.
const bytes = readFileSync(tilesFile);
const archive = new PMTiles({
  getKey: () => tilesFile,
  getBytes: async (offset, length) => ({
    data: bytes.buffer.slice(
      bytes.byteOffset + offset,
      bytes.byteOffset + offset + length,
    ),
  }),
});
const header = await archive.getHeader();
const metadata = (await archive.getMetadata()) as Record<string, unknown>;
const osmTime = metadata["planetiler:osm:osmosisreplicationtime"];
if (typeof osmTime !== "string") {
  throw new Error("The map file doesn't say which OpenStreetMap date it holds");
}

const zoom = header.maxZoom;
const tileX = (lng: number) => Math.floor(((lng + 180) / 360) * 2 ** zoom);
const tileY = (lat: number) =>
  Math.floor(
    ((1 - Math.asinh(Math.tan(radians(lat))) / Math.PI) / 2) * 2 ** zoom,
  );

const found = new Map<string, Found>();
const streets: { name: string; line: LngLat[] }[] = [];
for (let x = tileX(header.minLon); x <= tileX(header.maxLon); x++) {
  for (let y = tileY(header.maxLat); y <= tileY(header.minLat); y++) {
    const tile = await archive.getZxy(zoom, x, y);
    if (!tile) continue;
    const { pois, roads } = new VectorTile(new PbfReader(tile.data)).layers;
    for (let i = 0; i < (roads?.length ?? 0); i++) {
      const feature = roads!.feature(i);
      const { name, kind } = feature.properties;
      if (typeof name !== "string" || !STREET_KINDS.has(String(kind))) continue;
      if (NOT_A_STREET.test(name)) continue;
      const { geometry } = feature.toGeoJSON(x, y, zoom);
      if (geometry.type === "LineString") {
        streets.push({ name, line: geometry.coordinates as LngLat[] });
      } else if (geometry.type === "MultiLineString") {
        for (const line of geometry.coordinates as LngLat[][]) {
          streets.push({ name, line });
        }
      }
    }
    for (let i = 0; i < (pois?.length ?? 0); i++) {
      const feature = pois!.feature(i);
      const { name, kind } = feature.properties;
      if (typeof name !== "string" || typeof kind !== "string") continue;
      if (NOT_DESTINATIONS.has(kind) || feature.id === undefined) continue;
      // A mapping slip, such as a place named ".": nothing to search for.
      if (!/[\p{L}\p{N}]/u.test(name)) continue;
      const osm_id = osmIdOf(feature.id);
      if (!osm_id) continue;
      const { geometry } = feature.toGeoJSON(x, y, zoom);
      if (geometry.type !== "Point") continue;
      const [lng, lat] = geometry.coordinates as LngLat;
      found.set(osm_id, {
        osm_id,
        name: cleanName(name),
        kind,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      });
    }
  }
}

const byName = (a: Found, b: Found) =>
  a.name.localeCompare(b.name, "en") || a.osm_id.localeCompare(b.osm_id);
const all = [...found.values()].sort(byName);

// Where a point is, as far as the data can tell: only the parts it knows.
function addressAt({ lat, lng }: { lat: number; lng: number }) {
  let street: string | undefined;
  let nearest: number = ON_STREET_KM;
  for (const { name, line } of streets) {
    const off = offLineKm(line, lat, lng);
    if (off <= nearest) {
      nearest = off;
      street = name;
    }
  }
  const town = areaAt("6", lat, lng);
  return {
    ...(street && { street }),
    ...withBarangay(areaAt("10", lat, lng)),
    ...(town && { city: TOWN_WORDS[town] ?? town }),
  };
}
const withBarangay = (barangay: string | undefined) =>
  barangay ? { barangay } : {};

// Which routes pass within 400 m.
const routesNear = (place: Found) =>
  lines
    .filter(
      (line) =>
        offLineKm(line.geometry.coordinates, place.lat, place.lng) <=
        NEAR_ROUTE_KM,
    )
    .map((line) => line.properties.lptrp_no)
    .sort((a, b) => a - b);

// Same-place review: confirmed ones become search names of their landmark.
const confirmed = new Map<string, string>([
  ...places.flatMap((place) =>
    place.osm_id ? [[place.osm_id, place.id] as const] : [],
  ),
  ...Object.entries(SAME_PLACE).flatMap(([placeId, ids]) =>
    ids.map((id) => [id, placeId] as const),
  ),
]);
const namesByLandmark = new Map<string, Set<string>>();
for (const [id, placeId] of confirmed) {
  const place = found.get(id);
  if (!place) throw new Error(`${placeId}: no ${id} in the map`);
  if (!pins.some((pin) => pin.id === placeId)) {
    throw new Error(`${id}: no pinned landmark "${placeId}"`);
  }
  namesByLandmark.set(
    placeId,
    (namesByLandmark.get(placeId) ?? new Set()).add(place.name),
  );
}
const landmarkNames = [...namesByLandmark]
  .map(([place_id, names]) => {
    // The name of its own record (its osm_id), which it shows under.
    const own = places.find((place) => place.id === place_id)?.osm_id;
    const name = own ? found.get(own)?.name : undefined;
    return { place_id, ...(name && { name }), osm_names: [...names].sort() };
  })
  .sort((a, b) => a.place_id.localeCompare(b.place_id));

// One row per real place: the same name right next to itself is mapped twice.
const kept: Found[] = [];
let mappedTwice = 0;
for (const place of all) {
  if (confirmed.has(place.osm_id)) continue;
  const twin = kept.some(
    (other) =>
      other.name.toLowerCase() === place.name.toLowerCase() &&
      distanceKm(other, place) <= SAME_NAME_KM,
  );
  if (twin) mappedTwice++;
  else kept.push(place);
}

const rows = kept.map((place) => ({
  ...place,
  lptrp_nos: routesNear(place),
  ...addressAt(place),
}));
const landmarkAddresses = pins.map((pin) => ({
  place_id: pin.id,
  ...addressAt(pin.coords),
}));

writeFileSync(
  outFile,
  `${JSON.stringify(
    {
      attribution: "© OpenStreetMap contributors",
      licence: "ODbL-1.0",
      osm_date: osmTime.slice(0, 10),
      landmark_names: landmarkNames,
      landmark_addresses: landmarkAddresses,
      places: rows,
    },
    null,
    2,
  )}\n`,
);

console.log(
  `${all.length} named places in the map, ${rows.filter((row) => row.lptrp_nos.length > 0).length} of those kept within ${NEAR_ROUTE_KM * 1000} m of a route.`,
);
console.log(
  `Wrote ${rows.length} to data/osm-places.json (${mappedTwice} mapped twice, ${confirmed.size} are landmarks).`,
);
const count = (part: "street" | "barangay" | "city") =>
  rows.filter((row) => part in row).length;
console.log(
  `With a street ${count("street")}, a barangay ${count("barangay")}, a city or town ${count("city")}.`,
);

// For Dina to confirm by eye. Sharing a word proves nothing: Robinsons Bank
// is beside Robinsons, not the same place.
console.log("\nMight be the same as a landmark:");
for (const pin of pins) {
  const words = new Set(wordsOf(pin.name));
  const candidates = all
    .map((place) => ({ place, km: distanceKm(place, pin.coords) }))
    .filter(
      ({ place, km }) =>
        km <= SAME_PLACE_KM &&
        !confirmed.has(place.osm_id) &&
        wordsOf(place.name).some((word) => words.has(word)),
    )
    .sort((a, b) => a.km - b.km);
  if (candidates.length === 0) continue;
  console.log(`  ${pin.name} (${pin.id})`);
  for (const { place, km } of candidates) {
    console.log(
      `    ${place.name}, ${place.kind}, ${Math.round(km * 1000)} m  https://www.openstreetmap.org/${place.osm_id}`,
    );
  }
}
