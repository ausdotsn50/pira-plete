import { readFileSync } from "node:fs";

import { PMTiles } from "pmtiles";
import { describe, expect, it } from "vitest";

import { TILES_BOX, TILES_MIN_ZOOM } from "../lib/map-style";

// The map's limits are written in lib/map-style.ts so it has them before any
// tile loads; the tile file is cut by scripts/extract-tiles.mts. If the file
// is cut again with another box or zooms, this says the two disagree.
const bytes = readFileSync("public/map/tacloban.pmtiles");
const archive = new PMTiles({
  getKey: () => "tacloban.pmtiles",
  getBytes: async (offset, length) => ({
    data: bytes.buffer.slice(
      bytes.byteOffset + offset,
      bytes.byteOffset + offset + length,
    ),
  }),
});

describe("public/map/tacloban.pmtiles", () => {
  it("covers exactly the box the map is kept inside", async () => {
    const header = await archive.getHeader();
    expect([
      header.minLon,
      header.minLat,
      header.maxLon,
      header.maxLat,
    ]).toEqual(TILES_BOX);
  });

  it("starts at the zoom the map can't go below", async () => {
    const header = await archive.getHeader();
    expect(header.minZoom).toBe(TILES_MIN_ZOOM);
  });
});
