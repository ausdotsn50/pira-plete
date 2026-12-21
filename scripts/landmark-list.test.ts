// The landmark list of a route: what a person or a script may write in it,
// which landmarks it leaves to draft, and which pins it allows.
import { describe, expect, it } from "vitest";

import {
  landmarkResults,
  listProblems,
  parseLandmarkList,
  pinProblems,
  withDrafts,
  type LandmarkList,
} from "./landmark-list.mts";

type Entry = LandmarkList["landmarks"][number];
const draft = (id: string): Entry => ({ id, name: id, state: "draft" });
const accepted = (
  id: string,
  ...sources: Extract<Entry, { state: "accepted" }>["sources"]
): Entry => ({ id, name: id, state: "accepted", sources });
const notFound = (id: string): Entry => ({
  id,
  name: id,
  state: "not found",
  date: "2026-12-21",
  searched: ["OpenStreetMap"],
});
const listOf = (lptrp_no: number, ...landmarks: Entry[]): LandmarkList => ({
  lptrp_no,
  landmarks,
});

describe("parseLandmarkList", () => {
  const FILE = "route-10-landmarks.json";
  const problemsOf = (landmark: object) =>
    parseLandmarkList({ lptrp_no: 10, landmarks: [landmark] }, FILE).problems;

  it("takes a draft, an accepted and a not found landmark", () => {
    const list = {
      lptrp_no: 10,
      landmarks: [
        { id: "old-terminal", name: "Old Terminal", state: "draft" },
        {
          id: "police-station",
          name: "Police Station",
          state: "accepted",
          sources: [{ kind: "OpenStreetMap", note: "way/245305859" }],
        },
        {
          id: "tea-cup-cafe",
          name: "Tea Cup Café",
          state: "not found",
          date: "2026-12-21",
          searched: ["OpenStreetMap", "Mapillary"],
        },
      ],
    };
    expect(parseLandmarkList(list, FILE)).toEqual({ list, problems: [] });
  });

  it("needs the date and the places searched for a not found landmark", () => {
    const cafe = {
      id: "tea-cup-cafe",
      name: "Tea Cup Café",
      state: "not found",
    };
    expect(problemsOf({ ...cafe, searched: ["OpenStreetMap"] })[0]).toContain(
      "landmarks[0].date",
    );
    expect(problemsOf({ ...cafe, date: "2026-12-21" })[0]).toContain(
      "landmarks[0].searched",
    );
    expect(
      problemsOf({ ...cafe, date: "2026-12-21", searched: [] })[0],
    ).toContain("landmarks[0].searched");
  });

  it("refuses a word it doesn't know, so a slip never passes as a result", () => {
    const pin = { id: "old-terminal", name: "Old Terminal" };
    expect(problemsOf({ ...pin, state: "notfound" })).toHaveLength(1);
    expect(
      problemsOf({ ...pin, state: "accepted", sources: [], source: "visit" }),
    ).toHaveLength(1);
    expect(
      problemsOf({ ...pin, state: "accepted", sources: [{ kind: "a guess" }] }),
    ).toHaveLength(1);
  });

  it("needs a note for each source that a person can look up", () => {
    const pin = { id: "old-terminal", name: "Old Terminal", state: "accepted" };
    expect(problemsOf({ ...pin, sources: [{ kind: "visit" }] })).toEqual([]);
    expect(
      problemsOf({ ...pin, sources: [{ kind: "OpenStreetMap" }] }),
    ).toEqual([
      'route-10-landmarks.json: "old-terminal" names OpenStreetMap as a source without a note',
    ]);
  });

  it("refuses a landmark that is listed twice", () => {
    const pin = { id: "old-terminal", name: "Old Terminal", state: "draft" };
    expect(
      parseLandmarkList({ lptrp_no: 10, landmarks: [pin, pin] }, FILE).problems,
    ).toEqual(['route-10-landmarks.json: "old-terminal" is listed twice']);
  });
});

describe("landmarkResults", () => {
  it("gives a landmark that several routes share one result", () => {
    const { results, problems } = landmarkResults([
      listOf(7, accepted("savemore", { kind: "visit" })),
      listOf(10, draft("savemore"), notFound("tea-cup-cafe")),
      listOf(12, draft("tea-cup-cafe")),
    ]);
    expect(results.get("savemore")?.state).toBe("accepted");
    expect(results.get("tea-cup-cafe")?.state).toBe("not found");
    expect(problems).toEqual([]);
  });

  it("finds two lists that disagree", () => {
    expect(
      landmarkResults([
        listOf(7, accepted("savemore", { kind: "visit" })),
        listOf(10, notFound("savemore")),
      ]).problems,
    ).toEqual([
      '"savemore" is accepted in one landmark list and not found in another',
    ]);
  });
});

