// The routes map pieces (UC05 part 1), rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import HomePage from "@/app/(map)/page";
import RoutesPage from "@/app/(map)/routes/page";

import { BackButton } from "./BackButton";
import { MapCurtain } from "./MapCurtain";
import { MapLoader } from "./MapLoader";
import { MapSheet } from "./MapSheet";
import { RouteCards } from "./RouteCards";

const route7 = {
  href: "/routes/7-marasbaras",
  name: "Tacloban City – Marasbaras",
  details: "Traditional PUJ",
};

describe("RouteCards", () => {
  const html = renderToStaticMarkup(<RouteCards routes={[route7]} />);

  it("links the card to the route page, by its short name", () => {
    expect(html).toMatch(
      /<a [^>]*href="\/routes\/7-marasbaras"[^>]*>Marasbaras<\/a>/,
    );
  });

  it("gives screen readers the full LPTRP name", () => {
    expect(html).toContain('aria-label="Tacloban City – Marasbaras"');
  });

  it("shows the vehicle under the name, and no route number", () => {
    expect(html).toMatch(/>Marasbaras<\/a><\/h2><p [^>]*>Traditional PUJ<\/p>/);
    expect(html).not.toContain(">7<");
  });

  it("keeps a “via” part on its own line, since it tells routes apart", () => {
    const via = renderToStaticMarkup(
      <RouteCards
        routes={[
          {
            href: "/routes/3-manlurip",
            name: "Tacloban City – Manlurip via Apitong",
            details: "Traditional PUJ",
          },
        ]}
      />,
    );
    expect(via).toMatch(
      />Manlurip<\/a><\/h2><p [^>]*>via Apitong<\/p><p [^>]*>Traditional PUJ<\/p>/,
    );
  });

  it("lists routes as rows, not tall cards", () => {
    expect(html).toContain("divide-y");
    expect(html).not.toContain("min-h-42");
  });

  it("without a photo, keeps a sand thumbnail with a bus in it", () => {
    expect(html).toMatch(
      /<span class="[^"]*h-12 w-16[^"]*bg-ground[^"]*"><svg/,
    );
    expect(html).not.toContain("<img");
  });

  it("shows a photo as decoration: the link already names the route", () => {
    const withPhoto = renderToStaticMarkup(
      <RouteCards
        routes={[
          {
            ...route7,
            photo: { src: "/routes/7-front-720.webp", width: 720, height: 346 },
          },
        ]}
      />,
    );
    expect(withPhoto).toContain('alt=""');
    expect(withPhoto).toContain('width="720"');
    expect(withPhoto).toContain("object-position:50% 35%");
  });

  it("says so when no route is shown", () => {
    expect(renderToStaticMarkup(<RouteCards routes={[]} />)).toContain(
      "No routes to show yet.",
    );
  });
});

describe("BackButton", () => {
  it("names itself by where it goes", () => {
    const html = renderToStaticMarkup(
      <BackButton href="/" label="Back to the map" />,
    );
    expect(html).toContain('href="/"');
    expect(html).toContain('aria-label="Back to the map"');
  });

  it("floats over a map as a white circle, or sits plain on a page", () => {
    const float = renderToStaticMarkup(<BackButton href="/" label="Back" />);
    const plain = renderToStaticMarkup(
      <BackButton href="/" label="Back" variant="plain" />,
    );
    expect(float).toContain("rounded-pill border border-line bg-surface");
    expect(plain).not.toContain("bg-surface");
  });

  it("sits in a nav landmark", () => {
    expect(renderToStaticMarkup(<BackButton href="/" label="Back" />)).toMatch(
      /^<nav aria-label="Back"/,
    );
  });
});

describe("MapSheet", () => {
  it("marks itself for the map to frame the routes above it", () => {
    const html = renderToStaticMarkup(
      <MapSheet label="Routes">
        <p>list</p>
      </MapSheet>,
    );
    expect(html).toContain('data-map-sheet="fit"');
    expect(html).toContain('aria-label="Routes"');
    expect(html).toContain("<p>list</p>");
  });

  it("puts a footnote just above the map credit, 2px apart", () => {
    const html = renderToStaticMarkup(
      <MapSheet label="Routes" footnote={<p>source</p>}>
        <p>list</p>
      </MapSheet>,
    );
    expect(html).toMatch(
      /<p>list<\/p><p>source<\/p><p class="mt-0\.5 [^"]*">Map:/,
    );
  });

  it("keeps the credit's usual 16px without a footnote", () => {
    const html = renderToStaticMarkup(
      <MapSheet label="Routes">
        <p>list</p>
      </MapSheet>,
    );
    expect(html).toMatch(/<p>list<\/p><p class="mt-4 [^"]*">Map:/);
  });
});

