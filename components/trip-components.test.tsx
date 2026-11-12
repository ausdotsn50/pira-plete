// The trip options pieces (H03, H04), rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routeRepository } from "@/lib/data";
import { fare } from "@/lib/fare";
import { km } from "@/lib/types";

import { LiveryLine } from "./LiveryLine";
import { ProvenanceLine } from "./ProvenanceLine";
import { RouteOptionCard } from "./RouteOptionCard";
import { RouteCardPlaceholder } from "./RouteCardPlaceholder";
import { RoutePicker } from "./RoutePicker";
import { TopProgress } from "./TopProgress";
import { WrongWayNote } from "./WrongWayNote";

const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (!route?.vehicle_class) throw new Error("no route 7 with its fare class");
const fiveKm = fare(
  routeRepository.farePeriods(),
  km(5),
  route.vehicle_class,
  "2026-10-24",
);
if (!fiveKm) throw new Error("no fare");

describe("RouteOptionCard", () => {
  const card = (
    options: {
      walkMinutes?: number;
      chosen?: boolean;
      detailsHref?: string;
    } = {},
  ) =>
    renderToStaticMarkup(
      <RouteOptionCard route={route} fare={fiveKm} rideKm={5} {...options} />,
    );

  it("names the destination, keeping the full LPTRP name for screen readers", () => {
    const html = card();
    expect(html).toMatch(/^<section aria-label="Tacloban City – Marasbaras"/);
    expect(html).toContain(
      '<h2 class="card-title text-balance">Marasbaras</h2>',
    );
  });

  it("shows the vehicle and the ride, and both fares", () => {
    const html = card();
    expect(html).toContain("Traditional PUJ, 5 km ride");
    expect(html).toMatch(/fare-card">₱16\.00<\/span>/);
    expect(html).toMatch(/">₱12\.75<\/span> discounted/);
    expect(html).not.toContain("Walking is quicker");
  });

  it("adds a walk line when walking is quicker", () => {
    expect(card({ walkMinutes: 6 })).toContain(
      "Walking is quicker: about 6 minutes.",
    );
  });

  it("marks the route the map draws", () => {
    expect(card()).not.toContain("Shown on the map");
    const chosen = card({ chosen: true });
    expect(chosen).toMatch(
      /^<section [^>]*class="[^"]*border-action outline outline-action/,
    );
    expect(chosen).toContain("Shown on the map");
  });

  it("links the chosen card to the route's details, named for the route", () => {
    const html = card({
      chosen: true,
      detailsHref: "/trip/robinsons-south/savemore/7",
    });
    expect(html).toMatch(
      /<a [^>]*href="\/trip\/robinsons-south\/savemore\/7"[^>]*>Details<span class="sr-only">: Marasbaras<\/span>/,
    );
    // The status stays plain text, outside the link.
    expect(html).toContain('<span class="text-muted">Shown on the map</span>');
  });
});

describe("RouteOptionCard as a radio", () => {
  const card = (checked: boolean) =>
    renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        fare={fiveKm}
        rideKm={5}
        pick={{ name: "route", checked }}
      />,
    );

  const radio = (html: string) => /<input [^>]*\/>/.exec(html)?.[0] ?? "";

  it("is a radio named by the route, described by its ride and fares", () => {
    const html = card(true);
    const input = radio(html);
    for (const attribute of [
      'type="radio"',
      'id="route-7"',
      'name="route"',
      'value="7"',
      'aria-describedby="route-7-ride route-7-fares"',
      'checked=""',
    ]) {
      expect(input).toContain(attribute);
    }
    expect(html).toMatch(
      /<label for="route-7" class="[^"]*after:inset-0[^"]*">Marasbaras<\/label>/,
    );
    expect(html).toContain('id="route-7-ride"');
    expect(html).toContain('id="route-7-fares"');
  });

  it("looks chosen only while it's checked", () => {
    const html = card(false);
    expect(radio(html)).not.toContain("checked");
    expect(html).toMatch(
      /^<section [^>]*class="[^"]*border-line-card[^"]*has-checked:border-action/,
    );
    expect(html).toMatch(
      /class="[^"]*hidden group-has-checked:flex[^"]*"><span class="text-muted">Shown on the map/,
    );
  });
});

describe("RoutePicker", () => {
  it("groups the cards under a name for screen readers", () => {
    const html = renderToStaticMarkup(
      <RoutePicker trips={[]}>
        <span>cards</span>
      </RoutePicker>,
    );
    expect(html).toMatch(
      /^<fieldset class="[^"]*"><legend class="sr-only">Routes for this trip<\/legend><span>cards<\/span><\/fieldset>$/,
    );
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
    expect(html).toContain(
      "About a 6-minute walk. Riding would take you round the whole loop.",
    );
    expect(html).not.toContain("₱");
  });
});

describe("TopProgress", () => {
  it("is an indeterminate progress bar in the action colour", () => {
    const html = renderToStaticMarkup(<TopProgress />);
    expect(html).toMatch(
      /^<div role="progressbar" aria-label="Loading the trip"/,
    );
    expect(html).not.toContain("aria-valuenow");
    expect(html).toContain("bg-action motion-safe:animate-progress");
  });
});

describe("RouteCardPlaceholder", () => {
  it("holds a card's place, and is read out once as loading", () => {
    const html = renderToStaticMarkup(<RouteCardPlaceholder />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain(">Loading the trip<");
    expect(html.match(/motion-safe:animate-shimmer/g)?.length).toBe(7);
  });
});
