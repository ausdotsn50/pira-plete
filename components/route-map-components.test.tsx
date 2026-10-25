// The routes map pieces (UC05 part 1), rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MapLoader } from "./MapLoader";
import { RouteList } from "./RouteList";
import { RouteMap } from "./RouteMap";

const route7 = {
  lptrpNo: 7,
  name: "Tacloban City – Marasbaras",
  vehicleClass: "traditional_puj" as const,
  stopCount: 9,
};

describe("RouteList", () => {
  const html = renderToStaticMarkup(<RouteList routes={[route7]} />);

  it("shows the LPTRP number, read out as a route number", () => {
    expect(html).toContain('<span class="sr-only">Route </span>7');
  });

  it("shows the name, the vehicle and the stops", () => {
    expect(html).toContain("Tacloban City – Marasbaras");
    expect(html).toContain("Traditional PUJ");
    expect(html).toContain("Loop, 9 stops");
  });

  it("says so when no route is shown", () => {
    expect(renderToStaticMarkup(<RouteList routes={[]} />)).toContain(
      "No routes to show yet.",
    );
  });
});

describe("RouteMap", () => {
  const html = renderToStaticMarkup(
    <RouteMap back={{ href: "/", label: "Back to trip search" }}>
      <p>the map</p>
    </RouteMap>,
  );

  it("names its back button by where it goes", () => {
    expect(html).toContain('href="/"');
    expect(html).toContain('aria-label="Back to trip search"');
  });

  it("holds the map", () => {
    expect(html).toContain("<p>the map</p>");
  });
});

describe("MapLoader", () => {
  it("renders nothing on the server, so the page never waits for the map", () => {
    const data = {
      routes: { type: "FeatureCollection" as const, features: [] },
      stops: { type: "FeatureCollection" as const, features: [] },
      bounds: undefined,
    };
    expect(
      renderToStaticMarkup(<MapLoader data={data} failed={<p>failed</p>} />),
    ).toBe("");
  });
});
