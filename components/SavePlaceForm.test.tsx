// The form as the server first renders it, before any JavaScript runs.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SavePlaceForm } from "./SavePlaceForm";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const render = (preset?: string) =>
  renderToStaticMarkup(
    <SavePlaceForm
      landmarks={[
        {
          id: "robinsons-south",
          name: "Robinsons",
          pin: { lat: 11.207734, lng: 125.008724 },
        },
      ]}
      preset={preset}
      pinIcon={null}
      mapIcon={null}
      locateIcon={null}
      recentIcon={null}
      searchIcon={null}
      clearIcon={null}
      backIcon={null}
      onSaved={() => undefined}
      onCancel={() => undefined}
    />,
  );

describe("SavePlaceForm", () => {
  it('is titled by what it sets: "Home"', () => {
    expect(render("Home")).toMatch(/<h2[^>]*>Home<\/h2>/);
  });

  it("asks New for the place only, with no name to type", () => {
    const html = render();
    expect(html).toMatch(/<h2[^>]*>Save a new place<\/h2>/);
    expect(html.match(/<input/g)).toHaveLength(1);
    expect(html).toContain('placeholder="Search for a place"');
  });

  it("has Suggestions and Recent, with Current location and Pick on map first", () => {
    const html = render("Work");
    expect(html).toMatch(
      /id="tab-save-suggestions" aria-selected="true"[^>]*>Suggestions</,
    );
    expect(html).toMatch(
      /id="tab-save-recent" aria-selected="false"[^>]*>Recent</,
    );
    expect(html).not.toContain(">Saved<");
    expect(html.indexOf("Current location")).toBeLessThan(
      html.indexOf("Pick on map"),
    );
  });

  it("centres the message when no trip has been opened yet", () => {
    expect(render()).toMatch(
      /<p class="[^"]*text-center[^"]*">No recent places yet\./,
    );
  });
});
