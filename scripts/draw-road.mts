// Draws the road of a route along the streets of the route plan, in order,
// before the route has any landmarks (docs/route-data-sop.md, step 2).
//
//   pnpm data:draw-road <lptrp_no> <drafts>
//   pnpm data:draw-road 10 exclude/drafts
//
// The streets come from data/routes.json, and their shape and direction from
// our own street map (public/map/tacloban.pmtiles), so a rerun gives the same
// line and nothing is asked over the network. The route needs its street names
// and its terminal in route-streets.mts.
//
// Writes <drafts>/route-<n>-lptrp.geojson, the line that scripts/draft-pins.mts
// puts the landmarks on, and <drafts>/route-<n>-lptrp-url.txt, a geojson.io
// link to check it by eye. It prints the length with the limits (ADR 0021 and
// ADR 0022), and the streets in order. Nothing in data/ is touched.
import { mkdirSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import path from "node:path";

register("./lib-imports.mts", import.meta.url);

const { lengthDifference, MAX_GUIDE_PLAN_DIFFERENCE_KM } =
  await import("../lib/completeness");
const { routeRepository } = await import("../lib/data");
const { lengthOffOfficial, MAX_LENGTH_DIFFERENCE_KM, MAX_UNLISTED_KM } =
  await import("../lib/route-line");
const { readRoads } = await import("./map-roads.mts");
const { compareStreets, drawRoad } = await import("./route-road.mts");
const { PLACES, STREETS } = await import("./route-streets.mts");

const [lptrpArg, drafts] = process.argv.slice(2);
const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
if (!lptrpArg || !drafts) {
  stop("Usage: pnpm data:draw-road <lptrp_no> <drafts>");
}
const lptrpNo = Number(lptrpArg);
const route =
  routeRepository
    .listRoutes({ includeIncomplete: true })
    .find((candidate) => candidate.lptrp_no === lptrpNo) ??
  stop(`No route ${lptrpArg} in data/routes.json`);
const streetNames =
  STREETS[lptrpNo] ??
  stop(
    `Route ${lptrpNo} has no street names: add them to STREETS in scripts/route-streets.mts`,
  );

const { coordinates, streets, turnsBack } = drawRoad(route.street_sequence, {
  roads: await readRoads(
    path.join(process.cwd(), "public/map/tacloban.pmtiles"),
  ),
  streetNames,
  places: PLACES,
});
const lengthKm = streets.at(-1)!.to_km;

// A street once for all its stretches in a row, such as San Jose Road and
// Airport Road, which are one street in the route plan.
const isStart = (i: number) =>
  streets[i]!.lptrp_name !== null &&
  streets[i]!.lptrp_name !==
    streets.slice(0, i).findLast((street) => street.lptrp_name !== null)
      ?.lptrp_name;

// ---------- the files ----------

type Position = (typeof coordinates)[number];
const rounded = ([lng, lat]: Position) => [
  Number(lng.toFixed(6)),
  Number(lat.toFixed(6)),
];
const point = (name: string, position: Position) => ({
  type: "Feature",
  properties: { name },
  geometry: { type: "Point", coordinates: rounded(position) },
});
const collection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {
        name: `Route ${lptrpNo} draft (LPTRP streets)`,
        km: Number(lengthKm.toFixed(2)),
      },
      geometry: {
        type: "LineString",
        coordinates: coordinates.map(rounded),
      },
    },
    // The terminal, and where each street starts, to follow the order by eye.
    point(`1. ${route.street_sequence[0]}`, coordinates[0]!),
    ...streets
      .filter((_, i) => isStart(i))
      .map(({ lptrp_name, start }, i) =>
        point(`${i + 2}. ${lptrp_name}`, start),
      ),
  ],
};
mkdirSync(drafts!, { recursive: true });
const lineFile = path.join(drafts!, `route-${lptrpNo}-lptrp.geojson`);
const urlFile = path.join(drafts!, `route-${lptrpNo}-lptrp-url.txt`);
const json = JSON.stringify(collection);
writeFileSync(lineFile, json);
writeFileSync(
  urlFile,
  `https://geojson.io/#data=data:application/json,${encodeURIComponent(json)}\n`,
);

// ---------- the report ----------

const row = (name: string, km: number) =>
  console.log(`  ${name.padEnd(18)}${km.toFixed(2).padStart(6)} km`);
console.log(`Route ${lptrpNo}, ${route.name}\n`);
console.log("Length:");
row("line", lengthKm);
row("route plan", route.official_length_km);
if (route.circuit_km === undefined) {
  console.log("  fare guide        no total in data/routes.json");
} else {
  row("fare guide", route.circuit_km);
}
const verdict = (overKm: number | undefined, limitKm: number) =>
  overKm === undefined
    ? `within the ${limitKm} km limit`
    : `${overKm} km over the ${limitKm} km limit`;
const line = lengthOffOfficial(lengthKm, route);
console.log(
  `  The line is ${line.offKm} km from the ${line.source}, the closer one: ${verdict(line.overKm, MAX_LENGTH_DIFFERENCE_KM)} (ADR 0021).`,
);
const documents = lengthDifference(route);
if (documents) {
  console.log(
    `  The fare guide and the route plan are ${documents.km} km apart: ${verdict(documents.overKm, MAX_GUIDE_PLAN_DIFFERENCE_KM)} (ADR 0022).`,
  );
}

console.log("\nStreets in order (route plan name, map name, km):");
for (const { lptrp_name, osm_name, from_km, to_km } of streets) {
  console.log(
    `  ${(lptrp_name ?? "(not listed)").padEnd(32)} ${(osm_name || "(unnamed)").padEnd(32)} ${from_km.toFixed(2).padStart(6)} to ${to_km.toFixed(2).padStart(6)}  (${Math.round((to_km - from_km) * 1000)} m)`,
  );
}
const { missed, added } = compareStreets(
  route.street_sequence.filter((name) => name in streetNames),
  streets,
);
console.log(
  missed.length === 0
    ? "The line has every street of the route plan, in order."
    : `The line misses: ${missed.join(", ")}.`,
);
console.log(
  added.length === 0
    ? `The line adds no street: each road that isn't listed is a link of ${MAX_UNLISTED_KM * 1000} m or less.`
    : `The line adds: ${added
        .map(
          ({ lptrp_name, osm_name, from_km, to_km }) =>
            `${lptrp_name ?? (osm_name || "an unnamed road")} at km ${from_km.toFixed(2)} (${Math.round((to_km - from_km) * 1000)} m)`,
        )
        .join(", ")}.`,
);
for (const { km, position } of turnsBack) {
  const [lng, lat] = rounded(position);
  console.log(
    `The line turns back on the same road at km ${km.toFixed(2)} (${lat}, ${lng}).`,
  );
}

console.log(`\nWrote ${lineFile}`);
console.log(`Check the line by eye: open "$(cat ${urlFile})"`);
