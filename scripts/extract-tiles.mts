// Cuts the street map of Tacloban City out of a Protomaps build of the whole
// world (OpenStreetMap data) into public/map/tacloban.pmtiles, and saves the
// label fonts the map needs into public/map/fonts/ (decision 0009).
//
//   pnpm data:tiles [--build 20261024]
//
// Needs the pmtiles command-line tool (`brew install pmtiles`). The build date
// is pinned so a rerun gives the same map. Protomaps keeps only recent builds
// (https://build-metadata.protomaps.dev/builds.json): once this one is gone,
// pass a newer --build and update BUILD.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { VectorTile } from "@mapbox/vector-tile";
import { layers, namedFlavor } from "@protomaps/basemaps";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";

const BUILD = "20261024";

// Tacloban City's boundary in OpenStreetMap (relation 5154028: 11.1838 to
// 11.3522 N, 124.9001 to 125.0786 E), plus about 1 km on every side: 0.009°
// of latitude, and 0.0092° of longitude at 11.27° N. It takes in every LPTRP
// route, from the Palo border to Tagpuro and the San Juanico Bridge.
//
// The south edge goes 0.2° further, to 10.975 N (Palo and Tanauan). A sheet
// covers the lower part of the screen, so to show a route in the map above
// it the view has to reach well south of the route; the map can't leave this
// box, so without the extra room it pushed the routes under the sheet
// (decision 0009, 2026-10-25).
const BBOX = { west: 124.891, south: 10.975, east: 125.088, north: 11.361 };

// The whole city fits a 390 × 360 phone map at about zoom 10.4, so the map
// never zooms out further and the file starts there. Below it, tiles cover
// whole countries and carry their names in every script.
const MIN_ZOOM = 10;

const OUT = "public/map";

// The fonts @protomaps/basemaps names for labels. Each font comes in files of
// 256 characters, and the map fetches a file when a label uses one of its
// characters. If that file is missing, the map drops the whole tile, so the
// files saved are every one the labels in this map use.
const FONTS_URL = "https://protomaps.github.io/basemaps-assets/fonts";
const FONTS = ["Noto Sans Regular", "Noto Sans Medium", "Noto Sans Italic"];

// The fields the style draws labels from (name, name:en, road numbers, …):
// every ["get", field] inside a layer's text-field.
const labelFields = new Set<string>();
const collectFields = (expression: unknown) => {
  if (!Array.isArray(expression)) return;
  if (expression[0] === "get" && typeof expression[1] === "string") {
    labelFields.add(expression[1]);
  }
  expression.forEach(collectFields);
};
for (const layer of layers("protomaps", namedFlavor("light"), { lang: "en" })) {
  if (layer.type === "symbol") collectFields(layer.layout?.["text-field"]);
}

const flag = process.argv.indexOf("--build");
const build = flag === -1 ? BUILD : process.argv[flag + 1];
if (!build || !/^\d{8}$/.test(build)) {
  throw new Error("--build takes a date like 20261024");
}

mkdirSync(OUT, { recursive: true });
const tiles = path.join(OUT, "tacloban.pmtiles");
const bbox = [BBOX.west, BBOX.south, BBOX.east, BBOX.north].join(",");
try {
  execFileSync(
    "pmtiles",
    [
      "extract",
      `https://build.protomaps.com/${build}.pmtiles`,
      tiles,
      `--bbox=${bbox}`,
      `--minzoom=${MIN_ZOOM}`,
    ],
    { stdio: "inherit" },
  );
} catch (error) {
  if ((error as NodeJS.ErrnoException).code === "ENOENT") {
    throw new Error("No pmtiles command: run `brew install pmtiles` first");
  }
  throw error;
}

// The tiles covering the box at every zoom, as the map would ask for them.
const bytes = readFileSync(tiles);
const archive = new PMTiles({
  getKey: () => tiles,
  getBytes: async (offset, length) => ({
    data: bytes.buffer.slice(
      bytes.byteOffset + offset,
      bytes.byteOffset + offset + length,
    ),
  }),
});
const header = await archive.getHeader();
const tileX = (lng: number, z: number) =>
  Math.floor(((lng + 180) / 360) * 2 ** z);
const tileY = (lat: number, z: number) => {
  const radians = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2) * 2 ** z,
  );
};

// Every 256-character range the labels in the tiles use.
const ranges = new Set<number>();
let tileCount = 0;
for (let z = header.minZoom; z <= header.maxZoom; z++) {
  for (let x = tileX(BBOX.west, z); x <= tileX(BBOX.east, z); x++) {
    for (let y = tileY(BBOX.north, z); y <= tileY(BBOX.south, z); y++) {
      const tile = await archive.getZxy(z, x, y);
      if (!tile) continue;
      tileCount++;
      const { layers } = new VectorTile(new PbfReader(tile.data));
      for (const layer of Object.values(layers)) {
        for (let i = 0; i < layer.length; i++) {
          const { properties } = layer.feature(i);
          for (const field of labelFields) {
            const value = properties[field];
            if (typeof value !== "string") continue;
            for (const char of value) {
              ranges.add(Math.floor(char.codePointAt(0)! / 256) * 256);
            }
          }
        }
      }
    }
  }
}
const rangeNames = [...ranges]
  .sort((a, b) => a - b)
  .map((start) => `${start}-${start + 255}`);

console.log(
  `\nWrote ${tiles}: ${(bytes.length / 1_000_000).toFixed(1)} MB from build ${build}, ${tileCount} tiles`,
);

rmSync(path.join(OUT, "fonts"), { recursive: true, force: true });
for (const font of FONTS) {
  const folder = path.join(OUT, "fonts", font);
  mkdirSync(folder, { recursive: true });
  for (const range of rangeNames) {
    const url = `${FONTS_URL}/${encodeURIComponent(font)}/${range}.pbf`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    writeFileSync(
      path.join(folder, `${range}.pbf`),
      Buffer.from(await response.arrayBuffer()),
    );
  }
}
// Noto Sans is under the SIL Open Font License, which travels with the fonts.
copyFileSync("app/fonts/OFL-NotoSans.txt", path.join(OUT, "fonts", "OFL.txt"));
console.log(
  `Wrote ${FONTS.length} fonts to ${OUT}/fonts, ranges ${rangeNames.join(", ")}`,
);
