// Runs the command as a person does, on a copy of data/ and guides with the
// printed rows, so it also passes where the real guides aren't there.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  airconGuide7,
  guide10,
  guide7,
  guide8,
  guide9,
  matrix7,
} from "./fare-guides.fixture";

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), "fare-check-"));
  cpSync("data", path.join(folder, "data"), { recursive: true });
  mkdirSync(path.join(folder, "sources", "fare-matrices"), { recursive: true });
  writeFileSync(
    path.join(folder, "sources", "matrix-084402-marasbaras.json"),
    JSON.stringify(matrix7),
  );
  writeFileSync(
    path.join(folder, "sources", "fare-matrices", "guides.json"),
    JSON.stringify({ guides: [guide7, airconGuide7, guide8, guide9, guide10] }),
  );
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

/** Runs in the copy: lib/data.ts reads the data/ of the working folder. */
const run = (...args: string[]) =>
  spawnSync(
    process.execPath,
    [
      "--experimental-transform-types",
      "--disable-warning=ExperimentalWarning",
      path.resolve("scripts/fare-check.mts"),
      ...args,
    ],
    { cwd: folder, encoding: "utf8" },
  );

describe("pnpm data:fares-check", () => {
  it("passes when every route agrees with its guide, and lists the trips", () => {
    const { status, stdout, stderr } = run("sources");
    expect(stderr).toBe("");
    expect(stdout).toContain("₱");
    expect(stdout).toMatch(/DZR Airport to SaveMore +8\.8 km/);
    expect(stdout).toContain("4 of 4 routes pass.");
    expect(status).toBe(0);
  });

  it("fails on a wrong km, and names the landmark", () => {
    const file = path.join(folder, "data", "route-stops.json");
    const stops = JSON.parse(readFileSync(file, "utf8")) as {
      lptrp_no: number;
      chainage_km: number;
    }[];
    stops.find(
      (stop) => stop.lptrp_no === 10 && stop.chainage_km === 2,
    )!.chainage_km = 2.5;
    writeFileSync(file, JSON.stringify(stops));

    const { status, stdout } = run("sources");
    expect(stdout).toContain(
      "Pacific Point Resort (inbound) is at km 2.5 of the route, and at km 2 by the guide",
    );
    expect(stdout).toContain("3 of 4 routes pass.");
    expect(status).toBe(1);
  });

  it("says how to run it when the sources folder is missing", () => {
    const { status, stderr } = run();
    expect(stderr).toContain("Usage: pnpm data:fares-check");
    expect(status).toBe(1);
  });
});
