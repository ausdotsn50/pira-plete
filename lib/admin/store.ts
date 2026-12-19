// The admin database (UC12 to UC24): PostgreSQL through the `postgres`
// driver. Records are stored in the shapes of data/ and checked with the
// same schemas, so the completeness checks reuse the commuter app's code.
// Only the admin pages and the db script use this; the commuter app reads
// data/.
import postgres from "postgres";
import * as z from "zod";

import { fingerprint } from "./fingerprint";
import { missingParts, type MissingPart } from "../completeness";
import { parseDataset, type Dataset } from "../dataset";
import { lineProblems } from "../route-line";
import {
  FarePeriodSchema,
  PlaceSchema,
  RouteLineSchema,
  RouteSchema,
  RouteStopSchema,
  type FarePeriod,
  type Place,
  type Route,
  type RouteLine,
  type RouteStop,
} from "../schema";

export type Sql = postgres.Sql;

/**
 * Runs `work` as one transaction, or as a savepoint inside the caller's, so
 * an admin action can put its write and its change-log entry in one
 * transaction while the store's own multi-step writes stay atomic alone.
 */
export function atomically<T>(
  sql: Sql,
  work: (tx: postgres.TransactionSql) => Promise<T>,
): Promise<T> {
  return (
    "savepoint" in sql
      ? (sql as postgres.TransactionSql).savepoint(work)
      : sql.begin(work)
  ) as Promise<T>;
}

/** A connection from DATABASE_URL (Neon in production, local Postgres in development). */
export function connect(url = process.env.DATABASE_URL): Sql {
  if (!url) {
    throw new Error(
      "DATABASE_URL isn't set: the admin needs a PostgreSQL database (see README, Admin).",
    );
  }
  return postgres(url, { max: 5, idle_timeout: 20, onnotice: () => {} });
}

/**
 * Runs the migrations that haven't run yet, in the order given. The db
 * script reads them from db/migrations.
 */
export async function migrate(
  sql: Sql,
  files: readonly { name: string; text: string }[],
) {
  await sql`create table if not exists schema_migrations (name text primary key, ran_at timestamptz not null default now())`;
  const done = new Set(
    (await sql<{ name: string }[]>`select name from schema_migrations`).map(
      (row) => row.name,
    ),
  );
  const ran: string[] = [];
  for (const { name, text } of files) {
    if (done.has(name)) continue;
    await sql.begin(async (tx) => {
      await tx.unsafe(text);
      await tx`insert into schema_migrations (name) values (${name})`;
    });
    ran.push(name);
  }
  return ran;
}

// --- Admins and sessions (UC12, UC13) ---

export type Admin = { id: number; email: string };

export async function findAdmin(sql: Sql, email: string) {
  const [row] = await sql<
    { id: number; email: string; password_hash: string }[]
  >`
    select id, email, password_hash from admins where email = ${email}`;
  return row;
}

/** Adds an admin. An email that's already in gets the new password instead. */
export async function createAdmin(
  sql: Sql,
  email: string,
  passwordHash: string,
) {
  await sql`insert into admins (email, password_hash) values (${email}, ${passwordHash})
    on conflict (email) do update set password_hash = excluded.password_hash`;
}

export async function recordFailure(sql: Sql, email: string) {
  await sql`insert into sign_in_failures (email) values (${email})`;
}

/**
 * The email's failed sign-ins in the last 15 minutes. The window must match
 * FAILURE_WINDOW_MS in session.ts, or pausedUntil misses failures.
 */
export async function recentFailures(sql: Sql, email: string): Promise<Date[]> {
  const rows = await sql<{ at: Date }[]>`
    select at from sign_in_failures where email = ${email} and at > now() - interval '15 minutes'`;
  return rows.map((row) => row.at);
}

export async function clearFailures(sql: Sql, email: string) {
  await sql`delete from sign_in_failures where email = ${email}`;
}

export async function createSession(
  sql: Sql,
  tokenHash: string,
  adminId: number,
) {
  await sql`insert into admin_sessions (token_hash, admin_id) values (${tokenHash}, ${adminId})`;
}

export async function findSession(sql: Sql, tokenHash: string) {
  const [row] = await sql<
    { admin_id: number; email: string; created_at: Date; last_seen_at: Date }[]
  >`select s.admin_id, a.email, s.created_at, s.last_seen_at
    from admin_sessions s join admins a on a.id = s.admin_id
    where s.token_hash = ${tokenHash}`;
  return row;
}

