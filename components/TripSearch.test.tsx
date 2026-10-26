// The picker as the server first renders it, before any JavaScript runs.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { routeRepository } from "@/lib/data";
import { searchLandmarks } from "@/lib/search";

import { TripSearch } from "./TripSearch";

// The picker navigates with Next's router, which only exists inside the app.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const landmarks = searchLandmarks(
  routeRepository,
  routeRepository.listRoutes({ includeIncomplete: true }),
);

const html = renderToStaticMarkup(
  <TripSearch
    landmarks={landmarks}
    marker={<span>marker</span>}
    locateIcon={<span>locate</span>}
    mapIcon={<span>map</span>}
    pinIcon={<span>pin</span>}
    clearIcon={<span>clear</span>}
  />,
);

describe("TripSearch on open", () => {
  it("has From as an active search field, and To waiting its turn", () => {
    expect(html).toMatch(/border-action bg-surface"><input type="search"/);
    expect(html).toContain('placeholder="Where do you board?"');
    expect(html).toContain('aria-label="Where do you board?"');
    expect(html).toContain('aria-controls="landmark-list"');
    expect(html).toContain('enterKeyHint="search"');
    expect(html).toMatch(
      /bg-ground"><button type="button" disabled=""[^>]*><span class="sr-only">To: <\/span>/,
    );
  });

  it("leaves focus alone, so the phone's keyboard doesn't pop up", () => {
    expect(html).not.toContain("autofocus");
  });

  it("has no × while nothing is typed or picked", () => {
    expect(html).not.toContain("<span>clear</span>");
  });

  it("lists no landmarks until something is typed", () => {
    expect(html).not.toContain('role="listbox"');
    expect(html).not.toContain('role="option"');
  });

  it("shows the server-rendered marker", () => {
    expect(html).toContain("<span>marker</span>");
  });

  it('offers "Use my location", then "Pick on map", then a hint', () => {
    expect(html).toMatch(
      /<button type="button" class="[^"]*text-action[^"]*"><span aria-hidden="true" class="[^"]*"><span>locate<\/span><\/span><span class="[^"]*">Use my location<\/span><\/button><p role="status" class="pl-10 small text-muted"><\/p>/,
    );
    expect(html).toMatch(
      /<a class="[^"]*text-action[^"]*" href="\/pick-on-map"><span aria-hidden="true" class="[^"]*"><span>map<\/span><\/span><span class="[^"]*">Pick on map<\/span><\/a>/,
    );
    expect(html).toContain("Type the name of a landmark.");
  });

  it("has no footer: the map and missing-landmark links live with the rows", () => {
    expect(html).not.toContain("<footer");
    expect(html).not.toContain("Landmark missing?");
  });

  it("has an empty status line for the number of matches", () => {
    expect(html).toContain('<p role="status" class="sr-only"></p>');
  });

  it('leaves out "Use my location" when no landmark is pinned', () => {
    const unpinned = renderToStaticMarkup(
      <TripSearch
        landmarks={[{ id: "mikyu-mart", name: "Mikyu Mart" }]}
        marker={null}
        locateIcon={null}
        mapIcon={null}
        pinIcon={null}
        clearIcon={null}
      />,
    );
    expect(unpinned).not.toContain("Use my location");
    expect(unpinned).toContain("Type the name of a landmark.");
  });

  it('says "No routes yet." when no route is shown', () => {
    const empty = renderToStaticMarkup(
      <TripSearch
        landmarks={[]}
        marker={null}
        locateIcon={null}
        mapIcon={null}
        pinIcon={null}
        clearIcon={null}
      />,
    );
    expect(empty).toContain("No routes yet.");
    expect(empty).not.toContain('role="listbox"');
  });
});
