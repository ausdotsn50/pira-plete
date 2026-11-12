import { describe, expect, it } from "vitest";

import type { Landmark } from "@/lib/search";

import {
  initialState,
  listFor,
  moveIndex,
  matchesFor,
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

  it("won't open an empty To before there's somewhere to board", () => {
    expect(tripSearchReducer(initialState, { type: "focusTo" })).toBe(
      initialState,
    );
  });

  describe("with where you board cleared and the destination still there", () => {
    const savemore = { id: "savemore", name: "SaveMore" };
    const nia = { id: "nia", name: "NIA" };
    const cleared = tripSearchReducer(
      { ...initialState, from: nia, to: savemore },
      { type: "clearFrom" },
    );

    it("still lets To open, to change the destination", () => {
      const opened = tripSearchReducer(cleared, { type: "focusTo" });
      expect(opened.active).toBe("to");
      expect(opened.query).toBe("SaveMore");
      expect(opened.focusField).toBe(true);
    });

    it("moves on to where you board after picking a new destination", () => {
      const picked = tripSearchReducer(
        tripSearchReducer(cleared, { type: "focusTo" }),
        { type: "pickTo", landmark: nia },
      );
      expect(picked.to).toEqual(nia);
      expect(picked.active).toBe("from");
      expect(picked.query).toBe("");
      expect(picked.focusField).toBe(true);
    });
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

describe("matchesFor", () => {
  it("shows nothing before typing", () => {
    expect(matchesFor(initialState, landmarks)).toEqual([]);
  });

  it("treats spaces alone as nothing typed", () => {
    expect(matchesFor({ ...initialState, query: "  " }, landmarks)).toEqual([]);
  });

  it("lists the landmarks matching what's typed", () => {
    const typed = { ...initialState, query: "sav" };
    expect(matchesFor(typed, landmarks)).toEqual([savemore]);
  });

  it("never offers where you board as where you're going", () => {
    const typed = { ...fromPicked, query: "rob" };
    expect(matchesFor(typed, landmarks)).toEqual([]);
  });

  it("finds a landmark by the name saved for it on this phone", () => {
    const typed = { ...initialState, query: "home" };
    const saved = [{ placeId: "robinsons-south", label: "Home" }];
    expect(matchesFor(typed, landmarks).map(({ id }) => id)).toEqual([]);
    expect(matchesFor(typed, landmarks, saved).map(({ id }) => id)).toEqual([
      "robinsons-south",
    ]);
  });

  it("never offers where you board under its saved name either", () => {
    const typed = { ...fromPicked, query: "home" };
    const saved = [{ placeId: "robinsons-south", label: "Home" }];
    expect(matchesFor(typed, landmarks, saved)).toEqual([]);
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

describe("after a trip", () => {
  it("keeps where you're going in the To field, so Back finds both", () => {
    expect(
      tripSearchReducer(fromPicked, { type: "pickTo", landmark: savemore }),
    ).toMatchObject({ from: robinsons, active: "to", query: "Savemore" });
  });
});

describe("changing a trip already chosen", () => {
  const robinsons = { id: "robinsons-south", name: "Robinsons" };
  const savemore = { id: "savemore", name: "Savemore" };
  const nia = { id: "nia", name: "NIA" };
  const back = tripSearchReducer(initialState, {
    type: "restoreTrip",
    from: robinsons,
    to: savemore,
  });

  it("comes back from a trip with both fields filled", () => {
    expect(back.from).toEqual(robinsons);
    expect(back.to).toEqual(savemore);
    expect(back.active).toBe("to");
    expect(back.query).toBe("Savemore");
  });

  it("doesn't open the phone's keyboard by itself", () => {
    expect(back.focusField).toBe(false);
  });

  it("with only one end known, keeps it and makes the other active", () => {
    const noFrom = tripSearchReducer(initialState, {
      type: "restoreTrip",
      to: savemore,
    });
    expect(noFrom.active).toBe("from");
    expect(noFrom.from).toBeUndefined();
    expect(noFrom.to).toEqual(savemore);
    const noTo = tripSearchReducer(initialState, {
      type: "restoreTrip",
      from: robinsons,
    });
    expect(noTo.active).toBe("to");
    expect(noTo.from).toEqual(robinsons);
    expect(noTo.to).toBeUndefined();
    expect(noTo.query).toBe("");
  });

  it("keeps the destination while where you board changes", () => {
    const changing = tripSearchReducer(back, { type: "focusFrom" });
    expect(changing.active).toBe("from");
    expect(changing.to).toEqual(savemore);
    const picked = tripSearchReducer(changing, {
      type: "pickFrom",
      landmark: nia,
    });
    expect(picked.from).toEqual(nia);
    expect(picked.to).toEqual(savemore);
  });

  it("drops the destination when it becomes where you board", () => {
    const changing = tripSearchReducer(back, { type: "focusFrom" });
    const picked = tripSearchReducer(changing, {
      type: "pickFrom",
      landmark: savemore,
    });
    expect(picked.to).toBeUndefined();
    expect(picked.query).toBe("");
  });

  it("lets go of the destination once its text is changed", () => {
    const typed = tripSearchReducer(back, { type: "type", query: "Save" });
    expect(typed.to).toBeUndefined();
    const cleared = tripSearchReducer(back, { type: "clearQuery" });
    expect(cleared.to).toBeUndefined();
  });

  it("shows the destination again on going back to To", () => {
    const changing = tripSearchReducer(back, { type: "focusFrom" });
    expect(tripSearchReducer(changing, { type: "focusTo" }).query).toBe(
      "Savemore",
    );
  });
});
