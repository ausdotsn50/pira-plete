// The admin database, from the command line.
//
//   pnpm db:migrate              create or update the tables (db/migrations)
//   pnpm db:seed                 load data/ into the database: every LPTRP
//                                route (decision 0015), published when it's
//                                complete and a draft otherwise, with its
//                                stops, its line and the fare guides
//   pnpm db:admin <email>        add an admin, or reset their password, from
//                                the ADMIN_PASSWORD environment variable (UC12:
//                                accounts are made by the project team only)
//   pnpm db:export               write what's published back into data/, the
//                                files the commuter app is built from: every
//                                route, published routes' stops and lines,
//                                every place and fare guide; then pnpm check
//                                and a deploy take it to commuters
//
// Each reads DATABASE_URL. Run with tsx, which resolves lib/'s imports
// (a .ts file, not .mts, so it loads lib/ the same way).
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { hashPassword } from "../lib/admin/password";
import { normalEmail } from "../lib/admin/session";
import {
  connect,
  createAdmin,
  insertGuide,
  insertRoute,
  migrate,
  publishedData,
  saveLine,
  saveStops,
  upsertPlace,
} from "../lib/admin/store";
import { dataset, routeRepository } from "../lib/data";
import { DATA_FILES, parseDataset } from "../lib/dataset";
import { lineProblems } from "../lib/route-line";

/** The files in db/migrations, in name order. */
function migrations() {
  const dir = path.join(process.cwd(), "db/migrations");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((name) => ({
      name,
      text: readFileSync(path.join(dir, name), "utf8"),
    }));
}

const [command, ...rest] = process.argv.slice(2);

async function main() {
  const sql = connect();
  try {
    switch (command) {
      case "migrate": {
        const ran = await migrate(sql, migrations());
        console.log(
          ran.length ? `Ran ${ran.join(", ")}` : "Already up to date",
        );
        break;
      }
      case "seed": {
        await migrate(sql, migrations());
        // As data/places.json holds them, by their matrix names: the app
        // shows the map's names, but the stops form types the matrix's.
        const places = dataset.places;
        for (const place of places) await upsertPlace(sql, place);
        for (const route of routeRepository.listRoutes({
          includeIncomplete: true,
        })) {
          const status =
            routeRepository.missingParts(route).length === 0
              ? "published"
              : "draft";
          const added = await insertRoute(sql, route, status);
          if (!added) {
            console.log(
              `Route ${route.lptrp_no} is already in the database; left as it is.`,
            );
            continue;
          }
          // Route 9's stops come from route 7's matrix (decision 0016); here
          // they're its own rows, so the admin shows and edits them as any.
          const stops = routeRepository.routeStops(route);
          if (route.circuit_km !== undefined && stops.length > 0) {
            await saveStops(sql, route, stops, route.circuit_km, 1);
          }
          const line = routeRepository.routeLine(route);
          if (line) {
            const checked =
              lineProblems(route, line, stops, places).length === 0;
            await saveLine(sql, line, checked);
          }
          console.log(`Route ${route.lptrp_no}: added as ${status}`);
        }
        for (const guide of routeRepository.farePeriods()) {
          if (await insertGuide(sql, guide))
            console.log(`Fare guide ${guide.id}: added`);
        }
        break;
      }
      case "admin": {
        const email = normalEmail(rest[0] ?? "");
        const password = process.env.ADMIN_PASSWORD ?? "";
        if (!email.includes("@") || !password) {
          throw new Error(
            "Use: ADMIN_PASSWORD='…' pnpm db:admin someone@example.com",
          );
        }
        await migrate(sql, migrations());
        await createAdmin(sql, email, await hashPassword(password));
        console.log(`Admin ${email} can sign in.`);
        break;
      }
      case "export": {
        const data = await publishedData(sql);
        // Places in the order they first appear along the published routes,
        // as the data scripts write them; any others after, by id.
        const order = new Map<string, number>();
        for (const stop of data.routeStops) {
          if (!order.has(stop.place_id)) order.set(stop.place_id, order.size);
        }
        const places = [...data.places].sort(
          (a, b) =>
            (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) ||
            a.id.localeCompare(b.id),
        );
        const lines = Object.fromEntries(
          data.lines.map((line) => [
            `${line.properties.lptrp_no}.geojson`,
            line,
          ]),
        );
        // The same checks the app runs when it loads data/, before any file
        // is written.
        parseDataset({
          routes: data.routes,
          places,
          routeStops: data.routeStops,
          fares: data.fares,
          lines,
          photos: dataset.photos,
          osmPlaces: dataset.osmPlaces,
        });
        const dir = path.join(process.cwd(), "data");
        const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
        writeFileSync(path.join(dir, DATA_FILES.routes), json(data.routes));
        writeFileSync(path.join(dir, DATA_FILES.places), json(places));
        writeFileSync(
          path.join(dir, DATA_FILES.routeStops),
          json(data.routeStops),
        );
        writeFileSync(path.join(dir, DATA_FILES.fares), json(data.fares));
        const linesDir = path.join(dir, DATA_FILES.lines);
        // Only the line files go: hidden files such as .gitkeep stay.
        for (const name of readdirSync(linesDir)) {
          if (name.endsWith(".geojson")) rmSync(path.join(linesDir, name));
        }
        for (const [name, line] of Object.entries(lines)) {
          writeFileSync(path.join(linesDir, name), `${JSON.stringify(line)}\n`);
        }
        const published = new Set(data.routeStops.map((s) => s.lptrp_no)).size;
        console.log(
          `Wrote ${data.routes.length} routes (${published} published), ${places.length} places and ${data.fares.length} fare guides to data/. Next: pnpm check, then deploy.`,
        );
        break;
      }
      default:
        throw new Error(
          "Use: pnpm db:migrate | db:seed | db:admin <email> | db:export",
        );
    }
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
