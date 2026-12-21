// A comment that cites a decision must cite one the reader can open: every
// "ADR" or "decision" number in the code needs its file in docs/adr/.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const FOLDERS = ["app", "components", "lib", "scripts"];
const TEXT_FILE = /\.(tsx?|mts|mjs|css|md)$/;

/** The decision numbers a text cites, also in a list or across two lines. */
function citedDecisions(text: string): string[] {
  const oneLine = text.replace(/\s*\n\s*(?:\/\/+|\*(?!\/)|#+)?\s*/g, " ");
  const citations = oneLine.matchAll(
    /\b(?:ADRs?|decisions?)[\s-]+(0\d{3}(?:(?:,| and| to|, and) 0\d{3})*)/gi,
  );
  return [...citations].flatMap(([, list = ""]) => list.match(/0\d{3}/g) ?? []);
}

const published = new Set(
  readdirSync("docs/adr").map((file) => file.slice(0, 4)),
);

describe("decisions cited in comments", () => {
  // The numbers are joined on, so this file doesn't cite them itself.
  it.each([
    ["ADR " + "0017", ["0017"]],
    ["(decision " + "0002)", ["0002"]],
    ["decisions " + "0002 and 0004", ["0002", "0004"]],
    ["on a card (decision\n// " + "0012)", ["0012"]],
    ["on a card (decision\n * " + "0012)", ["0012"]],
    ["a decision from 2026", []],
  ])("finds the numbers in %j", (text, numbers) => {
    expect(citedDecisions(text)).toEqual(numbers);
  });

  it("are all in docs/adr/", () => {
    const missing = FOLDERS.flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" })
        .filter((file) => TEXT_FILE.test(file))
        .map((file) => path.join(folder, file))
        .flatMap((file) =>
          citedDecisions(readFileSync(file, "utf8"))
            .filter((number) => !published.has(number))
            .map((number) => `${file} cites ${number}`),
        ),
    );
    expect(missing).toEqual([]);
  });
});
