import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import PageError from "./error";

describe("the load error page (H17, board 6E)", () => {
  const html = renderToStaticMarkup(
    <PageError error={new Error("offline")} retry={() => undefined} />,
  );

  it("says the route data couldn't load, with the fix", () => {
    expect(html).toMatch(/<div role="alert"/);
    expect(html).toContain(
      '<h1 class="sheet-title mt-4">Couldn’t load route data</h1>',
    );
    expect(html).toContain("Check your connection, then try again.");
  });

  it("has no header, and Try again full width in the sheet", () => {
    expect(html).not.toContain("<header");
    expect(html).not.toContain("Pira Plete");
    expect(html).toMatch(
      /rounded-t-sheet[^"]*"><button type="button"[^>]*w-full[^>]*bg-action[^>]*>Try again<\/button>/,
    );
  });

  it("shows the warning icon in sail, in its own circle", () => {
    expect(html).toMatch(
      /<span aria-hidden="true" class="[^"]*rounded-full bg-sail-tint"><svg[^>]*width="22"[^>]*class="text-sail"/,
    );
  });
});
