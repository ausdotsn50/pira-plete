// The landmark list of a route: what happened to each of its landmarks (ADR
// 0018; docs/route-data-sop.md, steps 3 and 4). One local working file per
// route in the sources folder, route-<n>-landmarks.json. The pin script adds
// drafts to it, a person writes the results, and the route builder checks the
// pins against it. Nothing in it goes into data/ or the app.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as z from "zod";

/** Sources that say enough on their own: only the person can check them. */
const FIRST_HAND = ["visit", "local knowledge"];

const SourceSchema = z.strictObject({
  kind: z.enum([
    "OpenStreetMap",
    "street photo",
    "local page",
    "visit",
    "local knowledge",
    "Google Maps",
  ]),
  /** What to look up: an OpenStreetMap ID, an address of a page or a photo. */
  note: z.string().min(1).optional(),
});

const landmark = { id: z.string().min(1), name: z.string().min(1) };
const LandmarkListSchema = z.strictObject({
  lptrp_no: z.int(),
  landmarks: z.array(
    z.discriminatedUnion("state", [
      z.strictObject({ ...landmark, state: z.literal("draft") }),
      z.strictObject({
        ...landmark,
        state: z.literal("accepted"),
        // Empty while nobody has said where the pin comes from. The route
        // builder stops on it.
        sources: z.array(SourceSchema),
      }),
      z.strictObject({
        ...landmark,
        state: z.literal("not found"),
        date: z.iso.date(),
        searched: z.array(z.string().min(1)).min(1),
      }),
    ]),
  ),
});

export type LandmarkList = z.infer<typeof LandmarkListSchema>;
type Source = z.infer<typeof SourceSchema>;

/** Reads one list. `list` is missing when the file doesn't have its shape. */
export function parseLandmarkList(
  json: unknown,
  file: string,
): { list?: LandmarkList; problems: string[] } {
  const result = LandmarkListSchema.safeParse(json);
  if (!result.success) {
    return {
      problems: result.error.issues.map(
        (issue) => `${file}: ${z.core.toDotPath(issue.path)}: ${issue.message}`,
      ),
    };
  }
  // The file's own object, so writing it back keeps its order of keys.
  const list = json as LandmarkList;
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const entry of list.landmarks) {
    if (seen.has(entry.id)) {
      problems.push(`${file}: "${entry.id}" is listed twice`);
    }
    seen.add(entry.id);
    if (entry.state !== "accepted") continue;
    for (const { kind, note } of entry.sources) {
      if (note === undefined && !FIRST_HAND.includes(kind)) {
        problems.push(
          `${file}: "${entry.id}" names ${kind} as a source without a note`,
        );
      }
    }
  }
  return { list, problems };
}

export const landmarkListFile = (lptrpNo: number) =>
  `route-${lptrpNo}-landmarks.json`;

/** Every landmark list in the sources folder, by route number. */
export function readLandmarkLists(folder: string): {
  lists: LandmarkList[];
  problems: string[];
} {
  const lists: LandmarkList[] = [];
  const problems: string[] = [];
  for (let lptrpNo = 1; lptrpNo <= 20; lptrpNo++) {
    const file = landmarkListFile(lptrpNo);
    if (!existsSync(path.join(folder, file))) continue;
    const json: unknown = JSON.parse(
      readFileSync(path.join(folder, file), "utf8"),
    );
    const parsed = parseLandmarkList(json, file);
    problems.push(...parsed.problems);
    if (!parsed.list) continue;
    if (parsed.list.lptrp_no !== lptrpNo) {
      problems.push(`${file} is for route ${parsed.list.lptrp_no}`);
    }
    lists.push(parsed.list);
  }
  return { lists, problems };
}

/** What happened to a landmark, over the lists of all its routes. */
type Result = { state: Entry["state"]; sources: Source[] };
type Entry = LandmarkList["landmarks"][number];

/**
 * One result per landmark. A landmark that several routes share is one place
 * with one pin, so a result in one list counts for every route.
 */
