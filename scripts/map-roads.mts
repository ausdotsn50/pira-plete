// Reads the roads of our own street map (public/map/tacloban.pmtiles,
// OpenStreetMap data) for scripts/draw-road.mts.
import { readFileSync } from "node:fs";

import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";

import type { Position, Road } from "./route-road.mts";

/** Roads that a jeepney can use: not footpaths, ferries or runways. */
const ROAD_KINDS = new Set(["major_road", "minor_road"]);
const CLOSED = new Set(["private", "no"]);

/** Every road in the map's most detailed tiles, in pieces cut at the tiles. */
export async function readRoads(file: string): Promise<Road[]> {
  const bytes = readFileSync(file);
  const archive = new PMTiles({
    getKey: () => file,
    getBytes: async (offset, length) => ({
      data: bytes.buffer.slice(
        bytes.byteOffset + offset,
        bytes.byteOffset + offset + length,
      ),
    }),
  });
  const { maxZoom, minLon, maxLon, minLat, maxLat } = await archive.getHeader();
  const tileX = (lng: number) => Math.floor(((lng + 180) / 360) * 2 ** maxZoom);
  const tileY = (lat: number) =>
    Math.floor(
      ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) *
        2 ** maxZoom,
    );

  const found: Road[] = [];
  for (let x = tileX(minLon); x <= tileX(maxLon); x++) {
    for (let y = tileY(maxLat); y <= tileY(minLat); y++) {
      const tile = await archive.getZxy(maxZoom, x, y);
      if (!tile) continue;
      const { roads } = new VectorTile(new PbfReader(tile.data)).layers;
      for (let i = 0; i < (roads?.length ?? 0); i++) {
        const feature = roads!.feature(i);
        const { name, kind, oneway, access } = feature.properties;
        if (!ROAD_KINDS.has(String(kind)) || CLOSED.has(String(access)))
          continue;
        const { geometry } = feature.toGeoJSON(x, y, maxZoom);
        const lines =
          geometry.type === "LineString"
            ? [geometry.coordinates]
            : geometry.type === "MultiLineString"
              ? geometry.coordinates
              : [];
        for (const line of lines)
          found.push({
            name: typeof name === "string" ? name : "",
            oneway: oneway === "yes",
            line: line as Position[],
          });
      }
    }
  }
  return found;
}
