// The admin database (lib/admin/store.ts), against a real PostgreSQL. Skipped unless
// TEST_DATABASE_URL names a database these tests may empty, for example
// TEST_DATABASE_URL=postgres://pira:pira@localhost:5432/pira_test pnpm test
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { routeRepository } from "../lib/data";
import {
  connect,
  deleteDraft,
  getLine,
  getRoute,
  insertGuide,
  insertRoute,
  listLog,
  loadDataset,
  log,
  migrate,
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
    for (const place of routeRepository.places()) await upsertPlace(sql, place);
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
    expect(await insertRoute(sql, route7, { addedInAdmin: false })).toBe(true);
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
        { ...route7, livery_colour: "yellow" },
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

  it("never deletes an LPTRP route, draft or published (UC17, decision 0015)", async () => {
    await setRouteStatus(sql, 7, "draft");
    expect(await deleteDraft(sql, 7)).toBe(false);
    await setRouteStatus(sql, 7, "published");
    expect(await deleteDraft(sql, 7)).toBe(false);
    expect(await getRoute(sql, 7)).toBeDefined();
  });

  it("deletes a draft added in the admin, not once it's published (UC17)", async () => {
    const added = { ...route7, lptrp_no: 8, slug: "added" };
    expect(await insertRoute(sql, added)).toBe(true);
    expect((await getRoute(sql, 8))?.addedInAdmin).toBe(true);
    await setRouteStatus(sql, 8, "published");
    expect(await deleteDraft(sql, 8)).toBe(false);
    await setRouteStatus(sql, 8, "draft");
    expect(await deleteDraft(sql, 8)).toBe(true);
    expect(await getRoute(sql, 8)).toBeUndefined();
  });

  it("reads back the same records as data/", async () => {
    const dataset = await loadDataset(sql);
    expect(dataset.routes).toEqual([{ ...route7, livery_colour: "yellow" }]);
    expect(dataset.routeStops).toEqual(routeRepository.routeStops(route7));
    expect(dataset.fares).toEqual(routeRepository.farePeriods());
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