/** Marks the session active now, which restarts its idle limit. */
export async function touchSession(sql: Sql, tokenHash: string) {
  await sql`update admin_sessions set last_seen_at = now() where token_hash = ${tokenHash}`;
}

export async function deleteSession(sql: Sql, tokenHash: string) {
  await sql`delete from admin_sessions where token_hash = ${tokenHash}`;
}

// --- Change log (UC24) ---

export type LogEntry = {
  action: "created" | "edited" | "published" | "unpublished" | "deleted";
  entity: "route" | "fare_guide" | "place";
  entityId: string;
  summary: string;
};

export async function log(sql: Sql, adminEmail: string, entry: LogEntry) {
  await sql`insert into change_log (admin_email, action, entity, entity_id, summary)
    values (${adminEmail}, ${entry.action}, ${entry.entity}, ${entry.entityId}, ${entry.summary})`;
}

export type LogRow = {
  id: number;
  at: Date;
  admin_email: string;
  action: LogEntry["action"];
  entity: LogEntry["entity"];
  entity_id: string;
  summary: string;
};

/**
 * Newest first, optionally for one route or fare guide. Without a filter,
 * only the newest 500.
 */
export async function listLog(
  sql: Sql,
  filter?: { entity: LogEntry["entity"]; entityId: string },
): Promise<LogRow[]> {
  return filter
    ? sql<
        LogRow[]
      >`select * from change_log where entity = ${filter.entity} and entity_id = ${filter.entityId} order by at desc, id desc`
    : sql<
        LogRow[]
      >`select * from change_log order by at desc, id desc limit 500`;
}

// --- Routes (UC14 to UC20) ---

export type RouteStatus = "draft" | "published";
export type StoredRoute = {
  route: Route;
  status: RouteStatus;
  version: number;
  updatedAt: Date;
};

type RouteRow = {
  record: unknown;
  status: RouteStatus;
  version: number;
  updated_at: Date;
};

const toRoute = (row: RouteRow): StoredRoute => ({
  route: RouteSchema.parse(row.record),
  status: row.status,
  version: row.version,
  updatedAt: row.updated_at,
});

export async function listRoutes(sql: Sql): Promise<StoredRoute[]> {
  const rows = await sql<RouteRow[]>`
    select record, status, version, updated_at from routes order by lptrp_no`;
  return rows.map(toRoute);
}

export async function getRoute(
  sql: Sql,
  lptrpNo: number,
): Promise<StoredRoute | undefined> {
  const [row] = await sql<RouteRow[]>`
    select record, status, version, updated_at from routes where lptrp_no = ${lptrpNo}`;
  return row && toRoute(row);
}

/**
 * Adds an LPTRP route, as the seed does; false when its number is already
 * in. The admin itself never adds or deletes routes: the LPTRP fixes the 20.
 */
export async function insertRoute(
  sql: Sql,
  route: Route,
  status: RouteStatus = "draft",
) {
  const rows = await sql`insert into routes (lptrp_no, record, status)
    values (${route.lptrp_no}, ${sql.json(RouteSchema.parse(route) as never)}, ${status})
    on conflict (lptrp_no) do nothing returning lptrp_no`;
  return rows.length === 1;
}

/** False when someone else saved the route since `version` was read (UC16). */
export async function updateRoute(sql: Sql, route: Route, version: number) {
  const rows =
    await sql`update routes set record = ${sql.json(RouteSchema.parse(route) as never)},
      version = version + 1, updated_at = now()
    where lptrp_no = ${route.lptrp_no} and version = ${version} returning lptrp_no`;
  return rows.length === 1;
}

/** False when the route already had that status: nothing was written. */
export async function setRouteStatus(
  sql: Sql,
  lptrpNo: number,
  status: RouteStatus,
) {
  const rows =
    await sql`update routes set status = ${status}, version = version + 1, updated_at = now()
    where lptrp_no = ${lptrpNo} and status <> ${status} returning lptrp_no`;
  return rows.length === 1;
}

// --- Places and stops (UC18) ---

export async function listPlaces(sql: Sql): Promise<Place[]> {
  const rows = await sql<
    { record: unknown }[]
  >`select record from places order by id`;
  return rows.map((row) => PlaceSchema.parse(row.record));
}

export async function upsertPlace(sql: Sql, place: Place) {
  await sql`insert into places (id, record) values (${place.id}, ${sql.json(PlaceSchema.parse(place) as never)})
    on conflict (id) do update set record = excluded.record`;
}

