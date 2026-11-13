import { describe, expect, it } from "vitest";

import {
  addRecent,
  cleanLabel,
  MAX_RECENT,
  NO_SHORTCUTS,
  parseShortcuts,
  recentPlaceIds,
  removeRecent,
  removeSaved,
  savedDetail,
  savePlace,
} from "./shortcuts";

const trip = (from: string, to: string) => ({ from, to });

describe("addRecent", () => {
  it("puts the newest trip first", () => {
    let shortcuts = addRecent(
      NO_SHORTCUTS,
      trip("robinsons-south", "savemore"),
    );
    shortcuts = addRecent(shortcuts, trip("nia", "robinsons-south"));
    expect(shortcuts.recent).toEqual([
      trip("nia", "robinsons-south"),
      trip("robinsons-south", "savemore"),
    ]);
  });

  it("keeps a trip once, moving it back to the top", () => {
    let shortcuts = addRecent(NO_SHORTCUTS, trip("a", "b"));
    shortcuts = addRecent(shortcuts, trip("c", "d"));
    shortcuts = addRecent(shortcuts, trip("a", "b"));
    expect(shortcuts.recent).toEqual([trip("a", "b"), trip("c", "d")]);
  });

  it("keeps at most 5", () => {
    let shortcuts = NO_SHORTCUTS;
    for (let i = 0; i < 7; i++)
      shortcuts = addRecent(shortcuts, trip(`p${i}`, "x"));
    expect(shortcuts.recent).toHaveLength(MAX_RECENT);
    expect(shortcuts.recent[0]).toEqual(trip("p6", "x"));
  });

  it("ignores a trip to the same place", () => {
    expect(addRecent(NO_SHORTCUTS, trip("a", "a"))).toBe(NO_SHORTCUTS);
  });

  it("A to B and B to A are different trips", () => {
    const shortcuts = addRecent(
      addRecent(NO_SHORTCUTS, trip("a", "b")),
      trip("b", "a"),
    );
    expect(shortcuts.recent).toHaveLength(2);
  });
});

describe("removeRecent", () => {
  it("removes only that trip", () => {
    const shortcuts = addRecent(
      addRecent(NO_SHORTCUTS, trip("a", "b")),
      trip("c", "d"),
    );
    expect(removeRecent(shortcuts, trip("a", "b")).recent).toEqual([
      trip("c", "d"),
    ]);
  });
});

describe("savePlace", () => {
  it("saves a place under a name, newest first", () => {
    let shortcuts = savePlace(NO_SHORTCUTS, {
      placeId: "robinsons-south",
      label: "Home",
    });
    shortcuts = savePlace(shortcuts, { placeId: "savemore", label: "Work" });
    expect(shortcuts.saved).toEqual([
      { placeId: "savemore", label: "Work" },
      { placeId: "robinsons-south", label: "Home" },
    ]);
  });

  it("renames a place saved again", () => {
    let shortcuts = savePlace(NO_SHORTCUTS, { placeId: "nia", label: "Home" });
    shortcuts = savePlace(shortcuts, { placeId: "nia", label: "School" });
    expect(shortcuts.saved).toEqual([{ placeId: "nia", label: "School" }]);
  });

  it("moves a name to the new place, ignoring case", () => {
    let shortcuts = savePlace(NO_SHORTCUTS, { placeId: "nia", label: "Home" });
    shortcuts = savePlace(shortcuts, { placeId: "savemore", label: "home" });
    expect(shortcuts.saved).toEqual([{ placeId: "savemore", label: "home" }]);
  });

  it("saves nothing without a name", () => {
    expect(savePlace(NO_SHORTCUTS, { placeId: "nia", label: "   " })).toBe(
      NO_SHORTCUTS,
    );
  });
});

describe("cleanLabel", () => {
  it("tidies spaces and keeps 30 characters", () => {
    expect(cleanLabel("  My   home ")).toBe("My home");
    expect(cleanLabel("x".repeat(40))).toHaveLength(30);
  });
});

describe("recentPlaceIds", () => {
  it("lists each place in the trips once, newest first", () => {
    expect(
      recentPlaceIds([trip("nia", "savemore"), trip("savemore", "mikyu-mart")]),
    ).toEqual(["nia", "savemore", "mikyu-mart"]);
  });
});

describe("savedDetail", () => {
  const savemore = { name: "Savemore", routes: ["Marasbaras", "Abucay"] };

  it("shows the landmark under a name of the commuter's own", () => {
    expect(savedDetail("Home", savemore)).toBe("Savemore");
  });

  it("shows the routes when it keeps the landmark's own name", () => {
    expect(savedDetail("Savemore", savemore)).toBe("Marasbaras, Abucay");
  });
});

describe("removeSaved", () => {
  it("removes the place", () => {
    const shortcuts = savePlace(NO_SHORTCUTS, {
      placeId: "nia",
      label: "Home",
    });
    expect(removeSaved(shortcuts, "nia").saved).toEqual([]);
  });
});

describe("parseShortcuts", () => {
  it("reads back what was stored, in order", () => {
    let shortcuts = addRecent(
      addRecent(NO_SHORTCUTS, trip("a", "b")),
      trip("c", "d"),
    );
    shortcuts = savePlace(
      savePlace(shortcuts, { placeId: "nia", label: "Home" }),
      {
        placeId: "savemore",
        label: "Work",
      },
    );
    expect(parseShortcuts(JSON.stringify(shortcuts))).toEqual(shortcuts);
  });

  it("is empty for nothing stored or something unreadable", () => {
    expect(parseShortcuts(null)).toEqual(NO_SHORTCUTS);
    expect(parseShortcuts("not json")).toEqual(NO_SHORTCUTS);
    expect(parseShortcuts("42")).toEqual(NO_SHORTCUTS);
  });

  it("drops entries that aren't trips or places, and keeps at most 5 trips", () => {
    const raw = JSON.stringify({
      recent: [
        trip("a", "b"),
        { from: 3 },
        null,
        ...Array.from({ length: 6 }, (_, i) => trip(`p${i}`, "x")),
      ],
      saved: [{ placeId: "nia" }, { placeId: "nia", label: "Home" }],
    });
    const shortcuts = parseShortcuts(raw);
    expect(shortcuts.recent).toHaveLength(5);
    expect(shortcuts.recent[0]).toEqual(trip("a", "b"));
    expect(shortcuts.saved).toEqual([{ placeId: "nia", label: "Home" }]);
  });
});
