import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { tabAfterKey, Tabs } from "./Tabs";

describe("tabAfterKey", () => {
  it("steps with Left and Right, wrapping round", () => {
    expect(tabAfterKey("ArrowRight", 0, 2)).toBe(1);
    expect(tabAfterKey("ArrowRight", 1, 2)).toBe(0);
    expect(tabAfterKey("ArrowLeft", 0, 2)).toBe(1);
  });

  it("goes to the ends with Home and End, and ignores other keys", () => {
    expect(tabAfterKey("Home", 1, 2)).toBe(0);
    expect(tabAfterKey("End", 0, 2)).toBe(1);
    expect(tabAfterKey("Enter", 0, 2)).toBeUndefined();
  });
});

describe("Tabs", () => {
  const html = renderToStaticMarkup(
    <Tabs
      label="Trip details"
      tabs={[
        { id: "fare", label: "Fare", panel: <p>fare panel</p> },
        { id: "info", label: "Info", panel: <p>info panel</p> },
      ]}
    />,
  );

  it("selects the first tab, with only it in the Tab order", () => {
    expect(html).toContain('role="tablist" aria-label="Trip details"');
    expect(html).toMatch(
      /<button [^>]*id="tab-fare" aria-selected="true" aria-controls="panel-fare" tabindex="0"/,
    );
    expect(html).toMatch(
      /<button [^>]*id="tab-info" aria-selected="false" aria-controls="panel-info" tabindex="-1"/,
    );
  });

  it("shows the first panel and hides the other", () => {
    expect(html).toMatch(
      /<div role="tabpanel" id="panel-fare" aria-labelledby="tab-fare" tabindex="0"[^>]*><p>fare panel/,
    );
    expect(html).toMatch(/<div role="tabpanel" id="panel-info"[^>]*hidden=""/);
  });
});
