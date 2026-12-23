// The trip options pieces (H03, H04), rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routeRepository } from "@/lib/data";
import { fare } from "@/lib/fare";
import { km } from "@/lib/types";

import { FareSource } from "./FareSource";
import { LiveryLine } from "./LiveryLine";
import { ProvenanceLine } from "./ProvenanceLine";
import { RouteOptionCard } from "./RouteOptionCard";
import {
  RouteCardPlaceholder,
  TripHeadingPlaceholder,
} from "./RouteCardPlaceholder";
import { RoutePicker } from "./RoutePicker";
import { TopProgress } from "./TopProgress";
import { WrongWayNote } from "./WrongWayNote";

const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
if (
  !route?.fare_guides.some((guide) => guide.vehicle_class === "traditional_puj")
) {
  throw new Error("no route 7 with its traditional guide");
}
const fiveKm = fare(
  routeRepository.farePeriods(),
  km(5),
  "traditional_puj",
  "2026-10-24",
);
if (!fiveKm) throw new Error("no fare");
const partKm = fare(
  routeRepository.farePeriods(),
  km(8.8),
  "traditional_puj",
  "2026-10-24",
);
if (!partKm) throw new Error("no fare");
const airconFiveKm = fare(
  routeRepository.farePeriods(),
  km(5),
  "aircon_modern_puj",
  "2026-10-24",
);
if (!airconFiveKm) throw new Error("no aircon fare");

describe("RouteOptionCard", () => {
  const card = (
    options: {
      about?: boolean;
      walkMinutes?: number;
      chosen?: boolean;
      detailsHref?: string;
      photo?: { src: string; width: number; height: number };
    } = {},
  ) =>
    renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        optionKey="7-traditional"
        vehicleClass="traditional_puj"
        fare={fiveKm}
        rideKm={km(5)}
        {...options}
      />,
    );

  it("names the destination, keeping the full LPTRP name for screen readers", () => {
    const html = card();
    expect(html).toMatch(
      /^<section aria-label="Tacloban City – Marasbaras, traditional PUJ"/,
    );
    // 16px bold, as the Routes list's names, under its section's h2.
    expect(html).toContain(
      '<h3 class="body font-bold text-balance">Marasbaras</h3>',
    );
  });

  it("shows the ride and both fares, and leaves the vehicle to the fare source", () => {
    const html = card();
    expect(html).toContain(">5 km ride<");
    expect(html).not.toContain("Traditional PUJ");
    expect(html).toMatch(
      /text-action tabular-nums">Discounted <span class="tabular-nums">₱12\.75<\/span>/,
    );
    expect(html).toMatch(
      /<span class="caption text-muted">Regular<\/span> <span class="tabular-nums text-\[20px\][^"]*">₱16\.00<\/span>/,
    );
    expect(html).not.toContain("Walking is quicker");
  });

  it("tags a fare at a provisional rate, and names its vehicle type for screen readers", () => {
    const html = renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        optionKey="7-aircon-modern"
        vehicleClass="aircon_modern_puj"
        fare={airconFiveKm}
        rideKm={km(5)}
      />,
    );
    expect(html).toMatch(
      /^<section aria-label="Tacloban City – Marasbaras, aircon modern PUJ"/,
    );
    expect(html).toMatch(
      /<p id="option-7-aircon-modern-fare"[^>]*><span class="[^"]*text-sail[^"]*">Provisional<\/span> <span class="caption text-muted">Regular<\/span> <span[^>]*>₱19\.50<\/span>/,
    );
    expect(card()).not.toContain("Provisional");
  });

  it("says “About” when the km comes from a place's point on the route", () => {
    expect(card({ about: true })).toContain(">About 5 km ride<");
  });

  it("shows a part km with one decimal, and that its fare is calculated", () => {
    const html = renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        optionKey="7-traditional"
        fare={partKm}
        rideKm={km(8.8)}
      />,
    );
    expect(html).toContain(">8.8 km ride<");
    expect(html).toContain("₱23.50");
    expect(html).toContain("₱19.00");
    expect(html).toContain(">Calculated fare<");
    expect(card()).not.toContain("Calculated");
  });

  it("shows a measured km with one decimal, still “About”", () => {
    const html = renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        optionKey="7-traditional"
        fare={partKm}
        rideKm={km(4.357)}
        about
      />,
    );
    expect(html).toContain(">About 4.4 km ride<");
    expect(html).toContain(">Calculated fare<");
  });

  it("adds a walk line when walking is quicker", () => {
    expect(card({ walkMinutes: 6 })).toContain(
      "Walking is quicker: about 6 minutes.",
    );
  });

  it("has the Routes list's thumbnail: the photo, or a bus on sand", () => {
    expect(card()).toMatch(
      /<span class="[^"]*h-12 w-16[^"]*bg-ground[^"]*"><svg/,
    );
    const withPhoto = card({
      photo: {
        src: "/photos/routes/r07-marasbaras-front.jpg",
        width: 720,
        height: 540,
      },
    });
    expect(withPhoto).toContain(
      'src="/photos/routes/r07-marasbaras-front.jpg"',
    );
    expect(withPhoto).toContain('alt=""');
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
      /<a [^>]*href="\/trip\/robinsons-south\/savemore\/7"[^>]*>Details<span class="sr-only">: Marasbaras, traditional PUJ<\/span>/,
    );
    // The status stays plain text, outside the link, a step quieter.
    expect(html).toContain(
      '<span class="caption font-semibold text-muted">Shown on the map</span>',
    );
  });
});

