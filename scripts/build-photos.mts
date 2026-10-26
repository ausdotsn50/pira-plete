// Builds the route photos (decision 0010) from the originals.
//
//   pnpm data:photos
//
// Reads exclude/photos/routes/<route id>-<front|side>[-n].jpg (local only,
// see the README there), and for each route in data/routes.json writes a
// clean copy to public/photos/routes/: turned upright, at most 1200px on its
// long side, with every bit of camera data (GPS location, date, phone model)
// left out. Records them in data/route-photos.json, which lib/dataset.ts
// checks on every build and test run. Photos of routes not in the data yet
// are listed and left for later.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import sharp from "sharp";

/** The long side of the copy the app loads, in px: crisp on a phone at card size. */
const LONG_SIDE = 1200;

const root = process.cwd();
const sourceDir = path.join(root, "exclude/photos/routes");
const outDir = path.join(root, "public/photos/routes");
const routesFile = path.join(root, "data/routes.json");
const photosFile = path.join(root, "data/route-photos.json");

// r07-marasbaras-side.jpg, r10-san-jose-dzr-airport-front-2.jpg
const NAME =
  /^r(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*?)-(front|side)(?:-(\d+))?\.jpe?g$/;

const routes = (await import(routesFile, { with: { type: "json" } }))
  .default as { lptrp_no: number }[];
const known = new Set(routes.map((route) => route.lptrp_no));

// Start clean, so a renamed or removed original doesn't leave a copy behind.
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const photos = [];
const later: string[] = [];
for (const file of readdirSync(sourceDir).sort()) {
  if (file === "README.md" || file.startsWith(".")) continue;
  const match = NAME.exec(file);
  if (!match) {
    console.error(
      `${file}: name it <route id>-<front|side>.jpg, for example r07-marasbaras-side.jpg`,
    );
    process.exitCode = 1;
    continue;
  }
  const [, no, slug, view, n] = match;
  const lptrpNo = Number(no);
  if (!known.has(lptrpNo)) {
    later.push(file);
    continue;
  }

  const source = sharp(path.join(sourceDir, file));
  const name = `r${no}-${slug}-${view}${n ? `-${n}` : ""}.jpg`;
  // rotate() turns the pixels upright by the camera's orientation; sharp then
  // writes no camera data at all, since keepMetadata() isn't asked for.
  const { width, height } = await source
    .rotate()
    .resize(LONG_SIDE, LONG_SIDE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(path.join(outDir, name));

  photos.push({
    lptrp_no: lptrpNo,
    view,
    n: n ? Number(n) : 1,
    src: `/photos/routes/${name}`,
    width,
    height,
  });
  console.log(`${file} → public/photos/routes/${name} (${width}×${height})`);
}

writeFileSync(photosFile, `${JSON.stringify(photos, null, 2)}\n`);
console.log(
  `Wrote ${photos.length} ${photos.length === 1 ? "photo" : "photos"} to data/route-photos.json.`,
);
if (later.length > 0) {
  console.log(
    `Left for when their routes are in data/routes.json: ${later.join(", ")}`,
  );
}
