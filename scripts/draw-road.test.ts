// Runs the command as a person does, on a copy of data/ and of the street map.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { Route, RouteStop } from "../lib/schema";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "draw-road-"));
  cpSync("data", path.join(folder, "data"), { recursive: true });
  mkdirSync(path.join(folder, "public", "map"), { recursive: true });
  cpSync(
    "public/map/tacloban.pmtiles",
    path.join(folder, "public", "map", "tacloban.pmtiles"),
  );
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** Runs in the copy: the script reads the data/ of the working folder. */
const run = (...args: string[]) =>
  spawnSync(
    process.execPath,
    [
      "--experimental-transform-types",
      "--disable-warning=ExperimentalWarning",
      path.resolve("scripts/draw-road.mts"),
      ...args,
    ],
    { cwd: folder, encoding: "utf8" },
  );
const written = (file: string) =>
  readFileSync(path.join(folder, "drafts", file), "utf8");

type Drawn = {
  features: {
    properties: { name: string; km: number };
    geometry: { type: string; coordinates: number[][] };
  }[];
};

describe("pnpm data:draw-road", () => {
  it("draws route 7 within 0.5 km of an official length", () => {
    const { status, stdout, stderr } = run("7", "drafts");
    expect(stderr).toBe("");
    expect(status).toBe(0);
    expect(stdout).toContain("14.22 km");
    expect(stdout).toContain("within the 0.5 km limit");
    expect(stdout).toContain("The line has every street of the route plan");

    const drawn = JSON.parse(written("route-7-lptrp.geojson")) as Drawn;
    const line = drawn.features[0]!;
    expect(line.geometry.type).toBe("LineString");
    expect(line.properties.km).toBeGreaterThan(13.5);
    expect(line.properties.km).toBeLessThan(14.72);
    expect(line.geometry.coordinates[0]).toEqual(
      line.geometry.coordinates.at(-1),
    );
  });

  it("draws route 8 on Sabang Road on the way in and on the way back", () => {
    const { status, stdout } = run("8", "drafts");
    expect(status).toBe(0);
    expect(stdout).toMatch(
      /Sergio Osmeña Avenue[^]*Sabang Road[^]*Avenida Veteranos[^]*Quezon Boulevard[^]*Sabang Road[^]*Sergio Osmeña Avenue/,
    );
    expect(stdout).toContain("The line has every street of the route plan");
  });

  it("says when the line is over the limit, and still writes it for the check by eye", () => {
    const file = path.join(folder, "data", "routes.json");
    const routes = JSON.parse(readFileSync(file, "utf8")) as Route[];
    const route8 = routes.find(({ lptrp_no }) => lptrp_no === 8)!;
    writeFileSync(
      file,
      JSON.stringify(
        routes.map((route) =>
          route === route8
            ? { ...route, official_length_km: 8.5, circuit_km: 8 }
            : route,
        ),
      ),
    );

    const { status, stdout } = run("8", "drafts");
    expect(status).toBe(0);
    expect(stdout).toMatch(
      /km from the fare guide, the closer one: [\d.]+ km over the 0\.5 km limit/,
    );
    const url = written("route-8-lptrp-url.txt");
    const prefix = "https://geojson.io/#data=data:application/json,";
    expect(url.startsWith(prefix)).toBe(true);
    expect(decodeURIComponent(url.slice(prefix.length).trim())).toBe(
      written("route-8-lptrp.geojson"),
    );
  });

  it("stops, and writes nothing, on a route without a fare guide total", () => {
    // Route 8 as a new route has it: no total and no landmarks.
    const file = path.join(folder, "data", "routes.json");
    const routes = JSON.parse(readFileSync(file, "utf8")) as Route[];
    writeFileSync(
      file,
      JSON.stringify(
        routes.map((route) =>
          route.lptrp_no === 8 ? { ...route, circuit_km: undefined } : route,
        ),
      ),
    );
    const stopsFile = path.join(folder, "data", "route-stops.json");
    const stops = JSON.parse(readFileSync(stopsFile, "utf8")) as RouteStop[];
    writeFileSync(
      stopsFile,
      JSON.stringify(stops.filter(({ lptrp_no }) => lptrp_no !== 8)),
    );

    const { status, stdout, stderr } = run("8", "drafts");
    expect(status).toBe(1);
    expect(stdout).toBe("");
    expect(stderr).toContain(
      "Route 8 has no fare guide total in data/routes.json: add it to GUIDE_ROUTES in scripts/build-routes.mts and run pnpm data:routes first",
    );
    expect(existsSync(path.join(folder, "drafts"))).toBe(false);
  });

  it("stops on a route without street names, and without arguments", () => {
    const other = run("14", "drafts");
    expect(other.status).toBe(1);
    expect(other.stderr).toContain("Route 14 has no street names");
    expect(existsSync(path.join(folder, "drafts"))).toBe(false);

    expect(run().status).toBe(1);
    expect(run().stderr).toContain("Usage: pnpm data:draw-road");
  });
});
