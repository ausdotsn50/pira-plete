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
//
// Each reads DATABASE_URL. Run with tsx, which resolves lib/'s imports
// (a .ts file, not .mts, so it loads lib/ the same way).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { hashPassword } from "../lib/admin/password";
import { normalEmail } from "../lib/admin/session";
import {
  connect,
  createAdmin,
  insertGuide,
  insertRoute,
  migrate,
  saveLine,
  saveStops,
  upsertPlace,
} from "../lib/admin/store";
import { dataset, routeRepository } from "../lib/data";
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
      default:
        throw new Error("Use: pnpm db:migrate | db:seed | db:admin <email>");
    }
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
