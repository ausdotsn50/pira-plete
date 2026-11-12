// The routes map pieces (UC05 part 1), rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import HomePage from "@/app/(map)/page";

import { BackButton } from "./BackButton";
import { MapCurtain } from "./MapCurtain";
import { MapLoader } from "./MapLoader";
import { MapSheet } from "./MapSheet";
import { RouteCards } from "./RouteCards";

const route7 = {
  href: "/routes/7-marasbaras",
  name: "Tacloban City – Marasbaras",
  details: "Traditional PUJ, loop, 9 stops",
};

describe("RouteCards", () => {
  const html = renderToStaticMarkup(<RouteCards routes={[route7]} />);

  it("links the card to the route page, named by the route alone", () => {
    expect(html).toMatch(
      /<a [^>]*href="\/routes\/7-marasbaras"[^>]*>Tacloban City – Marasbaras<\/a>/,
    );
  });

  it("shows the details under the name, and no route number", () => {
    expect(html).toContain("Traditional PUJ, loop, 9 stops");
    expect(html).not.toContain(">7<");
  });

  it("without a photo, keeps the ink card with a faint bus", () => {
    expect(html).toContain("bg-ink");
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