export async function getStops(
  sql: Sql,
  lptrpNo: number,
): Promise<RouteStop[]> {
  const rows = await sql<{ record: unknown }[]>`
    select record from route_stops where lptrp_no = ${lptrpNo} order by position`;
  return rows.map((row) => RouteStopSchema.parse(row.record));
}

/** Replaces a route's stops and sets its matrix circuit; a change to the stops unchecks its line. */
export async function saveStops(
  sql: Sql,
  route: Route,
  stops: readonly RouteStop[],
  circuitKm: number,
  version: number,
) {
  return atomically(sql, async (tx) => {
    const updated =
      await tx`update routes set record = ${tx.json(RouteSchema.parse({ ...route, circuit_km: circuitKm }) as never)},
        version = version + 1, updated_at = now()
      where lptrp_no = ${route.lptrp_no} and version = ${version} returning lptrp_no`;
    if (updated.length !== 1) return false;
    await tx`delete from route_stops where lptrp_no = ${route.lptrp_no}`;
    for (const [position, stop] of stops.entries()) {
      await tx`insert into route_stops (lptrp_no, position, record)
        values (${route.lptrp_no}, ${position}, ${tx.json(RouteStopSchema.parse(stop) as never)})`;
    }
    await tx`update route_lines set checked_at = null where lptrp_no = ${route.lptrp_no}`;
    return true;
  });
}

// --- Lines (UC19) ---

export async function getLine(sql: Sql, lptrpNo: number) {
  const [row] = await sql<{ record: unknown; checked_at: Date | null }[]>`
    select record, checked_at from route_lines where lptrp_no = ${lptrpNo}`;
  return (
    row && {
      line: RouteLineSchema.parse(row.record),
      checkedAt: row.checked_at,
    }
  );
}

/**
 * Saves a route's line, checked or not. An unchecked line is kept so it can
 * be fixed, but loadDataset and publishedData skip it.
 */
export async function saveLine(sql: Sql, line: RouteLine, checked: boolean) {
  await sql`insert into route_lines (lptrp_no, record, checked_at)
    values (${line.properties.lptrp_no}, ${sql.json(RouteLineSchema.parse(line) as never)}, ${checked ? new Date() : null})
    on conflict (lptrp_no) do update set record = excluded.record, checked_at = excluded.checked_at`;
}

// --- Photos (UC16) ---

export async function savePhoto(
  sql: Sql,
  lptrpNo: number,
  view: "front" | "side",
  content: Uint8Array,
) {
  await sql`insert into route_photos (lptrp_no, view, content) values (${lptrpNo}, ${view}, ${content})
    on conflict (lptrp_no, view) do update set content = excluded.content, uploaded_at = now()`;
}

export async function getPhoto(
  sql: Sql,
  lptrpNo: number,
  view: "front" | "side",
) {
  const [row] = await sql<{ content: Uint8Array }[]>`
    select content from route_photos where lptrp_no = ${lptrpNo} and view = ${view}`;
  return row?.content;
}

export async function photoViews(sql: Sql, lptrpNo: number) {
  const rows = await sql<
    { view: "front" | "side" }[]
  >`select view from route_photos where lptrp_no = ${lptrpNo} order by view`;
  return rows.map((row) => row.view);
}

// --- Fare guides (UC21 to UC23) ---

export async function listGuides(sql: Sql): Promise<FarePeriod[]> {
  const rows = await sql<{ record: unknown }[]>`select record from fare_guides`;
  return rows
    .map((row) => FarePeriodSchema.parse(row.record))
    .sort(
      (a, b) =>
        a.vehicle_class.localeCompare(b.vehicle_class) ||
        a.effective_from.localeCompare(b.effective_from),
    );
}

export async function getGuide(sql: Sql, id: string) {
  const [row] = await sql<
    { record: unknown }[]
  >`select record from fare_guides where id = ${id}`;
  return row && FarePeriodSchema.parse(row.record);
}

/** False when a guide for that vehicle type already starts that day. */
export async function insertGuide(sql: Sql, guide: FarePeriod) {
  const rows =
    await sql`insert into fare_guides (id, record) values (${guide.id}, ${sql.json(FarePeriodSchema.parse(guide) as never)})
    on conflict (id) do nothing returning id`;
  return rows.length === 1;
}

/**
 * Replaces a guide; its id follows its date, so a new date is a new id.
 * `opened` is the fingerprint of the guide the form was opened with:
 * "changed" when someone else has changed or moved it since, "taken" when
 * another guide already starts on the new date.
 */
