// Builds the map's place icons from Ionicons: a sprite sheet for MapLibre, the
// same way the app's other icons come from Ionicons. Each one is a white icon
// in a circle of the --muted token, with a thin white ring so it stands off
// the map without a shadow.
//
//   pnpm icons:map
//
// Writes public/map/places.png and .json, and @2x versions for sharper screens.
// lib/place-kinds.json says which icon each kind of place gets.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

import kinds from "../lib/place-kinds.json" with { type: "json" };

const CIRCLE = 22;
const ICON = 14;
const RING = 1.5;
const COLUMNS = 6;

const root = process.cwd();
const out = path.join(root, "public/map");
const ionicons = path.join(root, "node_modules/ionicons/dist/svg");

// globals.css stays the only place one of our colours is written.
const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
const token = (name: string) => {
  const value = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})`).exec(css)?.[1];
  if (!value) throw new Error(`app/globals.css has no --${name} colour`);
  return value;
};
const fill = token("muted");
const onFill = token("on-fill");

const names = [kinds.default_icon, ...Object.keys(kinds.icons)].sort();

mkdirSync(out, { recursive: true });
for (const ratio of [1, 2]) {
  const size = CIRCLE * ratio;
  const icon = ICON * ratio;
  const radius = size / 2;
  const badge = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${radius}" cy="${radius}" r="${radius - (RING * ratio) / 2}" fill="${fill}" stroke="${onFill}" stroke-width="${RING * ratio}"/></svg>`,
  );
  const rows = Math.ceil(names.length / COLUMNS);
  const layers: { input: Buffer; left: number; top: number }[] = [];
  const index: Record<string, object> = {};
  for (const [i, name] of names.entries()) {
    const x = (i % COLUMNS) * size;
    const y = Math.floor(i / COLUMNS) * size;
    const svg = readFileSync(path.join(ionicons, `${name}.svg`), "utf8");
    const glyph = await sharp(
      Buffer.from(svg.replace("<svg ", `<svg fill="${onFill}" `)),
    )
      .resize(icon, icon)
      .png()
      .toBuffer();
    layers.push(
      { input: badge, left: x, top: y },
      {
        input: glyph,
        left: x + (size - icon) / 2,
        top: y + (size - icon) / 2,
      },
    );
    index[`place-${name}`] = {
      x,
      y,
      width: size,
      height: size,
      pixelRatio: ratio,
    };
  }
  const suffix = ratio === 1 ? "" : `@${ratio}x`;
  await sharp({
    create: {
      width: COLUMNS * size,
      height: rows * size,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(layers)
    .png()
    .toFile(path.join(out, `places${suffix}.png`));
  writeFileSync(
    path.join(out, `places${suffix}.json`),
    `${JSON.stringify(index, null, 2)}\n`,
  );
}
console.log(`Wrote ${names.length} place icons to public/map/places`);