export function landmarkResults(lists: readonly LandmarkList[]): {
  results: Map<string, Result>;
  problems: string[];
} {
  const results = new Map<string, Result>();
  const problems: string[] = [];
  for (const entry of lists.flatMap((list) => list.landmarks)) {
    const sources = entry.state === "accepted" ? entry.sources : [];
    const known = results.get(entry.id);
    if (!known || known.state === "draft") {
      results.set(entry.id, { state: entry.state, sources: [...sources] });
    } else if (entry.state === known.state) {
      known.sources.push(...sources);
    } else if (entry.state !== "draft") {
      problems.push(
        `"${entry.id}" is accepted in one landmark list and not found in another`,
      );
    }
  }
  return { results, problems };
}

/** What a route's fare guide says about its landmarks, by place ID. */
export type RouteLandmarks = {
  lptrp_no: number;
  /** At km 0. */
  terminal: string;
  downtownEnd: string;
  landmarks: readonly string[];
};

/**
 * What is wrong with the lists for one route, apart from its pins. `results`
 * are the landmarkResults of the same lists.
 */
export function listProblems(
  { lptrp_no, terminal, downtownEnd, landmarks }: RouteLandmarks,
  lists: readonly LandmarkList[],
  results: ReadonlyMap<string, Result>,
): string[] {
  const problems: string[] = [];
  const own = lists.find((list) => list.lptrp_no === lptrp_no);
  for (const { id } of own?.landmarks ?? []) {
    if (!landmarks.includes(id)) {
      problems.push(
        `${landmarkListFile(lptrp_no)}: "${id}" is not a landmark of route ${lptrp_no}`,
      );
    }
  }
  // The route line depends on both ends.
  for (const [end, id] of [
    ["terminal", terminal],
    ["downtown end", downtownEnd],
  ] as const) {
    if (results.get(id)?.state === "not found") {
      problems.push(
        `route ${lptrp_no}: the ${end} "${id}" can't be not found. Park the route.`,
      );
    }
  }
  return problems;
}

/** Google Maps, also when it is written as a photo or a page. */
const isGoogleMaps = ({ kind, note = "" }: Source) =>
  kind === "Google Maps" ||
  (!FIRST_HAND.includes(kind) && /google|goo\.gl/i.test(note));

/**
 * What stops the pins from going into data/, by place ID. A pin is "manual"
 * when a person placed or accepted it.
 */
export function pinProblems(
  pins: ReadonlyMap<string, "manual" | "draft" | undefined>,
  results: ReadonlyMap<string, Result>,
): string[] {
  return [...pins].flatMap(([id, pin]) => {
    const result = results.get(id);
    if (pin !== "manual") {
      return result?.state === "accepted"
        ? [
            `"${id}" is accepted in the landmark list, but it has no accepted pin`,
          ]
        : [];
    }
    if (result?.state === "not found") {
      return [
        `"${id}" is not found in the landmark list, but it has an accepted pin`,
      ];
    }
    if (result?.state !== "accepted") {
      return [
        `"${id}" has an accepted pin, but no landmark list accepts it with its source`,
      ];
    }
    if (result.sources.length === 0) {
      return [`"${id}" has an accepted pin without a source`];
    }
    if (result.sources.every(isGoogleMaps)) {
      return [`"${id}" has an accepted pin whose only source is Google Maps`];
    }
    return [];
  });
}

/** The list with a draft entry for each landmark that it doesn't have yet. */
export function withDrafts(
  list: LandmarkList,
  landmarks: readonly { id: string; name: string }[],
): LandmarkList {
  const listed = new Set(list.landmarks.map(({ id }) => id));
  return {
    ...list,
    landmarks: [
      ...list.landmarks,
      ...landmarks
        .filter(({ id }) => !listed.has(id))
        .map(({ id, name }) => ({ id, name, state: "draft" as const })),
    ],
  };
}
