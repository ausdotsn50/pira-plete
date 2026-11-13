"use server";

// Every admin change (UC12 to UC23). Each action checks the session first,
// checks its input with the same rules as data/, writes, and logs the change.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { hashPassword, verifyPassword } from "@/lib/admin/password";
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
  findAdmin,
  getRoute,
  log,
  recentFailures,
  recordFailure,
  routeNeeds,
  setRouteStatus,
  updateRoute,
} from "@/lib/admin/store";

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
  try {
    if (!(await updateRoute(db(), parsed.value, version))) {
      return {
        fields,
        message:
          "Someone else changed this route. Reload to see their changes.",
      };
    }
    if (backToDraft) await setRouteStatus(db(), lptrpNo, "draft");
    if (changed.length > 0) {
      const words = changed.join(", ");
      await log(db(), admin.email, {
        action: "edited",
        entity: "route",
        entityId: String(lptrpNo),
        summary: `Changed ${words}${backToDraft ? "; back to draft until its line is checked again" : ""}`,
      });
    }
  } catch (error) {
    console.error(error);
    return { fields, message: "Couldn’t save. Try again." };
  }
  redirect(`/admin/routes/${lptrpNo}?updated=1`);
}

/** Publishes a route once it's complete (UC20); otherwise says it can't. */
export async function publishRoute(lptrpNo: number) {
  const admin = await requireAdmin();
  const stored = await getRoute(db(), lptrpNo);
  if (!stored) redirect("/admin/routes");
  if ((await routeNeeds(db(), stored.route)).length > 0) {
    redirect(`/admin/routes/${lptrpNo}?cant-publish=1`);
  }
  await setRouteStatus(db(), lptrpNo, "published");
  await log(db(), admin.email, {
    action: "published",
    entity: "route",
    entityId: String(lptrpNo),
    summary: "Published",
  });
  redirect(`/admin/routes/${lptrpNo}?published=1`);
}

/**
 * Takes a route off the app (UC17): back to draft, its stops and line kept,
 * so it can be fixed and published again. LPTRP routes are never deleted
 * (decision 0015): a draft still shows commuters its route plan.
 */
export async function unpublishRoute(lptrpNo: number) {
  const admin = await requireAdmin();
  const stored = await getRoute(db(), lptrpNo);
  if (!stored) redirect("/admin/routes");
  if (stored.status === "published") {
    await setRouteStatus(db(), lptrpNo, "draft");
    await log(db(), admin.email, {
      action: "unpublished",
      entity: "route",
      entityId: String(lptrpNo),
      summary: "Unpublished; stops and line kept",
    });
  }
  redirect(`/admin/routes/${lptrpNo}?unpublished=1`);
}