describe("listProblems", () => {
  const route10 = {
    lptrp_no: 10,
    terminal: "dzr-airport",
    downtownEnd: "savemore",
    landmarks: ["dzr-airport", "tea-cup-cafe", "savemore"],
  };
  const problemsOf = (...lists: LandmarkList[]) =>
    listProblems(route10, lists, landmarkResults(lists).results);

  it("lets a landmark between the ends be not found", () => {
    expect(problemsOf(listOf(10, notFound("tea-cup-cafe")))).toEqual([]);
  });

  it("stops when the terminal or the downtown end is not found, in any list", () => {
    expect(
      problemsOf(
        listOf(10, notFound("dzr-airport")),
        listOf(11, notFound("savemore")),
      ),
    ).toEqual([
      'route 10: the terminal "dzr-airport" can\'t be not found. Park the route.',
      'route 10: the downtown end "savemore" can\'t be not found. Park the route.',
    ]);
  });

  it("finds a landmark that the route's fare guide doesn't have", () => {
    expect(
      problemsOf(listOf(10, notFound("tea-cup")), listOf(11, draft("tagpuro"))),
    ).toEqual([
      'route-10-landmarks.json: "tea-cup" is not a landmark of route 10',
    ]);
  });
});

describe("pinProblems", () => {
  /** The problems of one place, with this entry in a list and this pin. */
  const problemsOf = (entry?: Entry, pin?: "manual" | "draft") =>
    pinProblems(
      new Map([["old-terminal", pin]]),
      landmarkResults(entry ? [listOf(10, entry)] : []).results,
    );
  const OSM = { kind: "OpenStreetMap", note: "way/1, 20 m away" } as const;
  const GOOGLE = { kind: "Google Maps", note: "search result" } as const;

  it("lets an accepted pin with a source through", () => {
    expect(problemsOf(accepted("old-terminal", OSM), "manual")).toEqual([]);
    expect(
      problemsOf(accepted("old-terminal", { kind: "visit" }), "manual"),
    ).toEqual([]);
  });

  it("stops an accepted pin without a source", () => {
    expect(problemsOf(accepted("old-terminal"), "manual")).toEqual([
      '"old-terminal" has an accepted pin without a source',
    ]);
  });

  it("stops an accepted pin that no list accepts", () => {
    const problem = [
      '"old-terminal" has an accepted pin, but no landmark list accepts it with its source',
    ];
    expect(problemsOf(undefined, "manual")).toEqual(problem);
    expect(problemsOf(draft("old-terminal"), "manual")).toEqual(problem);
  });

  it("stops a pin whose only source is Google Maps", () => {
    const problem = [
      '"old-terminal" has an accepted pin whose only source is Google Maps',
    ];
    expect(problemsOf(accepted("old-terminal", GOOGLE), "manual")).toEqual(
      problem,
    );
    expect(
      problemsOf(
        accepted("old-terminal", {
          kind: "street photo",
          note: "https://www.google.com/maps/@11.2,125.0,3a",
        }),
        "manual",
      ),
    ).toEqual(problem);
    expect(
      problemsOf(
        accepted("old-terminal", {
          kind: "local page",
          note: "https://maps.app.goo.gl/abc",
        }),
        "manual",
      ),
    ).toEqual(problem);
  });

  it("lets Google Maps stand next to another source", () => {
    expect(problemsOf(accepted("old-terminal", GOOGLE, OSM), "manual")).toEqual(
      [],
    );
  });

  it("lets a not found landmark have no pin, or a draft that is left over", () => {
    expect(problemsOf(notFound("old-terminal"))).toEqual([]);
    expect(problemsOf(notFound("old-terminal"), "draft")).toEqual([]);
  });

  it("stops a not found landmark that has an accepted pin", () => {
    expect(problemsOf(notFound("old-terminal"), "manual")).toEqual([
      '"old-terminal" is not found in the landmark list, but it has an accepted pin',
    ]);
  });

  it("stops an accepted landmark whose pin is missing or still a draft", () => {
    const problem = [
      '"old-terminal" is accepted in the landmark list, but it has no accepted pin',
    ];
    expect(problemsOf(accepted("old-terminal", OSM))).toEqual(problem);
    expect(problemsOf(accepted("old-terminal", OSM), "draft")).toEqual(problem);
  });

  it("leaves a draft pin alone, with or without an entry", () => {
    expect(problemsOf(undefined, "draft")).toEqual([]);
    expect(problemsOf(draft("old-terminal"), "draft")).toEqual([]);
  });
});

describe("withDrafts", () => {
  it("adds the landmarks that no entry has, and changes nothing else", () => {
    const list = listOf(
      10,
      accepted("police-station"),
      notFound("tea-cup-cafe"),
    );
    const before = structuredClone(list);
    const added = withDrafts(list, [
      { id: "police-station", name: "Police Station" },
      { id: "tea-cup-cafe", name: "Tea Cup Café" },
      { id: "old-terminal", name: "Old Terminal" },
    ]);
    expect(added.landmarks).toEqual([
      ...before.landmarks,
      { id: "old-terminal", name: "Old Terminal", state: "draft" },
    ]);
    expect(list).toEqual(before);
  });
});
