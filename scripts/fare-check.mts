// Checks every fare of each route that has landmarks in data/ against its
// LTFRB fare guide (docs/route-data-sop.md, step 6):
//   - the km of each landmark
//   - the fares that the guide prints, at the rate that it prints
//   - both fares at the current rate, for every pair of landmarks
// Then it lists the five trips of each route, for a person to compare with
// the screen. It writes nothing, and exits with 1 when a route has a problem.
//
//   pnpm data:fares-check <folder holding the source files>
//
// Reads data/ through lib/data.ts, as the app does, and from the folder
// fare-matrices/guides.json and the matrix that route 7 comes from.
import { readFileSync } from "node:fs";
import { register } from "node:module";
import path from "node:path";

import type { FareGuide } from "./guide-fares.mts";

register("./lib-imports.mts", import.meta.url);

const { routeRepository } = await import("../lib/data");
const { manilaDate } = await import("../lib/dates");
const { formatKm } = await import("../lib/distance");
const { formatPeso } = await import("../lib/money");
const { checkTrips } = await import("./five-trips.mts");
const { checkGuide, checkPairs, sameLandmarks } =
  await import("./guide-fares.mts");

const folder = process.argv[2];
if (!folder) {
  console.error(
    "Usage: pnpm data:fares-check <folder holding the source files>",
  );
  process.exit(1);
}

const readJson = (file: string): unknown =>
  JSON.parse(readFileSync(path.join(folder, file), "utf8"));

const { guides } = readJson("fare-matrices/guides.json") as {
  guides: FareGuide[];
};

// Route 7's own guide is a photo of the one in a unit. Its file leaves out the
// lines that give the rate, because that unit's guide prints the aircon rate
// by mistake. So the rate comes from another traditional guide of the route.
const matrix = readJson("matrix-084402-marasbaras.json") as {
  plate: string;
  lptrp_no: number;
  directions: Record<"inbound" | "outbound", FareGuide["directions"][number]>;
};
const sameRate = guides.find(
  (guide) =>
    guide.lptrp_no === matrix.lptrp_no &&
    guide.vehicle_class === "traditional_puj",
);
if (!sameRate) {
  console.error(
    `guides.json has no traditional guide for route ${matrix.lptrp_no}`,
  );
  process.exit(1);
}
const allGuides: FareGuide[] = [
  {
    plate: matrix.plate,
    lptrp_no: matrix.lptrp_no,
    vehicle_class: sameRate.vehicle_class,
    computation: sameRate.computation,
    directions: [matrix.directions.outbound, matrix.directions.inbound],
  },
  ...guides,
];

/** The most problems of one check that are printed: one wrong km changes many pairs. */
const MOST_SHOWN = 5;

const places = routeRepository.places();
const periods = routeRepository.farePeriods();
const tripDate = manilaDate(new Date());

let checked = 0;
let passed = 0;
for (const route of routeRepository.listRoutes({ includeIncomplete: true })) {
  const stops = routeRepository.routeStops(route);
  if (stops.length === 0) continue;
  checked += 1;
  let problemCount = 0;
  const report = (check: string, problems: string[], ok: string) => {
    problemCount += problems.length;
    if (problems.length === 0) {
      console.log(`     ${check}: ${ok}`);
      return;
    }
    console.log(`     ${check}: ${problems.length} problem(s)`);
    for (const problem of problems.slice(0, MOST_SHOWN)) {
      console.log(`       ${problem}`);
    }
    if (problems.length > MOST_SHOWN) {
      console.log(`       and ${problems.length - MOST_SHOWN} more`);
    }
  };

  console.log(`${String(route.lptrp_no).padStart(2)} ${route.name}`);
  const plates = new Set(stops.map((stop) => stop.matrix_plate));
  const ofRoute = allGuides.filter(
    (guide) => guide.lptrp_no === route.lptrp_no,
  );
  const own = ofRoute.find((guide) => plates.has(guide.plate));
  if (!own || plates.size > 1) {
    report(
      "guide",
      [`Needs one guide in the folder with plate ${[...plates].join(" or ")}`],
      "",
    );
    continue;
  }

  // The guide the route is built from, then the other guides of the route,
  // such as the one for another vehicle type.
  for (const guide of [own, ...ofRoute.filter((other) => other !== own)]) {
    const check = `guide ${guide.plate}, ${guide.vehicle_class}`;
    if (!sameLandmarks(own, guide)) {
      console.log(`     ${check}: not compared, it lists other landmarks`);
      continue;
    }
    const { problems, printErrors, fares } = checkGuide({
      route,
      stops,
      guide,
    });
    report(
      check,
      problems,
      `the km of ${stops.length} landmarks agree, and ${fares.length * 2 - printErrors.length} of ${fares.length * 2} printed fares`,
    );
    for (const error of printErrors) {
      console.log(`       known print error: ${error}`);
    }
  }

  const app = { route, stops, places, periods, tripDate };
  const pairs = checkPairs({ ...app, guide: own });
  report(
    "current rate",
    pairs.problems,
    `both fares agree for ${pairs.rides.length} pairs of landmarks (${pairs.wrongWay} more go the wrong way and have no fare)`,
  );

  const trips = checkTrips(app);
  report(
    "five trips",
    trips.problems,
    `compare with the screen on ${tripDate}`,
  );
  const names = trips.rides.map((ride) => `${ride.from} to ${ride.to}`);
  const width = Math.max(...names.map((name) => name.length));
  trips.rides.forEach((ride, i) => {
    console.log(
      `       ${ride.kind.padEnd(21)}  ${names[i]!.padEnd(width)}  ${`${formatKm(ride.km)} km`.padStart(6)}  ${formatPeso(ride.regular)} and ${formatPeso(ride.discounted)}  ${ride.path}`,
    );
  });
  if (problemCount === 0) passed += 1;
}

console.log(`\n${passed} of ${checked} routes pass.`);
if (passed < checked) process.exitCode = 1;
