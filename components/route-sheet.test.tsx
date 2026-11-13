// The draggable sheet (RouteSheet), as the server sends it. How it drags is
// checked in a browser; here, how it opens.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RouteSheet } from "./RouteSheet";

const sheet = (opensAt?: "half" | "tall") =>
  renderToStaticMarkup(
    <RouteSheet
      label="Trip options"
      header={<h1>2 routes serve this trip</h1>}
      footnote={<p>source</p>}
      opensAt={opensAt}
    >
      <p>cards</p>
    </RouteSheet>,
  );

describe("RouteSheet", () => {
  it("opens at half, as a cap: a short sheet stops at its own height", () => {
    expect(sheet()).toMatch(
      /^<section aria-label="Trip options" data-map-sheet="half" style="max-height:50dvh"/,
    );
  });

  it("opens tall under the Back button when asked", () => {
    expect(sheet("tall")).toMatch(
      /data-map-sheet="tall" style="max-height:calc\(100dvh - 76px\)"/,
    );
  });

  it("puts the grip and the header where it drags from, the rest scrolling", () => {
    const html = sheet();
    expect(html).toMatch(
      /<div class="shrink-0 touch-none px-5 select-none"><button type="button" aria-label="Show more"[^>]*><span[^>]*><\/span><\/button><h1>2 routes serve this trip<\/h1><\/div>/,
    );
    expect(html).toMatch(
      /<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain"><div class="flow-root [^"]*"><p>cards<\/p><p>source<\/p><p class="mt-0\.5 [^"]*">Map:/,
    );
  });
});
