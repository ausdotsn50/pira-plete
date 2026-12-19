// The admin's data access layer (UC12, UC13): every admin page and action
// asks here who is signed in, and the database is only reached through it.
import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { sessionState, tokenHash, type SessionEnd } from "@/lib/admin/session";
import {
  connect,
  deleteSession,
  findSession,
  touchSession,
  type Admin,
  type Sql,
} from "@/lib/admin/store";

export const SESSION_COOKIE = "pira_plete_admin";

// One pool per server process, kept on globalThis so a module reload in
// development reuses it instead of opening another.
const globalForSql = globalThis as unknown as { piraPleteSql?: Sql };
export function db(): Sql {
  globalForSql.piraPleteSql ??= connect();
  return globalForSql.piraPleteSql;
}

/**
 * The signed-in admin, or why there's none: no session at all, or one that
 * ended, idle, too old, or gone from the database. Ends a session that's too
 * old or idle, and touches a valid one, so every check restarts its idle
 * limit.
 */
async function checkSession(): Promise<
  { admin: Admin } | { admin?: undefined; ended?: SessionEnd }
> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return {};
  const hash = tokenHash(token);
  const session = await findSession(db(), hash);
  if (!session) return { ended: "gone" };
  const state = sessionState(
    { createdAt: session.created_at, lastSeenAt: session.last_seen_at },
    new Date(),
  );
  if (state !== "valid") {
    await deleteSession(db(), hash);
    return { ended: state };
  }
  await touchSession(db(), hash);
  return { admin: { id: session.admin_id, email: session.email } };
}

/** The signed-in admin, or undefined: unlike requireAdmin, never redirects. */
export async function currentAdmin(): Promise<Admin | undefined> {
  return (await checkSession()).admin;
}

/**
 * The signed-in admin, or off to the sign-in page. Every admin page and
 * every admin action calls this first, so Back after signing out shows no
 * admin data (UC13).
 */
export async function requireAdmin(): Promise<Admin> {
  const check = await checkSession();
  if (!check.admin) {
    // The sign-in page then says why.
    redirect(
      check.ended ? `/admin/sign-in?ended=${check.ended}` : "/admin/sign-in",
    );
  }
  return check.admin;
}
