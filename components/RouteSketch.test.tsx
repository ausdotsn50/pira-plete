// The route sketch and the info note, rendered to HTML as the server sends them.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { routeRepository } from "@/lib/data";
import { shortestForwardPass } from "@/lib/distance";
import { stopsAlongLine } from "@/lib/route-line";
import { routeSketch } from "@/lib/route-sketch";

import { InfoNote } from "./InfoNote";
import { RouteSketch } from "./RouteSketch";

const route = routeRepository
  .listRoutes({ includeIncomplete: true })
  .find((r) => r.lptrp_no === 7);
const line = route && routeRepository.routeLine(route);
if (!route?.circuit_km || !line) throw new Error("route 7 needs its line");
const stops = routeRepository.routeStops(route);
const pass = shortestForwardPass(
  stops,
  route.circuit_km,
  "robinsons-south",
  "savemore",
);
if (!pass) throw new Error("no pass");
const sketch = routeSketch(
  line,
  stopsAlongLine(line, stops, routeRepository.places()),
  pass,
  route.circuit_km,
);
const html = renderToStaticMarkup(
  <RouteSketch
    sketch={sketch}
    title="Route 7, with Robinsons to Savemore highlighted"
  />,
);

describe("RouteSketch", () => {
  it("is one picture with a title naming the route and the trip", () => {
    expect(html).toMatch(
      /^<svg role="img" aria-labelledby="([^"]+)"[^>]*><title id="\1">Route 7, with Robinsons to Savemore highlighted<\/title>/,
    );
  });

  it("draws the route, then the trip in asphalt with a dashed yellow centre", () => {
    expect(html).toContain('class="stroke-route-off"');
    expect(html).toContain('class="stroke-asphalt"');
    expect(html).toContain('stroke-dasharray="6 6" class="stroke-wheel"');
  });

  it("puts an Ionicons chevron in every arrow", () => {
    expect(
      html.match(/<g transform="translate\([^)]+\) rotate\(-?\d+\)">/g),
    ).toHaveLength(sketch.arrows.length);
  });

  it("labels where you board and get off", () => {
    expect(html).toMatch(/Robinsons<tspan[^>]*>Board<\/tspan>/);
    expect(html).toMatch(/Savemore<tspan[^>]*>Get off<\/tspan>/);
  });

  it("is plain SVG, with nothing to run in the browser", () => {
    expect(html).not.toContain("<script");
  });
});

describe("InfoNote", () => {
  it("is a civic-tint note with the info icon", () => {
    const note = renderToStaticMarkup(<InfoNote>Map not available</InfoNote>);
    expect(note).toMatch(
      /^<p role="note" class="[^"]*bg-civic-tint[^"]*text-civic-dark/,
    );
    expect(note).toContain("text-civic");
    expect(note).toContain("<span>Map not available</span>");
  });
});