describe("the home", () => {
  const html = renderToStaticMarkup(<HomePage />);

  it("greets, and opens the search from its bar", () => {
    // The server doesn't know the hour: the HTML says "Maupay!", and the
    // script right after the heading puts in the hour's greeting.
    expect(html).toMatch(
      /<h1 id="greeting"[^>]*>Maupay!<\/h1><script type="text\/javascript">\{var h=document\.getElementById\("greeting"\)/,
    );
    expect(html).toContain('href="/search"');
    expect(html).toContain("Search a place, like Robinsons");
  });

  it("leads to all the routes from one labelled shortcut", () => {
    expect(html).toMatch(
      /<a [^>]*href="\/routes"[^>]*aria-label="All routes"|<a [^>]*aria-label="All routes"[^>]*href="\/routes"/,
    );
    expect(html).toContain(">Routes</span>");
  });

  it("has no logo on the map, and ends with the map credit", () => {
    expect(html).not.toContain("Pira Plete");
    expect(html).toContain("openstreetmap.org/copyright");
  });
});

describe("MapLoader", () => {
  it("renders only the curtain on the server, so the page never waits for the map", () => {
    const data = {
      routes: { type: "FeatureCollection" as const, features: [] },
      stops: { type: "FeatureCollection" as const, features: [] },
      bounds: undefined,
    };
    const html = renderToStaticMarkup(
      <MapLoader data={data} failed={<p>failed</p>} />,
    );
    expect(html).toContain("Loading the map");
    expect(html).not.toContain("failed");
  });
});

describe("MapCurtain", () => {
  it("breathes with the words in the middle, and lets taps through", () => {
    const html = renderToStaticMarkup(<MapCurtain />);
    expect(html).toContain("pointer-events-none");
    expect(html).toContain("motion-safe:animate-breathe");
    expect(html).toContain("motion-safe:animate-fade-pulse");
    expect(html).toContain(">Loading the map<");
  });

  it("fades away once the map has drawn, hidden from screen readers", () => {
    const html = renderToStaticMarkup(<MapCurtain lifting />);
    expect(html).toContain("opacity-0");
    expect(html).toContain('aria-hidden="true"');
  });
});

describe("the routes list", () => {
  const html = renderToStaticMarkup(<RoutesPage />);

  it("has one way out, Back to the map, and no close button", () => {
    expect(html).toContain('aria-label="Back to the map"');
    expect(html).not.toContain("Close routes");
  });

  // Every route in the LTFRB route plan is listed, with or without a fare
  // matrix, and without the preview flag (the tests don't set it).
  it("lists all 20 LPTRP routes, each linking to its page", () => {
    expect(html.match(/<li /g)).toHaveLength(20);
    expect(html).toContain('href="/routes/15-sta-elena"');
    expect(html).toContain('href="/routes/7-marasbaras"');
  });

  it("says the routes are official, in one line under its heading", () => {
    expect(html).toMatch(
      /<h1 [^>]*>Routes<\/h1><p [^>]*>Official LTFRB routes in Tacloban City<\/p>/,
    );
  });

  it("names each card by its short name and vehicle only", () => {
    expect(html).toMatch(
      />Marasbaras<\/a><\/h2><p [^>]*>Traditional PUJ, aircon modern PUJ<\/p>/,
    );
    expect(html).not.toContain("loop");
    expect(html).not.toContain("stops");
  });

  it("cites the route plan after the cards, just above the map credit", () => {
    expect(html).toMatch(
      /<\/ul><p [^>]*>Source: <a [^>]*>LTFRB route plan for Tacloban City \(PDF\)<span class="sr-only">, opens in a new tab<\/span><\/a><\/p><p class="mt-0\.5 [^"]*">Map:/,
    );
    expect(html).toContain(
      'href="https://ltfrb.gov.ph/wp-content/uploads/2024/09/MC-2024-035.pdf"',
    );
  });

  it("opens the route plan in a new tab, keeping the routes open", () => {
    expect(html).toMatch(
      /<a href="https:\/\/ltfrb\.gov\.ph\/[^"]*" target="_blank" rel="noopener noreferrer"/,
    );
  });
});
