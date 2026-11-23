// Admin session and sign-in rules (UC12, UC13), with no database or
// framework, so they can be tested on their own.
import { createHash, randomBytes } from "node:crypto";

/** A session ends 8 hours after sign-in (UC12). */
export const SESSION_MAX_MS = 8 * 60 * 60 * 1000;
/** Or after 30 minutes without activity (UC12). */
export const SESSION_IDLE_MS = 30 * 60 * 1000;
/** Five failed sign-ins within 15 minutes pause the account for 15 minutes. */
export const MAX_FAILURES = 5;
/** recentFailures in store.ts writes the same 15 minutes in its SQL. */
export const FAILURE_WINDOW_MS = 15 * 60 * 1000;

export type SessionTimes = { createdAt: Date; lastSeenAt: Date };

/** Whether a session is still good at `now`, or why it ended. */
export function sessionState(
  session: SessionTimes,
  now: Date,
): "valid" | "expired" | "idle" {
  if (now.getTime() - session.createdAt.getTime() >= SESSION_MAX_MS) {
    return "expired";
  }
  if (now.getTime() - session.lastSeenAt.getTime() >= SESSION_IDLE_MS) {
    return "idle";
  }
  return "valid";
}

/**
 * When sign-in opens again for an account, given its failed attempts, or
 * undefined when it isn't paused. Five failures inside 15 minutes pause it
 * until 15 minutes after the fifth.
 */
export function pausedUntil(
  failures: readonly Date[],
  now: Date,
): Date | undefined {
  const recent = failures
    .filter((at) => now.getTime() - at.getTime() < FAILURE_WINDOW_MS)
    .sort((a, b) => a.getTime() - b.getTime());
  if (recent.length < MAX_FAILURES) return undefined;
  const fifth = recent[recent.length - MAX_FAILURES]!;
  const until = new Date(fifth.getTime() + FAILURE_WINDOW_MS);
  return until > now ? until : undefined;
}

/** Why a session ended: idle, too old, or gone from the database. */
export type SessionEnd = "idle" | "expired" | "gone";

/** What the sign-in page says when a session has ended. */
export function sessionEndedText(reason: string | undefined): string {
  if (reason === "idle") {
    return `You were signed out after ${SESSION_IDLE_MS / 60_000} minutes without activity`;
  }
  if (reason === "expired") {
    return `You were signed out after ${SESSION_MAX_MS / 3_600_000} hours`;
  }
  return "Your session has ended";
}

/** A new session token for the cookie: 32 random bytes, base64url. */
export const newSessionToken = () => randomBytes(32).toString("base64url");

/** What's stored instead of the token, so a database leak can't sign anyone in. */
export const tokenHash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** Emails compare without case or surrounding spaces. */
export const normalEmail = (email: string) => email.trim().toLowerCase();
