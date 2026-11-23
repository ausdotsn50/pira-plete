"use server";

// Every admin change (UC12 to UC23). Each action checks the session first,
// checks its input with the same rules as data/, writes, and logs the change.
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  guideStatus,
  parseFareGuideForm,
  type FareGuideFields,
} from "@/lib/admin/fare-guide-form";
import { fingerprint } from "@/lib/admin/fingerprint";
import { hashPassword, verifyPassword } from "@/lib/admin/password";
import {
  placeForName,
  placeIdForName,
  stopsFromMatrix,
  typedFromOwnMatrix,
  type MatrixProblem,
} from "@/lib/admin/matrix-stops";
import {
  changedFields,
  parseRouteForm,
  type FieldErrors,
  type RouteFields,
} from "@/lib/admin/route-form";
import {
  FAILURE_WINDOW_MS,
  MAX_FAILURES,
  newSessionToken,
  normalEmail,
  pausedUntil,
  SESSION_MAX_MS,
  tokenHash,
} from "@/lib/admin/session";
import {
  clearFailures,
  createSession,
  deleteSession,
  checkLine,
  findAdmin,
  getGuide,
  getLine,
  getRoute,
  getStops,
  insertGuide,
  listGuides,
  listPlaces,
  log,
  recentFailures,
  recordFailure,
  replaceGuide,
  routeNeeds,
  saveLine,
  saveStops,
  setRouteStatus,
  updateRoute,
  upsertPlace,
} from "@/lib/admin/store";
import { formatDate, manilaDate } from "@/lib/dates";
import { vehicleText } from "@/lib/route-words";
import { RouteLineSchema, VehicleClassSchema } from "@/lib/schema";

import { db, requireAdmin, SESSION_COOKIE } from "./auth";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

// --- Sign in and out (UC12, UC13) ---

export type SignInState = {
  error?: string;
  /** What to do about the error, on its second line. */
  detail?: string;
  email?: string;
};

// A hash to check against when the email isn't known, so a wrong email and
// a wrong password take the same time and say the same thing.
let dummyHash: Promise<string> | undefined;

