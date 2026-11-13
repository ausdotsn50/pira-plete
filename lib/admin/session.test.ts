import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "./password";
import {
  normalEmail,
  pausedUntil,
  sessionEndedText,
  sessionState,
  tokenHash,
} from "./session";

const at = (minutes: number) => new Date(Date.UTC(2026, 10, 2, 8, minutes));

describe("passwords (UC12)", () => {
  it("stores a salted hash that checks the right password only", async () => {
    const stored = await hashPassword("correct horse");
    expect(stored).toMatch(/^scrypt\$/);
    expect(stored).not.toContain("correct horse");
    expect(await verifyPassword("correct horse", stored)).toBe(true);
    expect(await verifyPassword("wrong horse!", stored)).toBe(false);
  });

  it("salts each hash differently", async () => {
    expect(await hashPassword("same password")).not.toBe(
      await hashPassword("same password"),
    );
  });

  it("refuses a short password and an unknown hash", async () => {
    await expect(hashPassword("short")).rejects.toThrow(RangeError);
    expect(await verifyPassword("anything", "md5$x$y")).toBe(false);
  });
});

describe("sessionState (UC12)", () => {
  it("is valid while used within 30 minutes and under 8 hours", () => {
    expect(sessionState({ createdAt: at(0), lastSeenAt: at(10) }, at(39))).toBe(
      "valid",
    );
  });

  it("ends after 30 minutes without activity", () => {
    expect(sessionState({ createdAt: at(0), lastSeenAt: at(10) }, at(40))).toBe(
      "idle",
    );
  });

  it("ends 8 hours after sign-in, however active", () => {
    const now = new Date(at(0).getTime() + 8 * 60 * 60 * 1000);
    expect(sessionState({ createdAt: at(0), lastSeenAt: now }, now)).toBe(
      "expired",
    );
  });
});

describe("pausedUntil (UC12)", () => {
  it("doesn't pause after 4 failures", () => {
    expect(pausedUntil([at(0), at(1), at(2), at(3)], at(4))).toBeUndefined();
  });

  it("pauses for 15 minutes after the fifth failure in 15 minutes", () => {
    const failures = [at(0), at(1), at(2), at(3), at(4)];
    expect(pausedUntil(failures, at(5))).toEqual(at(15));
    expect(pausedUntil(failures, at(15))).toBeUndefined();
  });

  it("ignores failures older than 15 minutes", () => {
    expect(
      pausedUntil([at(0), at(20), at(21), at(22), at(23)], at(24)),
    ).toBeUndefined();
  });
});

describe("tokens and emails", () => {
  it("hashes a token the same way every time, without keeping it", () => {
    expect(tokenHash("abc")).toBe(tokenHash("abc"));
    expect(tokenHash("abc")).not.toContain("abc");
  });

  it("compares emails without case or spaces", () => {
    expect(normalEmail("  Admin@LTFRB8.test ")).toBe("admin@ltfrb8.test");
  });
});

describe("why a session ended (board 10B)", () => {
  it("says why, in the sign-in page's words", () => {
    expect(sessionEndedText("idle")).toBe(
      "You were signed out after 30 minutes without activity",
    );
    expect(sessionEndedText("expired")).toBe(
      "You were signed out after 8 hours",
    );
    expect(sessionEndedText("gone")).toBe("Your session has ended");
    expect(sessionEndedText(undefined)).toBe("Your session has ended");
  });
});
