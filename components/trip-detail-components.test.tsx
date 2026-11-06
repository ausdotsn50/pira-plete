// The trip details pieces (H05, H11): the Fare and Info tabs, rendered to
// HTML, with the TS02 to TS04, TS08 and TS10 values.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routeRepository } from "@/lib/data";
import { earlierPeriod, fare } from "@/lib/fare";
import { km } from "@/lib/types";

import { DiscountNote } from "./DiscountNote";
import { FareBasis } from "./FareBasis";
import { FareDisplay } from "./FareDisplay";
import { PayBox } from "./PayBox";
import { ProvenanceLine } from "./ProvenanceLine";
import { RideStops } from "./RideStops";

const periods = routeRepository.farePeriods();
const fareFor = (distance: number) => {
  const found = fare(periods, km(distance), "traditional_puj", "2026-11-02");
  if (!found) throw new Error(`no fare for ${distance} km`);
  return found;
};
// Robinsons → Savemore, 5 km; NIA → Robinsons, 2 km.
const fiveKm = fareFor(5);
const twoKm = fareFor(2);
// Strip tags, so a check reads the text as a screen reader would.
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("FareDisplay (UC02, UC04)", () => {
  it("shows ₱16.00 regular and ₱12.75 student / senior / PWD for 5 km", () => {
    const html = text(renderToStaticMarkup(<FareDisplay fare={fiveKm} />));
    expect(html).toContain("₱16.00regular");
    expect(html).toContain("₱12.75student / senior / PWD");
  });

  it("shows ₱14.00 and ₱11.25 for 2 km", () => {
    const html = text(renderToStaticMarkup(<FareDisplay fare={twoKm} />));
    expect(html).toContain("₱14.00");
    expect(html).toContain("₱11.25");
  });
});

describe("PayBox (UC10)", () => {
  it("rounds ₱16.00 and ₱12.75 to ₱16 and ₱13", () => {
    const html = text(
      renderToStaticMarkup(
        <PayBox regular={fiveKm.regular} discounted={fiveKm.discounted} />,
      ),
    );
    expect(html).toBe(
      "Have ₱16 ready for regular, ₱13 for student / senior / PWD",
    );
  });

  it("rounds ₱14.00 and ₱11.25 to ₱14 and ₱11", () => {
    const html = text(
      renderToStaticMarkup(
        <PayBox regular={twoKm.regular} discounted={twoKm.discounted} />,
      ),
    );
    expect(html).toBe(
      "Have ₱14 ready for regular, ₱11 for student / senior / PWD",
    );
  });
});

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

describe("FareBasis (UC03, TS03)", () => {
  const html = text(
    renderToStaticMarkup(
      <FareBasis
        fare={fiveKm}
        rideKm={5}
        earlier={earlierPeriod(periods, fiveKm.period)}
      />,
    ),
  );

  it("names the km and where they come from", () => {
    expect(html).toContain("5 km, from the route’s LTFRB fare-landmark matrix");
  });

  it("shows the fare table row used", () => {
    expect(html).toContain("5 km: ₱16.00 regular, ₱12.75 discounted");
  });

  it("names the fare guide and its date", () => {
    expect(html).toContain(
      "LTFRB traditional PUJ fare guide, effective 28 September 2026",
    );
  });

  it("names the earlier guide and when it stopped", () => {
    expect(html).toContain(
      "Earlier rate: the LTFRB fare guide effective 8 October 2023, used until 27 September 2026.",
    );
  });

  it("says when a guide has no recorded source", () => {
    const unsourced = { ...fiveKm, period: { ...fiveKm.period, source: " " } };
    expect(
      text(renderToStaticMarkup(<FareBasis fare={unsourced} rideKm={5} />)),
    ).toContain("Source not recorded");
  });
});

describe("DiscountNote (UC04)", () => {
  it("says who qualifies, every day", () => {
    const html = text(renderToStaticMarkup(<DiscountNote />));
    expect(html).toContain("Students, senior citizens and PWDs pay 20% less.");
    expect(html).toContain(
      "Applies every day, including weekends and holidays.",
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
