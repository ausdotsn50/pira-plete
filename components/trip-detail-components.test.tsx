// The fare source line and the stop list, rendered to HTML, with the TS08
// values.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routeRepository } from "@/lib/data";
import { fare } from "@/lib/fare";
import { km } from "@/lib/types";

import { ProvenanceLine } from "./ProvenanceLine";
import { RideStops } from "./RideStops";

const periods = routeRepository.farePeriods();
const fareFor = (distance: number) => {
  const found = fare(periods, km(distance), "traditional_puj", "2026-11-02");
  if (!found) throw new Error(`no fare for ${distance} km`);
  return found;
};
// Robinsons → Savemore, 5 km.
const fiveKm = fareFor(5);
// Strip tags, so a check reads the text as a screen reader would.
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("ProvenanceLine (UC08)", () => {
  it("adds the date a scheduled rate takes effect", () => {
    const next = { ...fiveKm.period, id: "next", effective_from: "2026-12-01" };
    const html = text(
      renderToStaticMarkup(
        <ProvenanceLine period={fiveKm.period} next={next} />,
      ),
    );
    expect(html).toBe(
      "Fares follow the LTFRB traditional PUJ rate, effective 28 September 2026. New rate takes effect on 1 December 2026.",
    );
  });
});

describe("RideStops", () => {
  it("lists the stops in order and says where you board and get off", () => {
    const html = renderToStaticMarkup(
      <RideStops names={["Robinsons", "AEP Signshop", "Savemore"]} />,
    );
    expect(html).toMatch(/^<ol/);
    expect(html.match(/<li/g)).toHaveLength(3);
    expect(text(html)).toContain("Robinsons, where you board");
    expect(text(html)).toContain("Savemore, where you get off");
  });
});

describe("RideStops, a route's loop", () => {
  it("shows each stop's km, with no boarding marks", () => {
    const html = renderToStaticMarkup(
      <RideStops
        names={["NIA", "Mikyu Mart"]}
        details={["km 0", "km 1"]}
        kind="loop"
      />,
    );
    expect(text(html)).toContain("NIAkm 0");
    expect(text(html)).not.toContain("where you board");
  });
});