export async function signIn(
  _: SignInState,
  form: FormData,
): Promise<SignInState> {
  const email = normalEmail(text(form, "email"));
  const password = text(form, "password");
  const sql = db();
  try {
    const until = pausedUntil(await recentFailures(sql, email), new Date());
    if (until) {
      const minutes = Math.ceil((until.getTime() - Date.now()) / 60000);
      return {
        email,
        error: "Sign-in is paused for this account",
        detail: `Too many wrong tries. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      };
    }
    const admin = await findAdmin(sql, email);
    dummyHash ??= hashPassword("not a real password");
    const ok = await verifyPassword(
      password,
      admin?.password_hash ?? (await dummyHash),
    );
    if (!admin || !ok) {
      await recordFailure(sql, email);
      return {
        email,
        error: "Email or password is wrong",
        detail: `Check both, then try again. ${MAX_FAILURES} wrong tries pause sign-in for ${FAILURE_WINDOW_MS / 60_000} minutes.`,
      };
    }
    await clearFailures(sql, email);
    const token = newSessionToken();
    await createSession(sql, tokenHash(token), admin.id);
    (await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/admin",
      maxAge: SESSION_MAX_MS / 1000,
    });
  } catch (error) {
    console.error(error);
    return {
      email,
      error: "Can’t sign in right now",
      detail: "Try again in a few minutes.",
    };
  }
  redirect("/admin/routes");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  // The browser forgets the session even when the server can't be reached.
  jar.delete({ name: SESSION_COOKIE, path: "/admin" });
  if (token) {
    try {
      await deleteSession(db(), tokenHash(token));
    } catch {
      // It expires on its own (UC13).
    }
  }
  redirect("/admin/sign-in?signed-out=1");
}

// --- Routes (UC16, UC17, UC20) ---

export type RouteFormState = {
  fields?: RouteFields;
  errors?: FieldErrors<RouteFields>;
  message?: string;
};

const routeFieldsFrom = (form: FormData): RouteFields => ({
  name: text(form, "name"),
  lptrp_mode: text(form, "lptrp_mode"),
  authorized_units: text(form, "authorized_units"),
  official_length_km: text(form, "official_length_km"),
  street_sequence: text(form, "street_sequence"),
});

/**
 * Saves an edit to a route's plan (UC16). The version is the one the form
 * was opened with, so an edit never writes over someone else's. New streets
 * on a published route take it back to draft, as its line must be checked
 * again, but only once the admin has ticked that they agree.
 */
export async function editRoute(
  lptrpNo: number,
  version: number,
  _: RouteFormState,
  form: FormData,
): Promise<RouteFormState> {
  const admin = await requireAdmin();
  const fields = routeFieldsFrom(form);
  const stored = await getRoute(db(), lptrpNo);
  if (!stored) redirect("/admin/routes");
  const parsed = parseRouteForm(fields, stored.route);
  if (!parsed.ok) return { fields, errors: parsed.errors };
  const changed = changedFields(stored.route, parsed.value);
  const backToDraft =
    stored.status === "published" && changed.includes("streets");
  if (backToDraft && form.get("confirm_draft") !== "on") {
    return {
      fields,
      message:
        "New streets take this route back to draft until its line is checked again. Tick the box to agree.",
    };
  }
  // Nothing to save: no new version, so other open forms stay valid.
  if (changed.length === 0) redirect(`/admin/routes/${lptrpNo}`);
  try {
    // The edit, the draft status and the log entry together, or none.
    const saved = await db().begin(async (tx) => {
      if (!(await updateRoute(tx, parsed.value, version))) return false;
      if (backToDraft) await setRouteStatus(tx, lptrpNo, "draft");
      await log(tx, admin.email, {
        action: "edited",
        entity: "route",
        entityId: String(lptrpNo),
        summary: `Changed ${changed.join(", ")}${backToDraft ? "; back to draft until its line is checked again" : ""}`,
      });
      return true;
    });
    if (!saved) {
      return {
        fields,
        message:
          "This route changed after you opened this form. Reload to see the latest.",
      };
    }
  } catch (error) {
    console.error(error);
    return { fields, message: "Couldn’t save. Try again." };
  }
  redirect(`/admin/routes/${lptrpNo}?updated=1`);
}

/**
 * Publishes a route once it's complete (UC20); otherwise says it can't. A
 * second press (a double click) finds it published and writes nothing.
 */
export async function publishRoute(lptrpNo: number) {
  const admin = await requireAdmin();
  const stored = await getRoute(db(), lptrpNo);
  if (!stored) redirect("/admin/routes");
  if ((await routeNeeds(db(), stored.route)).length > 0) {
    redirect(`/admin/routes/${lptrpNo}?cant-publish=1`);
  }
  await db().begin(async (tx) => {
    if (!(await setRouteStatus(tx, lptrpNo, "published"))) return;
    await log(tx, admin.email, {
      action: "published",
      entity: "route",
      entityId: String(lptrpNo),
      summary: "Published",
    });
  });
  redirect(`/admin/routes/${lptrpNo}?published=1`);
}

/**
 * Takes a route off the app (UC17): back to draft, its stops and line kept,
 * so it can be fixed and published again. LPTRP routes are never deleted: a
 * draft still shows commuters its route plan.
 */
export async function unpublishRoute(lptrpNo: number) {
  const admin = await requireAdmin();
  const stored = await getRoute(db(), lptrpNo);
  if (!stored) redirect("/admin/routes");
  await db().begin(async (tx) => {
    if (!(await setRouteStatus(tx, lptrpNo, "draft"))) return;
    await log(tx, admin.email, {
      action: "unpublished",
      entity: "route",
      entityId: String(lptrpNo),
      summary: "Unpublished; stops and line kept",
    });
  });
  redirect(`/admin/routes/${lptrpNo}?unpublished=1`);
}

// --- Stops from the fare matrix (UC18) ---

export type StopsState = {
  inbound?: string;
  outbound?: string;
  vehicle_class?: string;
  problems?: MatrixProblem[];
  /** Matrix names that aren't places yet. */
  unknown?: string[];
  message?: string;
};

/**
 * Sets a route's stops from its fare matrix, typed as printed, and its
 * vehicle type from the fare guide the matrix names: only a matrix proves
 * the class, since the LPTRP's class is a vehicle size. New stops mean the
 * line must be checked again, so a published route goes back to draft, once
 * the admin has agreed.
 */
export async function saveRouteStops(
  lptrpNo: number,
  version: number,
  _: StopsState,
  form: FormData,
): Promise<StopsState> {
  const admin = await requireAdmin();
  const state = {
    inbound: text(form, "inbound"),
    outbound: text(form, "outbound"),
    vehicle_class: text(form, "vehicle_class"),
  };
  const stored = await getRoute(db(), lptrpNo);
  if (!stored) redirect("/admin/routes");
  const before = await getStops(db(), lptrpNo);
  if (!typedFromOwnMatrix(before)) {
    return {
      ...state,
      message:
        "This route’s stops come from another route’s fare matrix, so the data scripts set them.",
    };
  }
  const vehicle = VehicleClassSchema.safeParse(state.vehicle_class);
  if (!vehicle.success) {
    return {
      ...state,
      message: "Choose the vehicle type the fare matrix names.",
    };
  }
  const built = stopsFromMatrix({
    lptrpNo,
    // Kept where the data scripts recorded it; the admin doesn't ask for it.
    plate: before[0]?.matrix_plate,
    inbound: state.inbound,
    outbound: state.outbound,
    places: await listPlaces(db()),
  });
  if (built.problems.length > 0 || built.unknown.length > 0) {
    return { ...state, problems: built.problems, unknown: built.unknown };
  }
  const route = { ...stored.route, vehicle_class: vehicle.data };
  const stopsChanged =
    JSON.stringify(built.stops) !== JSON.stringify(before) ||
    built.circuitKm !== stored.route.circuit_km;
  const classChanged = route.vehicle_class !== stored.route.vehicle_class;
  if (!stopsChanged && !classChanged) {
    redirect(`/admin/routes/${lptrpNo}`);
  }
  const backToDraft = stored.status === "published" && stopsChanged;
  if (backToDraft && form.get("confirm_draft") !== "on") {
    return {
      ...state,
      message:
        "New stops take this route back to draft until its line is checked again. Tick the box to agree.",
    };
  }
  const parts = [
    stopsChanged &&
      `Stops set from the fare matrix: ${built.stops.length} landmarks, ${built.circuitKm} km around the loop`,
    classChanged && `vehicle type ${vehicleText(route)}`,
    backToDraft && "back to draft until its line is checked again",
  ].filter(Boolean);
  const summary = parts.join("; ");
  // The stops, the draft status and the log entry together, or none.
  const saved = await db().begin(async (tx) => {
    const written = stopsChanged
      ? await saveStops(tx, route, built.stops, built.circuitKm, version)
      : await updateRoute(tx, route, version);
    if (!written) return false;
    if (backToDraft) await setRouteStatus(tx, lptrpNo, "draft");
    await log(tx, admin.email, {
      action: "edited",
      entity: "route",
      entityId: String(lptrpNo),
      summary: summary.charAt(0).toUpperCase() + summary.slice(1),
    });
    return true;
  });
  if (!saved) {
    return {
      ...state,
      message:
        "This route changed after you opened this form. Reload to see the latest.",
    };
  }
  redirect(`/admin/routes/${lptrpNo}?stops=1`);
}

export type PlaceState = { error?: string; added?: string };

/**
 * A matrix landmark that isn't a place yet, with its pin (UC18): the name as
 * the matrix prints it, and where it is, from OpenStreetMap or geojson.io.
 */
export async function addPlace(
  _: PlaceState,
  form: FormData,
): Promise<PlaceState> {
  const admin = await requireAdmin();
  const name = text(form, "name").trim();
  const lat = Number(text(form, "lat"));
  const lng = Number(text(form, "lng"));
  if (!name) return { error: "Name the place as the matrix prints it." };
  // Tacloban City and around, in round figures. Not quite TILES_BOX: the map
  // reaches south of latitude 11.0 to Palo and Tanauan, but a pin there is
  // refused.
  if (!(lat > 11.0 && lat < 11.4 && lng > 124.8 && lng < 125.2)) {
    return {
      error:
        "Put the pin in Tacloban: latitude about 11.2, longitude about 125.0.",
    };
  }
  const places = await listPlaces(db());
  if (placeForName(places, name))
    return { error: `${name} is already a place.` };
  const id = placeIdForName(name);
  if (!id || places.some((place) => place.id === id)) {
    return { error: `${name} is already a place.` };
  }
  await db().begin(async (tx) => {
    await upsertPlace(tx, {
      id,
      name,
      names_seen: [],
      coords: { lat, lng, source: "manual" },
    });
    await log(tx, admin.email, {
      action: "created",
      entity: "place",
      entityId: id,
      summary: `Added place ${name}, pinned at ${lat}, ${lng}`,
    });
  });
  // The page lists the places and offers them in the stops lists.
  refresh();
  return { added: name };
}

// --- The line (UC19) ---

export type LineState = { problems?: string[]; error?: string; text?: string };

/**
 * Checks a traced line (UC19) against the LPTRP streets, the one-way loop,
 * the official length and the stops, and saves it. A line that fails is kept
 * as a draft's progress, but never replaces a published route's checked line.
 */
export async function checkRouteLine(
  lptrpNo: number,
  _: LineState,
  form: FormData,
): Promise<LineState> {
  const admin = await requireAdmin();
  const raw = text(form, "line");
  const stored = await getRoute(db(), lptrpNo);
  if (!stored) redirect("/admin/routes");
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {
      text: raw,
      error: `That isn’t GeoJSON. Open the file pnpm data:trace ${lptrpNo} writes.`,
    };
  }
  const parsed = RouteLineSchema.safeParse(value);
  if (!parsed.success) {
    return {
      text: raw,
      error:
        "That GeoJSON isn’t a route line: it needs the streets list pnpm data:trace adds.",
    };
  }
  if (parsed.data.properties.lptrp_no !== lptrpNo) {
    return {
      text: raw,
      error: `That line is for route ${parsed.data.properties.lptrp_no}.`,
    };
  }
  const problems = await checkLine(db(), stored.route, parsed.data);
  const before = await getLine(db(), lptrpNo);
  const sameLine =
    !!before && fingerprint(before.line) === fingerprint(parsed.data);
  const entry = (summary: string) => ({
    action: "edited" as const,
    entity: "route" as const,
    entityId: String(lptrpNo),
    summary,
  });
  if (problems.length > 0) {
    // A draft keeps it as its progress, replacing what it had: logged, as
    // it can undo a checked line. A published route keeps its line.
    if (stored.status !== "published" && !(sameLine && !before.checkedAt)) {
      await db().begin(async (tx) => {
        await saveLine(tx, parsed.data, false);
        await log(
          tx,
          admin.email,
          entry("Line saved; it doesn’t pass its checks yet"),
        );
      });
    }
    return { text: raw, problems };
  }
  // The same line, already checked: nothing to save.
  if (!(sameLine && before.checkedAt)) {
    await db().begin(async (tx) => {
      await saveLine(tx, parsed.data, true);
      await log(tx, admin.email, entry("Line traced and checked"));
    });
  }
  redirect(`/admin/routes/${lptrpNo}?line=1`);
}

// --- Fare guides (UC21, UC23) ---

export type GuideState = {
  fields?: FareGuideFields;
  errors?: FieldErrors<FareGuideFields>;
  message?: string;
};

const guideFieldsFrom = (form: FormData): FareGuideFields => ({
  vehicle_class: text(form, "vehicle_class"),
  effective_from: text(form, "effective_from"),
  source: text(form, "source"),
  base_km: text(form, "base_km"),
  regular_base: text(form, "regular_base"),
  regular_per_km: text(form, "regular_per_km"),
});

/**
 * Adds a fare guide (UC21), or corrects one that hasn't taken effect yet
 * (UC23), its table worked out from its rates. Never backdated, and a guide
 * in force is never changed: a new guide replaces it from its own date.
 */
export async function saveFareGuide(
  /** The guide being corrected, with the fingerprint it was opened with. */
  editing: { id: string; opened: string } | undefined,
  _: GuideState,
  form: FormData,
): Promise<GuideState> {
  const admin = await requireAdmin();
  const fields = guideFieldsFrom(form);
  const today = manilaDate(new Date());
  const parsed = parseFareGuideForm(fields, today);
  if (!parsed.ok) return { fields, errors: parsed.errors };
  const guide = parsed.value;
  const changedElsewhere = {
    fields,
    message:
      "This guide changed after you opened this form. Open it again to see the latest.",
  };
  const dateTaken = {
    fields,
    errors: {
      effective_from: "A guide for this vehicle type already starts that day.",
    },
  };
  // Set when a correction changes nothing: back to the guide, no write.
  let unchanged = false;
  try {
    if (editing) {
      const old = await getGuide(db(), editing.id);
      if (!old || fingerprint(old) !== editing.opened) return changedElsewhere;
      if (guideStatus(old, await listGuides(db()), today) !== "scheduled") {
        return {
          fields,
          message: "This guide is already in force. Add a new guide instead.",
        };
      }
      if (old.vehicle_class !== guide.vehicle_class) {
        return {
          fields,
          errors: {
            vehicle_class:
              "A guide’s vehicle type can’t change. Add a new guide instead.",
          },
        };
      }
      // Nothing to correct: no write and no log entry.
      unchanged = fingerprint(old) === fingerprint(guide);
      // The correction and its log entry together, and only over the guide
      // this form was opened with.
      const outcome = unchanged
        ? "saved"
        : await db().begin(async (tx) => {
            const replaced = await replaceGuide(
              tx,
              editing.id,
              guide,
              editing.opened,
            );
            if (replaced === "saved") {
              await log(tx, admin.email, {
                action: "edited",
                entity: "fare_guide",
                entityId: guide.id,
                summary: `Scheduled guide corrected${editing.id !== guide.id ? `; it now starts ${formatDate(guide.effective_from, { short: true })}` : ""}`,
              });
            }
            return replaced;
          });
      if (outcome === "changed") return changedElsewhere;
      if (outcome === "taken") return dateTaken;
    } else {
      const added = await db().begin(async (tx) => {
        if (!(await insertGuide(tx, guide))) return false;
        await log(tx, admin.email, {
          action: "created",
          entity: "fare_guide",
          entityId: guide.id,
          summary: `Added, in force from ${formatDate(guide.effective_from, { short: true })}`,
        });
        return true;
      });
      if (!added) return dateTaken;
    }
  } catch (error) {
    // The database's own words aren't for the admin: they're in the logs.
    console.error(error);
    return { fields, message: "Couldn’t save. Try again." };
  }
  redirect(
    unchanged
      ? `/admin/fare-guides/${guide.id}`
      : `/admin/fare-guides/${guide.id}?saved=1`,
  );
}
