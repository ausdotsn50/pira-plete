// The trip options pieces (H03, H04), rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { routeRepository } from "@/lib/data";
import { fare } from "@/lib/fare";
import { km } from "@/lib/types";

import { LiveryLine } from "./LiveryLine";
import { ProvenanceLine } from "./ProvenanceLine";
import { RouteOptionCard } from "./RouteOptionCard";
import { TripHeader } from "./TripHeader";
import { WrongWayNote } from "./WrongWayNote";

// NewTripLink is a client component; the link itself is plain HTML here.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (!route) throw new Error("no route 7");
const fiveKm = fare(
  routeRepository.farePeriods(),
  km(5),
  route.vehicle_class,
  "2026-10-24",
);
if (!fiveKm) throw new Error("no fare");

describe("TripHeader", () => {
  it("is the civic band with New trip, then From and To", () => {
    const html = renderToStaticMarkup(
      <TripHeader from="Robinsons" to="Savemore" />,
    );
    expect(html).toMatch(/^<header class="on-civic [^"]*bg-civic/);
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>New trip<\/a>/);
    expect(html).toContain(
      '<dt class="caption text-civic-subtext">From</dt><dd class="header-value">Robinsons</dd>',
    );
    expect(html).toContain(
      '<dt class="caption text-civic-subtext">To</dt><dd class="header-value">Savemore</dd>',
    );
  });
});

describe("RouteOptionCard", () => {
  const card = (walkMinutes?: number) =>
    renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        fare={fiveKm}
        from="Robinsons"
        to="Savemore"
        rideKm={5}
        walkMinutes={walkMinutes}
      />,
    );

  it("shows both fares, the ride in whole km and the two ends", () => {
    const html = card();
    expect(html).toMatch(
      /fare-card">₱16\.00<\/span><span class="caption text-kerb">regular<\/span>/,
    );
    expect(html).toMatch(/font-bold">₱12\.75<\/span>student, senior, PWD/);
    expect(html).toContain("5 km ride");
    expect(html).toContain("<span>Robinsons</span>");
    expect(html).not.toContain("Walking is quicker");
  });

  it("adds a walk line when walking is quicker", () => {
    expect(card(6)).toContain("Walking is quicker: about 6 minutes.");
  });
});

describe("LiveryLine", () => {
  it("names the colour as a word when it's known", () => {
    expect(
      renderToStaticMarkup(
        <LiveryLine vehicleClass="traditional_puj" colour="yellow" />,
      ),
    ).toContain("Yellow jeepney, traditional PUJ");
    expect(
      renderToStaticMarkup(<LiveryLine vehicleClass="traditional_puj" />),
    ).toContain("Traditional PUJ");
  });
});

describe("ProvenanceLine", () => {
  it("names the LTFRB rate and its date, with no Provisional tag", () => {
    const html = renderToStaticMarkup(
      <ProvenanceLine period={fiveKm.period} />,
    );
    expect(html).toContain(
      "Fares follow the LTFRB traditional PUJ rate, effective 28 September 2026.",
    );
    expect(html).not.toContain("Provisional");
  });
});

describe("WrongWayNote", () => {
  it("says the route goes the other way, with the walk, and no fare", () => {
    const html = renderToStaticMarkup(<WrongWayNote walkMinutes={6} />);
    expect(html).toMatch(/^<section role="note"/);
    expect(html).toContain("This route only goes the other way here.");
    expect(html).toContain("About a 6-minute walk.");
    expect(html).not.toContain("₱");
  });
});
