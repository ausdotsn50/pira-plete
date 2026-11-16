// The admin database (lib/admin/store.ts), against a real PostgreSQL. Skipped unless
// TEST_DATABASE_URL names a database these tests may empty, for example
// TEST_DATABASE_URL=postgres://pira:pira@localhost:5432/pira_test pnpm test
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { dataset, routeRepository } from "../lib/data";
import { fingerprint } from "../lib/admin/fingerprint";
import type { Centavos } from "../lib/types";
import {
  connect,
  getGuide,
  getLine,
  getStops,
  getRoute,
  insertGuide,
  insertRoute,
  listLog,
  loadDataset,
  log,
  migrate,
  replaceGuide,
  routeNeeds,
  saveLine,
  saveStops,
  setRouteStatus,
  updateRoute,
  upsertPlace,
  type Sql,
} from "../lib/admin/store";

const url = process.env.TEST_DATABASE_URL;
const route7 = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((route) => route.lptrp_no === 7)!;

// Reading db/migrations here is the test's job, as it is the db script's.
const migrations = () => {
  const dir = path.join(process.cwd(), "db/migrations");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((name) => ({
      name,
      text: readFileSync(path.join(dir, name), "utf8"),
    }));
};

describe.skipIf(!url)("admin store (PostgreSQL)", () => {
  let sql: Sql;

  beforeAll(async () => {
    sql = connect(url);
    await sql`drop schema public cascade`;
    await sql`create schema public`;
    await migrate(sql, migrations());
    for (const place of dataset.places) await upsertPlace(sql, place);
    for (const guide of routeRepository.farePeriods())
      await insertGuide(sql, guide);
  });
  afterAll(async () => {
    await sql?.end();
  });

  it("runs each migration once", async () => {
    expect(await migrate(sql, migrations())).toEqual([]);
  });

  it("keeps LPTRP numbers unique (UC14)", async () => {
    expect(await insertRoute(sql, route7)).toBe(true);
    expect(await insertRoute(sql, route7)).toBe(false);
  });

  it("lists what a new draft still needs (UC15)", async () => {
    expect(await routeNeeds(sql, { ...route7, circuit_km: undefined })).toEqual(
      ["matrix_stops", "route_line"],
    );
  });

  it("refuses a save over someone else's (UC16)", async () => {
    const stored = (await getRoute(sql, 7))!;
    expect(
      await updateRoute(
        sql,
        { ...route7, authorized_units: 60 },
        stored.version,
      ),
    ).toBe(true);
    expect(await updateRoute(sql, route7, stored.version)).toBe(false);
  });

  it("is complete with stops, a checked line and a fare guide (UC20)", async () => {
    const stored = (await getRoute(sql, 7))!;
    await saveStops(
      sql,
      stored.route,
      routeRepository.routeStops(route7),
      14,
      stored.version,
    );
    await saveLine(sql, routeRepository.routeLine(route7)!, true);
    expect(await routeNeeds(sql, (await getRoute(sql, 7))!.route)).toEqual([]);
  });

  it("unchecks the line when the stops change (UC18, UC19)", async () => {
    const stored = (await getRoute(sql, 7))!;
    await saveStops(
      sql,
      stored.route,
      routeRepository.routeStops(route7),
      14,
      stored.version,
    );
    expect((await getLine(sql, 7))?.checkedAt).toBeNull();
    expect(await routeNeeds(sql, stored.route)).toEqual(["route_line"]);
    await saveLine(sql, routeRepository.routeLine(route7)!, true);
  });

  it("writes a status only when it changes, so a double click publishes once (UC20)", async () => {
    const before = (await getRoute(sql, 7))!.version;
    expect(await setRouteStatus(sql, 7, "published")).toBe(true);
    expect(await setRouteStatus(sql, 7, "published")).toBe(false);
    expect((await getRoute(sql, 7))!.version).toBe(before + 1);
    expect(await setRouteStatus(sql, 7, "draft")).toBe(true);
  });

  it("rolls the stops back with the action's transaction", async () => {
    const stored = (await getRoute(sql, 7))!;
    await expect(
      sql.begin(async (tx) => {
        await saveStops(tx, stored.route, [], 14, stored.version);
        throw new Error("the log entry failed");
      }),
    ).rejects.toThrow("the log entry failed");
    expect(await getStops(sql, 7)).toEqual(routeRepository.routeStops(route7));
    expect((await getRoute(sql, 7))!.version).toBe(stored.version);
  });

  it("keeps a route's stops and line when it's unpublished (UC17)", async () => {
    await setRouteStatus(sql, 7, "published");
    await setRouteStatus(sql, 7, "draft");
    expect(await getStops(sql, 7)).toEqual(routeRepository.routeStops(route7));
    expect((await getLine(sql, 7))?.checkedAt).not.toBeNull();
  });

  it("reads back the same records as data/", async () => {
    const dataset = await loadDataset(sql);
    expect(dataset.routes).toEqual([{ ...route7, authorized_units: 60 }]);
    expect(dataset.routeStops).toEqual(routeRepository.routeStops(route7));
    expect(dataset.fares).toEqual(routeRepository.farePeriods());
  });

  it("corrects a guide only over the one the form was opened with (UC23)", async () => {
    const [, guide2026] = routeRepository.farePeriods();
    const scheduled = {
      ...guide2026!,
      id: "trad-2027-01-01",
      effective_from: "2027-01-01",
    };
    await insertGuide(sql, scheduled);
    const opened = fingerprint((await getGuide(sql, scheduled.id))!);
    const first = {
      ...scheduled,
      regular: { ...scheduled.regular, base: 1450 as Centavos },
    };
    const second = {
      ...scheduled,
      regular: { ...scheduled.regular, per_km: 225 as Centavos },
    };
    expect(await replaceGuide(sql, scheduled.id, first, opened)).toBe("saved");
    // A second form opened before that save: refused, the ₱14.50 kept.
    expect(await replaceGuide(sql, scheduled.id, second, opened)).toBe(
      "changed",
    );
    expect((await getGuide(sql, scheduled.id))!.regular.base).toBe(1450);
    // A new date that another guide already starts on.
    const moved = {
      ...first,
      id: guide2026!.id,
      effective_from: guide2026!.effective_from,
    };
    expect(
      await replaceGuide(sql, scheduled.id, moved, fingerprint(first)),
    ).toBe("taken");
    expect(await getGuide(sql, scheduled.id)).toBeDefined();
  });

  it("logs places as well as routes and guides (UC18, UC24)", async () => {
    await log(sql, "admin@ltfrb8.test", {
      action: "created",
      entity: "place",
      entityId: "kalipayan-rd-corner",
      summary: "Added place Kalipayan Rd Corner, pinned at 11.21, 125.005",
    });
    const [entry] = await listLog(sql, {
      entity: "place",
      entityId: "kalipayan-rd-corner",
    });
    expect(entry?.summary).toMatch(/^Added place/);
  });

  it("keeps the change log append-only (UC24)", async () => {
    await log(sql, "admin@ltfrb8.test", {
      action: "created",
      entity: "route",
      entityId: "7",
      summary: "test",
    });
    const [entry] = await listLog(sql, { entity: "route", entityId: "7" });
    expect(entry?.summary).toBe("test");
    await expect(sql`update change_log set summary = 'x'`).rejects.toThrow(
      /can.t be edited/,
    );
    await expect(sql`delete from change_log`).rejects.toThrow(
      /can.t be edited/,
    );
  });
});
