import { describe, expect, it } from "vitest";

import type { Landmark } from "@/lib/search";

import {
  initialState,
  listFor,
  moveIndex,
  sectionsFor,
  tripHref,
  tripSearchReducer,
  type TripSearchState,
} from "./trip-search-state";

const nia: Landmark = { id: "nia", name: "NIA" };
const robinsons: Landmark = { id: "robinsons-south", name: "Robinsons" };
const savemore: Landmark = { id: "savemore", name: "Savemore" };
const landmarks = [nia, robinsons, savemore];

const fromPicked = tripSearchReducer(initialState, {
  type: "pickFrom",
  landmark: robinsons,
});

describe("tripSearchReducer", () => {
  it("opens with From active, empty, and focus left alone", () => {
    expect(initialState).toEqual({
      active: "from",
      fromNear: false,
      query: "",
      focusField: false,
      location: "idle",
    });
  });

  it("moves on to To after picking where you board", () => {
    expect(fromPicked).toEqual({
      active: "to",
      from: robinsons,
      fromNear: false,
      query: "",
      focusField: true,
      location: "idle",
    });
  });

  it("marks From as your location when it came from Use my location", () => {
    const located = tripSearchReducer(initialState, {
      type: "located",
      landmark: nia,
    });
    expect(located).toMatchObject({ active: "to", from: nia, fromNear: true });
  });

  it("says it's finding your location, then that none is near", () => {
    const locating = tripSearchReducer(initialState, { type: "locate" });
    expect(locating).toMatchObject({ active: "from", location: "locating" });
    expect(tripSearchReducer(locating, { type: "notNear" })).toMatchObject({
      active: "from",
      location: "notNear",
    });
  });

  it("says when your location couldn't be found", () => {
    const locating = tripSearchReducer(initialState, { type: "locate" });
    expect(
      tripSearchReducer(locating, { type: "locationFailed" }),
    ).toMatchObject({ active: "from", location: "failed" });
  });

  it("clears the location message once something is picked", () => {
    const notNear = { ...initialState, location: "notNear" as const };
    expect(
      tripSearchReducer(notNear, { type: "pickFrom", landmark: nia }).location,
    ).toBe("idle");
  });

  it("goes back to From, keeping what was picked", () => {
    expect(tripSearchReducer(fromPicked, { type: "focusFrom" })).toMatchObject({
      active: "from",
      from: robinsons,
    });
  });

  it("won't open To before there's somewhere to board", () => {
    expect(tripSearchReducer(initialState, { type: "focusTo" })).toBe(
      initialState,
    );
  });

  it("keeps what's typed, without moving focus", () => {
    expect(
      tripSearchReducer(initialState, { type: "type", query: "rob" }),
    ).toEqual({ ...initialState, query: "rob" });
  });

  it("empties the field with the × or Esc, keeping the field", () => {
    const typed = { ...fromPicked, query: "sav" };
    expect(tripSearchReducer(typed, { type: "clearQuery" })).toEqual({
      ...fromPicked,
      query: "",
    });
  });

  it("starts the typing afresh after a pick or a switch of field", () => {
    const typed = { ...initialState, query: "rob" };
    expect(
      tripSearchReducer(typed, { type: "pickFrom", landmark: robinsons }).query,
    ).toBe("");
    const typedTo = { ...fromPicked, query: "sav" };
    expect(tripSearchReducer(typedTo, { type: "focusFrom" }).query).toBe("");
  });

  it("goes back to the start when the × clears where you board", () => {
    const located = tripSearchReducer(initialState, {
      type: "located",
      landmark: nia,
    });
    expect(tripSearchReducer(located, { type: "clearFrom" })).toEqual({
      ...initialState,
      focusField: true,
    });
  });
});

describe("listFor", () => {
  it("offers every landmark for From", () => {
    expect(listFor(initialState, landmarks)).toEqual(landmarks);
  });

  it("leaves out where you board when filling To", () => {
    expect(listFor(fromPicked, landmarks)).toEqual([nia, savemore]);
  });

  it("offers every landmark again when you go back to From", () => {
    const back: TripSearchState = { ...fromPicked, active: "from" };
    expect(listFor(back, landmarks)).toEqual(landmarks);
  });
});

describe("sectionsFor", () => {
  const route7 = { lptrpNo: 7, name: "Marasbaras", landmarks };

  it("lists each route's landmarks under its name before typing", () => {
    expect(sectionsFor(initialState, [route7], landmarks)).toEqual([
      { route: "Marasbaras", landmarks },
    ]);
  });

  it("leaves out where you board from each route when filling To", () => {
    expect(sectionsFor(fromPicked, [route7], landmarks)).toEqual([
      { route: "Marasbaras", landmarks: [nia, savemore] },
    ]);
  });

  it("lists only the matches, with no route, while typing", () => {
    const typed = { ...initialState, query: "sav" };
    expect(sectionsFor(typed, [route7], landmarks)).toEqual([
      { landmarks: [savemore] },
    ]);
  });

  it("never offers where you board as where you're going", () => {
    const typed = { ...fromPicked, query: "rob" };
    expect(sectionsFor(typed, [route7], landmarks)).toEqual([
      { landmarks: [] },
    ]);
  });

  it("treats spaces alone as nothing typed", () => {
    const spaces = { ...initialState, query: "  " };
    expect(sectionsFor(spaces, [route7], landmarks)[0]?.route).toBe(
      "Marasbaras",
    );
  });
});

describe("tripHref", () => {
  it("is the trip options page for the pair", () => {
    expect(tripHref(robinsons, savemore)).toBe(
      "/trip/robinsons-south/savemore",
    );
  });
});

describe("moveIndex", () => {
  it("moves down and up one option", () => {
    expect(moveIndex("ArrowDown", 2, 9)).toBe(3);
    expect(moveIndex("ArrowUp", 2, 9)).toBe(1);
  });

  it("stops at the first and last option", () => {
    expect(moveIndex("ArrowDown", 8, 9)).toBe(8);
    expect(moveIndex("ArrowUp", 0, 9)).toBe(0);
  });

  it("jumps to the ends with Home and End", () => {
    expect(moveIndex("Home", 5, 9)).toBe(0);
    expect(moveIndex("End", 0, 9)).toBe(8);
  });

  it("ignores other keys", () => {
    expect(moveIndex("a", 2, 9)).toBeUndefined();
    expect(moveIndex("Tab", 2, 9)).toBeUndefined();
  });
});
