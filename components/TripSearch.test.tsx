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
    caption="Marasbaras – Downtown, in route order"
    marker={<span>marker</span>}
    locateIcon={<span>locate</span>}
  />,
);

describe("TripSearch on open", () => {
  it("has From active, open on the list, and To waiting", () => {
    expect(html).toMatch(
      /<button type="button" aria-expanded="true" aria-controls="landmark-list"[^>]*border-2 border-civic/,
    );
    expect(html).toContain("Where do you board?");
    expect(html).toMatch(
      /aria-expanded="false" aria-controls="landmark-list" disabled=""[^>]*bg-shoulder/,
    );
  });

  it("lists route 7's 9 landmarks in route order, as a listbox", () => {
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

  it("shows the caption and the server-rendered marker", () => {
    expect(html).toContain("Marasbaras – Downtown, in route order");
    expect(html).toContain("<span>marker</span>");
  });

  it('offers "Use my location" above the list, with an empty status line', () => {
    expect(html).toMatch(
      /<button type="button"[^>]*text-civic[^>]*><span>locate<\/span>Use my location<\/button><p role="status" class="small text-kerb"><\/p>/,
    );
  });

  it('leaves out "Use my location" when no landmark is pinned', () => {
    const unpinned = renderToStaticMarkup(
      <TripSearch
        landmarks={[{ id: "mikyu-mart", name: "Mikyu Mart" }]}
        caption=""
        marker={null}
        locateIcon={null}
      />,
    );
    expect(unpinned).not.toContain("Use my location");
  });

  it('says "No routes yet." when no route is shown', () => {
    const empty = renderToStaticMarkup(
      <TripSearch landmarks={[]} caption="" marker={null} locateIcon={null} />,
    );
    expect(empty).toContain("No routes yet.");
    expect(empty).not.toContain('role="listbox"');
  });
});
