// Runs the pin script and the route builder as a person does, on a copy of
// data/ and sources with the printed rows of the guides, so it also passes
// where the real sources aren't there. The pin script puts the pins on a line
// that is given.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { routeRepository } from "../lib/data";
import type { Place, Route } from "../lib/schema";
import {
  airconGuide7,
  guide10,
  guide7,
  guide8,
  guide9,
} from "./fare-guides.fixture";
import type { LandmarkList } from "./landmark-list.mts";
import { pointOnRoad, type Position } from "./road-point.mts";

let folder: string;
const at = (...parts: string[]) => path.join(folder, ...parts);
const read = <T>(...parts: string[]): T =>
  JSON.parse(readFileSync(at(...parts), "utf8")) as T;
const write = (value: unknown, ...parts: string[]) =>
  writeFileSync(at(...parts), `${JSON.stringify(value, null, 2)}\n`);

type Pins = {
  features: {
    properties: { id: string };
    geometry: { coordinates: number[] };
  }[];
};
const pinFile = (places: readonly Place[]) => ({
  type: "FeatureCollection",
  features: places.map(({ id, coords }) => ({
    type: "Feature",
    properties: { id },
    geometry: { type: "Point", coordinates: [coords!.lng, coords!.lat] },
  })),
});

const routes = routeRepository.listRoutes({ includeIncomplete: true });
const places = routeRepository.places();
/** The places of a route whose pin comes from there: "manual" or "draft". */
const pinned = (lptrpNo: number, source: string) => {
  const route = routes.find(({ lptrp_no }) => lptrp_no === lptrpNo)!;
  const ids = routeRepository.routeStops(route).map(({ place_id }) => place_id);
  return places.filter(
    ({ id, coords }) => ids.includes(id) && coords?.source === source,
  );
};

const TRANSCRIBED = "LPTRP transcription: ";
/** A route as the route plan file has it, from the one in data/. */
const planned = (route: Route) => ({
  lptrp_no: route.lptrp_no,
  id: `r${String(route.lptrp_no).padStart(2, "0")}-${route.slug}`,
  name: route.name,
  mode: route.lptrp_mode,
  authorized_units: route.authorized_units,
  official_length_km: route.official_length_km,
  sequence: route.street_sequence.map((name) => ({ name })),
  flags: route.flags
    .filter((flag) => flag.startsWith(TRANSCRIBED))
    .map((flag) => flag.slice(TRANSCRIBED.length)),
});

/** Route 7's pins, each with a source made up for the test. */
const acceptedOn7 = (): LandmarkList => ({
  lptrp_no: 7,
  landmarks: pinned(7, "manual").map(({ id, name }) => ({
    id,
    name,
    state: "accepted",
    sources: [{ kind: "visit" }],
  })),
});
/** Route 8's own pins: the ones it does not share with route 7. */
const own8 = () => {
  const on7 = new Set(pinned(7, "manual").map(({ id }) => id));
  return pinned(8, "manual").filter(({ id }) => !on7.has(id));
};
/** Route 8's pins, each with a source made up for the test, and Quezon Blvd not found. */
const acceptedOn8 = (): LandmarkList => ({
  lptrp_no: 8,
  landmarks: [
    ...own8().map(({ id, name }) => ({
      id,
      name,
      state: "accepted" as const,
      sources: [{ kind: "visit" as const }],
    })),
    {
      id: "quezon-blvd",
      name: "Quezon Blvd",
      state: "not found",
      date: "2026-12-24",
      searched: ["OpenStreetMap"],
    },
  ],
});
const TEA_CUP_NOT_FOUND: LandmarkList = {
  lptrp_no: 10,
  landmarks: [
    {
      id: "tea-cup-cafe",
      name: "Tea Cup Café",
      state: "not found",
      date: "2026-12-21",
      searched: ["OpenStreetMap", "Mapillary"],
    },
  ],
};

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "landmarks-"));
  cpSync("data", at("data"), { recursive: true });
  mkdirSync(at("sources", "fare-matrices"), { recursive: true });
  mkdirSync(at("drafts"));
  write(
    { routes: routes.map(planned) },
    "sources",
    "lptrp-2024-035-routes.json",
  );
  write(
    {
      guides: [
        { ...guide7, file: "traditional", page: 1 },
        { ...airconGuide7, file: "modern", page: 18 },
        { ...guide8, file: "traditional", page: 3 },
        // The aircon guide of route 8 prints the same landmarks and km.
        {
          ...guide8,
          plate: "GAT7378",
          vehicle_class: "aircon_modern_puj",
          file: "modern",
          page: 9,
        },
        { ...guide9, file: "traditional", page: 26 },
        { ...guide10, file: "traditional", page: 22 },
      ].map((guide) => ({
        ...guide,
        case_no: routes
          .find(({ lptrp_no }) => lptrp_no === guide.lptrp_no)!
          .fare_guides.find(({ plate }) => plate === guide.plate)!.case_no,
      })),
    },
    "sources",
    "fare-matrices",
    "guides.json",
  );
  write(pinFile(pinned(7, "manual")), "sources", "route-7-pins.geojson");
  write(pinFile(own8()), "sources", "route-8-pins.geojson");
  write(pinFile(pinned(10, "draft")), "sources", "route-10-pins.draft.geojson");
  write(acceptedOn7(), "sources", "route-7-landmarks.json");
  write(acceptedOn8(), "sources", "route-8-landmarks.json");
  // The line that the pin script puts the drafts on.
  write(
    {
      type: "FeatureCollection",
      features: [read("data", "lines", "10.geojson")],
    },
    "drafts",
    "route-10-lptrp.geojson",
  );
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** Runs in the copy: both scripts use the data/ of the working folder. */
const run = (script: string, ...args: string[]) =>
  spawnSync(process.execPath, [path.resolve("scripts", script), ...args], {
    cwd: folder,
    encoding: "utf8",
  });