describe("RouteOptionCard as a radio", () => {
  const card = (checked: boolean) =>
    renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        optionKey="7-traditional"
        vehicleClass="traditional_puj"
        fare={fiveKm}
        rideKm={km(5)}
        pick={{ name: "route", checked }}
      />,
    );

  const radio = (html: string) => /<input [^>]*\/>/.exec(html)?.[0] ?? "";

  it("is a radio named by the route, described by its ride and fares", () => {
    const html = card(true);
    const input = radio(html);
    for (const attribute of [
      'type="radio"',
      'id="option-7-traditional"',
      'name="route"',
      'value="7-traditional"',
      'aria-describedby="option-7-traditional-ride option-7-traditional-fare option-7-traditional-discounted"',
      'checked=""',
    ]) {
      expect(input).toContain(attribute);
    }
    expect(html).toMatch(
      /<label for="option-7-traditional" class="[^"]*after:inset-0[^"]*">Marasbaras<\/label>/,
    );
    expect(html).toContain('id="option-7-traditional-ride"');
    expect(html).toContain('id="option-7-traditional-fare"');
    expect(html).toContain('id="option-7-traditional-discounted"');
  });

  it("is described by the calculated label too, when there is one", () => {
    const html = renderToStaticMarkup(
      <RouteOptionCard
        route={route}
        optionKey="7-traditional"
        vehicleClass="traditional_puj"
        fare={partKm}
        rideKm={km(8.8)}
        pick={{ name: "route", checked: true }}
      />,
    );
    expect(radio(html)).toContain(
      'aria-describedby="option-7-traditional-ride option-7-traditional-fare option-7-traditional-discounted option-7-traditional-calculated"',
    );
    expect(html).toContain('id="option-7-traditional-calculated"');
  });

  it("looks chosen only while it's checked", () => {
    const html = card(false);
    expect(radio(html)).not.toContain("checked");
    expect(html).toMatch(
      /^<section [^>]*class="[^"]*border-line-card[^"]*has-checked:border-action/,
    );
    expect(html).toMatch(
      /class="[^"]*hidden group-has-checked:flex[^"]*"><span class="[^"]*">Shown on the map/,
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
      /^<fieldset class="[^"]*"><legend class="sr-only">Options for this trip<\/legend><span>cards<\/span><\/fieldset>$/,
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
    // Thumbnail 1, the card's left 3 and right 2, its foot 2.
    expect(html.match(/motion-safe:animate-shimmer/g)?.length).toBe(8);
  });

  it("holds the heading's two lines in the sheet's header, hidden from screen readers", () => {
    const html = renderToStaticMarkup(<TripHeadingPlaceholder />);
    expect(html).toMatch(/^<div aria-hidden="true"/);
    expect(html.match(/motion-safe:animate-shimmer/g)?.length).toBe(2);
  });
});

describe("FareSource", () => {
  const html = renderToStaticMarkup(<FareSource periods={[fiveKm.period]} />);
  // Strip tags, so a check reads the text as a screen reader would.
  const text = html.replace(/<[^>]+>/g, "");

  it("names the fare guide and its date, on one line with a short month", () => {
    expect(text).toBe(
      "Fares: LTFRB traditional PUJ fare guide (PDF), opens in a new tab, effective 28 Sep 2026",
    );
  });

  it("links the guide to the LTFRB's PDF, in a new tab, and says so", () => {
    expect(html).toContain(
      '<a href="https://drive.google.com/file/d/15IcGdAKFdlSAqaCy8SHh759e6OP8mIZF/view" target="_blank" rel="noopener noreferrer" class="underline">LTFRB traditional PUJ fare guide (PDF)<span class="sr-only">, opens in a new tab</span></a>',
    );
  });

  it("names a guide without a link as plain text", () => {
    const modern = {
      ...fiveKm.period,
      id: "modern",
      vehicle_class: "non_aircon_modern_puj" as const,
    };
    const plain = renderToStaticMarkup(<FareSource periods={[modern]} />);
    expect(plain).not.toContain("<a ");
    expect(plain.replace(/<[^>]+>/g, "")).toBe(
      "Fares: LTFRB non-aircon modern PUJ fare guide, effective 28 Sep 2026",
    );
  });

  it("links the aircon modern guide, and tags its provisional rate", () => {
    const aircon = renderToStaticMarkup(
      <FareSource periods={[airconFiveKm.period]} />,
    );
    expect(aircon).toContain(
      'href="https://drive.google.com/file/d/1xBNN-_KPeCwPeeYd4cAx1UtB2wMbA9NO/view"',
    );
    expect(aircon.replace(/<[^>]+>/g, "")).toBe(
      "Fares: LTFRB aircon modern PUJ fare guide (PDF), opens in a new tab, effective 28 Sep 2026 Provisional",
    );
    expect(text).not.toContain("Provisional");
  });

  it("shows nothing without a fare", () => {
    expect(renderToStaticMarkup(<FareSource periods={[]} />)).toBe("");
  });
});
