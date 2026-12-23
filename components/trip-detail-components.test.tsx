// The fare source line and the stop list, rendered to HTML, with the TS08
// values.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routeRepository } from "@/lib/data";
import { fare } from "@/lib/fare";
import { km } from "@/lib/types";

import { ProvenanceLine } from "./ProvenanceLine";
import { RideStops } from "./RideStops";
import { PayBox, TripFare } from "./TripFare";
import { TripInfo } from "./TripInfo";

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

  it("looks the same as a ride: small dots, the two ends in teal", () => {
    const names = ["Robinsons", "AEP Signshop", "Savemore"];
    const ride = renderToStaticMarkup(<RideStops names={names} />);
    const loop = renderToStaticMarkup(<RideStops names={names} kind="loop" />);
    expect(ride.replace(/<span class="sr-only">[^<]*<\/span>/g, "")).toBe(loop);
    expect(loop.match(/size-2 bg-action/g)).toHaveLength(2);
    expect(loop.match(/size-1\.5 bg-strip-line/g)).toHaveLength(1);
  });
});

// Board F3, Robinsons → SaveMore at 5 km.
describe("TripFare", () => {
  const html = renderToStaticMarkup(
    <TripFare fare={fiveKm} rideKm={km(5)} estimated={false} />,
  );

  it("lists both fares with who pays each, regular first", () => {
    expect(text(html)).toMatch(
      /^RegularEveryone else₱16\.00Discounted, 20% offStudent, senior, PWD₱12\.75/,
    );
    expect(html).toMatch(/^<dl/);
    expect(html.match(/<dt/g)).toHaveLength(2);
  });

  it("sets both at the card fare size, the discounted one in teal", () => {
    expect(html).toContain('class="tabular-nums fare-card">₱16.00');
    expect(html).toContain('class="tabular-nums fare-card text-action">₱12.75');
  });

  it("ends with the whole pesos to have ready", () => {
    expect(text(html)).toMatch(
      /Have ₱16 ready for regular, ₱13 for discounted$/,
    );
  });
});

describe("TripFare at a provisional rate", () => {
  const aircon = fare(periods, km(5), "aircon_modern_puj", "2026-11-02");
  if (!aircon) throw new Error("no aircon fare");

  it("tags the fares Provisional under them", () => {
    const html = renderToStaticMarkup(
      <TripFare fare={aircon} rideKm={km(5)} estimated={false} />,
    );
    expect(text(html)).toMatch(
      /^RegularEveryone else₱19\.50Discounted, 20% offStudent, senior, PWD₱15\.50Provisional/,
    );
    expect(
      renderToStaticMarkup(
        <TripFare fare={fiveKm} rideKm={km(5)} estimated={false} />,
      ),
    ).not.toContain("Provisional");
  });
});

describe("TripFare for a part km", () => {
  const partKm = (rideKm: number, estimated: boolean) =>
    text(
      renderToStaticMarkup(
        <TripFare
          fare={fareFor(rideKm)}
          rideKm={km(rideKm)}
          estimated={estimated}
        />,
      ),
    );

  it("says the fare is calculated, under both fares", () => {
    expect(partKm(8.8, false)).toMatch(
      /₱23\.50.*₱19\.00Calculated for 8\.8 km\. The LTFRB fare table lists whole km only\.Have ₱24 ready/,
    );
  });

  it("says “about” when the km is estimated from a place on the map", () => {
    expect(partKm(4.357, true)).toMatch(
      /₱14\.75.*₱11\.75Calculated for about 4\.4 km\./,
    );
  });

  it("says nothing of it for a whole km, whose fare is printed", () => {
    expect(partKm(5, false)).not.toContain("Calculated");
    expect(partKm(5, true)).not.toContain("Calculated");
  });
});

describe("PayBox", () => {
  it("rounds each fare to its nearest whole peso", () => {
    // 3 km: ₱14.00 regular, ₱11.25 discounted, so ₱11.
    const html = renderToStaticMarkup(<PayBox fare={fareFor(3)} />);
    expect(text(html)).toBe("Have ₱14 ready for regular, ₱11 for discounted");
    expect(html).toContain("bg-action-tint");
  });

  it("isn't shown when both fares are whole pesos already", () => {
    const whole = { ...fiveKm, discounted: fiveKm.regular };
    expect(renderToStaticMarkup(<PayBox fare={whole} />)).toBe("");
  });
});

// Board F4, the same ride.
describe("TripInfo", () => {
  const stops = [
    { name: "Robinsons Place Tacloban", km: 2 },
    { name: "AEP Signshop", km: 3 },
    { name: "SaveMore", km: 7 },
  ];
  const html = renderToStaticMarkup(
    <TripInfo
      rideKm={km(5)}
      estimated={false}
      period={fiveKm.period}
      stops={stops}
    />,
  );

  it("says where the km comes from and which fare guide prices it", () => {
    expect(text(html)).toContain(
      "Distance5 km, Tacloban City fare-landmark matrix",
    );
    expect(text(html)).toContain("Fare guideLTFRB, effective 28 Sep 2026");
  });

  it("says “About” when the km is estimated from a place on the map", () => {
    const estimated = renderToStaticMarkup(
      <TripInfo rideKm={km(5)} estimated stops={stops} />,
    );
    expect(text(estimated)).toContain(
      "DistanceAbout 5 km, estimated between landmarks",
    );
    expect(text(estimated)).not.toContain("Fare guide");
  });

  it("shows a part km with one decimal", () => {
    const info = (rideKm: number, estimated: boolean) =>
      text(
        renderToStaticMarkup(
          <TripInfo rideKm={km(rideKm)} estimated={estimated} stops={stops} />,
        ),
      );
    expect(info(8.8, false)).toContain(
      "Distance8.8 km, Tacloban City fare-landmark matrix",
    );
    expect(info(4.357, true)).toContain(
      "DistanceAbout 4.4 km, estimated between landmarks",
    );
    // A place a few metres from the next: never "0.0 km".
    expect(info(0.03, true)).toContain("DistanceAbout 0.1 km");
  });

  it("lists the landmarks on the ride with their km, the ends marked", () => {
    expect(html).toContain(
      '<h2 id="ride-landmarks" class="section-title">Landmarks on this ride</h2>',
    );
    expect(text(html)).toContain(
      "Robinsons Place Tacloban, where you boardkm 2",
    );
    expect(text(html)).toContain("SaveMore, where you get offkm 7");
  });

  it("leaves a place on the map without a km", () => {
    const withPlace = renderToStaticMarkup(
      <TripInfo
        rideKm={km(5)}
        estimated
        stops={[{ name: "Anita’s Eatery" }, { name: "SaveMore", km: 7 }]}
      />,
    );
    expect(text(withPlace)).toContain("Anita’s Eatery, where you board");
    expect(text(withPlace)).not.toContain("km undefined");
  });

  it("says who pays the discounted fare, and when", () => {
    expect(text(html)).toContain(
      "20% discountStudents, senior citizens and PWDs pay 20% less, every day, including weekends and holidays.",
    );
  });
});