const build = () => run("build-routes.mts", "sources");
const draftPins = () => run("draft-pins.mts", "10", "sources", "drafts");

const DATA_FILES = ["routes.json", "places.json", "route-stops.json"];
const dataFiles = (root: string) =>
  DATA_FILES.map((file) => readFileSync(path.join(root, "data", file), "utf8"));

describe("pnpm data:routes", () => {
  it("writes the same data/ as before when every accepted pin has a source", () => {
    const { status, stderr } = build();
    expect(stderr).toBe("");
    expect(status).toBe(0);
    expect(dataFiles(folder)).toEqual(dataFiles("."));
  });

  it("stops, and writes nothing, on a pin without a source or with only Google Maps", () => {
    const list = acceptedOn7();
    list.landmarks = list.landmarks.map((entry) => {
      if (entry.state !== "accepted") return entry;
      if (entry.id === "nia") return { ...entry, sources: [] };
      if (entry.id === "savemore")
        return {
          ...entry,
          sources: [{ kind: "Google Maps", note: "search result" }],
        };
      return entry;
    });
    write(list, "sources", "route-7-landmarks.json");
    writeFileSync(at("data", "places.json"), "untouched");

    const { status, stderr } = build();
    expect(status).toBe(1);
    expect(stderr).toContain("Nothing written. 2 problem(s)");
    expect(stderr).toContain('"nia" has an accepted pin without a source');
    expect(stderr).toContain(
      '"savemore" has an accepted pin whose only source is Google Maps',
    );
    expect(readFileSync(at("data", "places.json"), "utf8")).toBe("untouched");
  });

  it("stops, and writes nothing, when another guide of the route gives a landmark other km", () => {
    type Guides = { guides: (typeof airconGuide7 & { page: number })[] };
    const sources = read<Guides>("sources", "fare-matrices", "guides.json");
    const aircon = sources.guides.find(({ plate }) => plate === "HAG4664")!;
    // Mikyu Mart at km 1.5 from NIA, not km 1.
    aircon.directions[1]!.rows[1]!.km = 1.5;
    write(sources, "sources", "fare-matrices", "guides.json");
    writeFileSync(at("data", "routes.json"), "untouched");

    const { status, stderr } = build();
    expect(status).toBe(1);
    expect(stderr).toContain(
      "route 7: guide HAG4664 (aircon_modern_puj) differs from guide HVU429: it has mikyu-mart at km 1.5 (inbound), and not mikyu-mart at km 1 (inbound). A person decides which the route takes.",
    );
    expect(readFileSync(at("data", "routes.json"), "utf8")).toBe("untouched");
  });

  it("leaves out the old draft pin of a not found landmark, and keeps its name and km", () => {
    write(TEA_CUP_NOT_FOUND, "sources", "route-10-landmarks.json");
    const { status, stdout } = build();
    expect(status).toBe(0);
    expect(stdout).toContain("not found: tea-cup-cafe");
    expect(
      read<Place[]>("data", "places.json").find(
        ({ id }) => id === "tea-cup-cafe",
      ),
    ).toEqual({ id: "tea-cup-cafe", name: "Tea Cup Café", names_seen: [] });
    expect(readFileSync(at("data", "route-stops.json"), "utf8")).toBe(
      readFileSync("data/route-stops.json", "utf8"),
    );
  });

  it("writes no source note into data/", () => {
    const list = acceptedOn7();
    list.landmarks = list.landmarks.map((entry) =>
      entry.state === "accepted"
        ? { ...entry, sources: [{ kind: "local page", note: "a secret note" }] }
        : entry,
    );
    write(list, "sources", "route-7-landmarks.json");
    expect(build().status).toBe(0);
    expect(dataFiles(folder)).toEqual(dataFiles("."));
  });

  it("stops when a terminal is not found", () => {
    write(
      {
        lptrp_no: 10,
        landmarks: [
          {
            ...TEA_CUP_NOT_FOUND.landmarks[0],
            id: "dzr-airport",
            name: "DZR Airport",
          },
        ],
      },
      "sources",
      "route-10-landmarks.json",
    );
    const { status, stderr } = build();
    expect(status).toBe(1);
    expect(stderr).toContain(
      'route 10: the terminal "dzr-airport" can\'t be not found',
    );
  });
});

