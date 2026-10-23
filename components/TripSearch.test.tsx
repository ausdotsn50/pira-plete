// The picker as the server first renders it, before any JavaScript runs.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { routeRepository } from "@/lib/data";
import { landmarksByRoute } from "@/lib/search";

import { TripSearch } from "./TripSearch";

// The picker navigates with Next's router, which only exists inside the app.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const routes = landmarksByRoute(
  routeRepository,
  routeRepository.listRoutes({ includeIncomplete: true }),
);

const html = renderToStaticMarkup(
  <TripSearch
    routes={routes}
    marker={<span>marker</span>}
    locateIcon={<span>locate</span>}
    clearIcon={<span>clear</span>}
  />,
);

describe("TripSearch on open", () => {
  it("has From as an active search field, and To waiting its turn", () => {
    expect(html).toMatch(/border-2 border-civic[^"]*"><input type="search"/);
    expect(html).toContain('placeholder="Where do you board?"');
    expect(html).toContain('aria-label="Where do you board?"');
    expect(html).toContain('aria-controls="landmark-list"');
    expect(html).toContain('enterKeyHint="search"');
    expect(html).toMatch(
      /bg-shoulder"><button type="button" disabled=""[^>]*><span class="sr-only">To: <\/span>/,
    );
  });

  it("leaves focus alone, so the phone's keyboard doesn't pop up", () => {
    expect(html).not.toContain("autofocus");
  });

  it("has no × while nothing is typed or picked", () => {
    expect(html).not.toContain("<span>clear</span>");
  });

  it("lists route 7's 9 landmarks in route order, under the route's name", () => {
    expect(html).toContain(
      '<h2 class="caption pt-3.5 pb-1.5 text-kerb">Tacloban City – Marasbaras, in route order</h2>',
    );
    expect(html).toContain('role="listbox" aria-label="Where do you board?"');
    const names = [
      ...html.matchAll(
        /<li[^>]*role="option"[\s\S]*?py-3">([^<]+)<\/span><\/li>/g,
      ),
    ].map((match) => match[1]);
    expect(names).toEqual([
      "NIA",
      "Mikyu Mart",
      "Robinsons",
      "AEP Signshop",
      "Kalipayan Road",
      "Redemptorist Church",
      "Sto Niño Church",
      "Savemore",
      "Corner Sto Niño St",
    ]);
  });

  it("lets Tab reach only the first option", () => {
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html.match(/tabindex="-1"/g)).toHaveLength(8);
  });

  it("shows the server-rendered marker", () => {
    expect(html).toContain("<span>marker</span>");
  });

  it('offers "Use my location" above the list, with an empty status line', () => {
    expect(html).toMatch(
      /<button type="button"[^>]*text-civic[^>]*><span>locate<\/span>Use my location<\/button><p role="status" class="small text-kerb"><\/p>/,
    );
  });

  it("has an empty status line for the number of matches", () => {
    expect(html).toContain('<p role="status" class="sr-only"></p>');
  });

  it('leaves out "Use my location" when no landmark is pinned', () => {
    const unpinned = renderToStaticMarkup(
      <TripSearch
        routes={[
          {
            lptrpNo: 7,
            name: "Tacloban City – Marasbaras",
            landmarks: [{ id: "mikyu-mart", name: "Mikyu Mart" }],
          },
        ]}
        marker={null}
        locateIcon={null}
        clearIcon={null}
      />,
    );
    expect(unpinned).not.toContain("Use my location");
  });

  it('says "No routes yet." when no route is shown', () => {
    const empty = renderToStaticMarkup(
      <TripSearch
        routes={[]}
        marker={null}
        locateIcon={null}
        clearIcon={null}
      />,
    );
    expect(empty).toContain("No routes yet.");
    expect(empty).not.toContain('role="listbox"');
  });
});