export async function replaceGuide(
  sql: Sql,
  oldId: string,
  guide: FarePeriod,
  opened: string,
): Promise<"saved" | "changed" | "taken"> {
  return atomically(sql, async (tx) => {
    const [row] = await tx<{ record: unknown }[]>`
      select record from fare_guides where id = ${oldId} for update`;
    if (!row || fingerprint(FarePeriodSchema.parse(row.record)) !== opened) {
      return "changed";
    }
    if (guide.id !== oldId) {
      const [taken] =
        await tx`select 1 from fare_guides where id = ${guide.id}`;
      if (taken) return "taken";
    }
    await tx`delete from fare_guides where id = ${oldId}`;
    await tx`insert into fare_guides (id, record) values (${guide.id}, ${tx.json(FarePeriodSchema.parse(guide) as never)})`;
    return "saved";
  });
}

// --- Completeness and export ---

/**
 * Everything in the database as one checked dataset. Lines that haven't
 * passed the check (UC19) are left out, so they count as missing.
 */
export async function loadDataset(sql: Sql): Promise<Dataset> {
  const routes = await listRoutes(sql);
  const numbers = new Set(routes.map((stored) => stored.route.lptrp_no));
  const stops = (
    await sql<
      { record: unknown }[]
    >`select record from route_stops order by lptrp_no, position`
  )
    .map((row) => RouteStopSchema.parse(row.record))
    .filter((stop) => numbers.has(stop.lptrp_no));
  const places = await listPlaces(sql);
  const lines = (
    await sql<
      { record: unknown }[]
    >`select record from route_lines where checked_at is not null`
  )
    .map((row) => RouteLineSchema.parse(row.record))
    .filter((line) => numbers.has(line.properties.lptrp_no));
  return parseDataset({
    routes: routes.map((stored) => stored.route),
    places,
    routeStops: stops,
    fares: await listGuides(sql),
    lines: Object.fromEntries(
      lines.map((line) => [`${line.properties.lptrp_no}.geojson`, line]),
    ),
    photos: [],
  });
}

/** What a route still needs before it can be published (UC15, UC20). */
export async function routeNeeds(
  sql: Sql,
  route: Route,
): Promise<MissingPart[]> {
  return missingParts(route, await loadDataset(sql));
}

/** The T8 to T11 problems of a line for a route, with its stored stops and places. */
export async function checkLine(sql: Sql, route: Route, line: RouteLine) {
  return lineProblems(
    route,
    line,
    await getStops(sql, route.lptrp_no),
    await listPlaces(sql),
  );
}

/** A missing part in a few words, for the routes list's "Still needs". */
export const NEED_WORDS: Record<MissingPart, string> = {
  matrix_stops: "stops",
  route_line: "line",
  fare_period: "fare guide",
};

/** "Stops, line, fare guide", or "Nothing" for a complete route. */
export function needsText(needs: readonly MissingPart[]): string {
  const words = needs.map((need) => NEED_WORDS[need]).join(", ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Nothing";
}

export const zLptrpNo = z.coerce.number().int().min(1).max(20);

// --- The export back to data/ ---

/**
 * What the commuter app gets from the database, in the shapes of data/:
 * every route's record, so all 20 stay listed, each with its route plan; the
 * stops and the checked line of published routes only, so a draft shows its
 * route plan and no trips; every place and every fare guide. Photos and
 * OpenStreetMap places aren't the admin's: they stay as data/ has them.
 */
export async function publishedData(sql: Sql) {
  const routes = await listRoutes(sql);
  const published = new Set(
    routes
      .filter((stored) => stored.status === "published")
      .map((stored) => stored.route.lptrp_no),
  );
  const routeStops = (
    await sql<
      { record: unknown }[]
    >`select record from route_stops order by lptrp_no, position`
  )
    .map((row) => RouteStopSchema.parse(row.record))
    .filter((stop) => published.has(stop.lptrp_no));
  const lines = (
    await sql<
      { record: unknown }[]
    >`select record from route_lines where checked_at is not null order by lptrp_no`
  )
    .map((row) => RouteLineSchema.parse(row.record))
    .filter((line) => published.has(line.properties.lptrp_no));
  return {
    routes: routes.map((stored) => stored.route),
    places: await listPlaces(sql),
    routeStops,
    fares: await listGuides(sql),
    lines,
  };
}
