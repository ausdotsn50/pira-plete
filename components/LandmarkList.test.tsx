// The search results list, rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LandmarkList } from "./LandmarkList";

const landmarks = [
  { id: "savemore", name: "SaveMore", detail: "Justice Romualdez Street" },
  { id: "sto-nino-church", name: "Santo Niño Parish" },
];
const list = (pendingId?: string) =>
  renderToStaticMarkup(
    <LandmarkList
      label="Where are you going?"
      landmarks={landmarks}
      icon={null}
      pendingId={pendingId}
      onPick={() => {}}
    />,
  );

describe("LandmarkList", () => {
  it("lights the row whose trip is opening, and only that one", () => {
    const html = list("savemore");
    expect(html.match(/bg-action-tint/g)).toHaveLength(1);
    expect(html.indexOf("bg-action-tint")).toBeLessThan(
      html.indexOf(">SaveMore<"),
    );
    expect(html.indexOf(">SaveMore<")).toBeLessThan(
      html.indexOf(">Santo Niño Parish<"),
    );
  });

  it("lights it as a rounded tile behind the row, 8px past it each side", () => {
    expect(list("savemore")).toMatch(
      /class="[^"]*before:-inset-x-2 before:inset-y-0\.75 before:-z-10 before:rounded-control before:bg-action-tint[^"]*"/,
    );
  });

  it("lights nothing while no trip is opening", () => {
    expect(list()).not.toContain("bg-action-tint");
  });
});