describe("pnpm data:draft-pins", () => {
  const drafted = () =>
    read<Pins>("sources", "route-10-pins.draft.geojson").features.map(
      ({ properties }) => properties.id,
    );
  const list = () => read<LandmarkList>("sources", "route-10-landmarks.json");

  it("drafts Tea Cup Café, and adds each draft to the landmark list", () => {
    const { status, stderr } = draftPins();
    expect(stderr).not.toContain("Error");
    expect(status).toBe(0);
    expect(drafted()).toContain("tea-cup-cafe");
    expect(list().lptrp_no).toBe(10);
    expect(list().landmarks.map(({ id }) => id)).toEqual(drafted());
    expect(new Set(list().landmarks.map(({ state }) => state))).toEqual(
      new Set(["draft"]),
    );
  });

  it("brings back no draft for a not found landmark, twice in a row", () => {
    write(TEA_CUP_NOT_FOUND, "sources", "route-10-landmarks.json");
    expect(
      read<Pins>("sources", "route-10-pins.draft.geojson").features.some(
        ({ properties }) => properties.id === "tea-cup-cafe",
      ),
    ).toBe(true);

    for (const time of [1, 2]) {
      expect([time, draftPins().status]).toEqual([time, 0]);
      expect(drafted()).toHaveLength(12);
      expect(drafted()).not.toContain("tea-cup-cafe");
      expect(list().landmarks[0]).toEqual(TEA_CUP_NOT_FOUND.landmarks[0]);
      expect(list().landmarks).toHaveLength(13);
    }
  });

  it("puts each draft on the road, also one from an OpenStreetMap place (ADR 0024)", () => {
    expect(draftPins().status).toBe(0);
    const road = read<{
      features: { geometry: { coordinates: Position[] } }[];
    }>("drafts", "route-10-lptrp.geojson").features[0]!.geometry.coordinates;
    const pins = read<{
      features: {
        properties: { id: string; how: string };
        geometry: { coordinates: Position };
      }[];
    }>("sources", "route-10-pins.draft.geojson").features;
    const offRoadMetres = pins.map(({ properties, geometry }) => [
      properties.id,
      Math.round(pointOnRoad(road, geometry.coordinates).offKm * 1000),
    ]);
    expect(offRoadMetres).toEqual(
      pins.map(({ properties }) => [properties.id, 0]),
    );
    const shell = pins.find(
      ({ properties }) => properties.id === "shell-gas-station-burayan",
    )!;
    expect(shell.properties.how).toMatch(
      /^OpenStreetMap Shell .*, the pin on the road \d+ m from it$/,
    );
    expect(shell.geometry.coordinates).not.toEqual([125.01329, 11.21075]);
  });

  it("drafts no pin from an OpenStreetMap hint for a not found landmark", () => {
    const shell = {
      ...TEA_CUP_NOT_FOUND.landmarks[0]!,
      id: "shell-gas-station-burayan",
      name: "Shell Gas Station (Burayan)",
    };
    write(
      { lptrp_no: 10, landmarks: [shell] },
      "sources",
      "route-10-landmarks.json",
    );
    expect(draftPins().status).toBe(0);
    expect(drafted()).not.toContain("shell-gas-station-burayan");
  });

  it("doesn't rewrite the list when it has nothing to add", () => {
    expect(draftPins().status).toBe(0);
    const compact = JSON.stringify(list());
    writeFileSync(at("sources", "route-10-landmarks.json"), compact);
    expect(draftPins().status).toBe(0);
    expect(readFileSync(at("sources", "route-10-landmarks.json"), "utf8")).toBe(
      compact,
    );
  });

  it("stops when the road is not drawn yet, and writes nothing", () => {
    const pinsBefore = readFileSync(
      at("sources", "route-10-pins.draft.geojson"),
      "utf8",
    );
    rmSync(at("drafts", "route-10-lptrp.geojson"));
    const { status, stderr } = draftPins();
    expect(status).toBe(1);
    expect(stderr).toContain(
      "Route 10 has no road yet: drafts/route-10-lptrp.geojson does not exist. Draw it first with pnpm data:draw-road 10 drafts",
    );
    expect(
      readFileSync(at("sources", "route-10-pins.draft.geojson"), "utf8"),
    ).toBe(pinsBefore);
    expect(existsSync(at("sources", "route-10-landmarks.json"))).toBe(false);
    expect(readdirSync(at("drafts"))).toEqual([]);
  });

  it("stops before it writes anything when the terminal is not found", () => {
    write(
      {
        lptrp_no: 10,
        landmarks: [
          {
            ...TEA_CUP_NOT_FOUND.landmarks[0],
            id: "dzr-airport",
            name: "DZR Airport",
          },
        ],
      },
      "sources",
      "route-10-landmarks.json",
    );
    const { status, stderr } = draftPins();
    expect(status).toBe(1);
    expect(stderr).toContain("Park the route.");
    expect(existsSync(at("drafts", "route-10-review.geojson"))).toBe(false);
  });
});
