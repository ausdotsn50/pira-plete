import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import PageError from "./error";

describe("the load error page (H17)", () => {
  const html = renderToStaticMarkup(
    <PageError error={new Error("offline")} retry={() => undefined} />,
  );

  it("says the route data couldn't load, with the fix", () => {
    expect(html).toMatch(/<div role="alert"/);
    expect(html).toContain("Couldn’t load route data");
    expect(html).toContain("Check your connection, then try again.");
  });

  it("offers Try again, under the header", () => {
    expect(html).toMatch(/<header[\s\S]*Pira Plete[\s\S]*<\/header>/);
    expect(html).toMatch(
      /<button type="button"[^>]*bg-action[^>]*>Try again<\/button>/,
    );
  });

  it("shows the warning icon in sail", () => {
    expect(html).toMatch(/<svg[^>]*width="22"[^>]*class="text-sail shrink-0"/);
  });
});
