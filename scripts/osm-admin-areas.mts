// Saves OpenStreetMap's boundaries of the cities, towns and barangays in the
// map's box, so scripts/osm-places.mts can say which barangay a place is in
// (decision 0014). The map file only has their names as labels, and the nearest
// label is often the wrong barangay.
//
//   pnpm data:areas <folder for osm-admin-areas.json>
//
// Run it once, and again only to pick up changes: Overpass is a shared public
// service, and the saved file is what keeps `pnpm data:places` repeatable.
import { writeFileSync } from "node:fs";
import path from "node:path";

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: pnpm data:areas <folder for osm-admin-areas.json>");
  process.exit(1);
}

// South, west, north, east: the box in lib/map-style.ts.
const BOX = "10.975,124.891,11.361,125.088";
// In the Philippines, 6 is a city or town and 10 a barangay.
const query = `[out:json][timeout:120];relation["boundary"="administrative"]["admin_level"~"^(6|10)$"](${BOX});out geom;`;

const response = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: {
    "content-type": "application/x-www-form-urlencoded",
    "user-agent": "pira-plete-data-script/1.0",
  },
  body: `data=${encodeURIComponent(query)}`,
  signal: AbortSignal.timeout(170_000),
});
const text = await response.text();
if (!response.ok) throw new Error(`Overpass answered ${response.status}`);
const { elements, osm3s } = JSON.parse(text) as {
  elements: unknown[];
  osm3s?: { timestamp_osm_base?: string };
};
if (elements.length === 0) throw new Error("Overpass found no boundaries");

writeFileSync(path.join(folder, "osm-admin-areas.json"), text);
console.log(
  `Saved ${elements.length} boundaries, OpenStreetMap as of ${osm3s?.timestamp_osm_base}`,
);
