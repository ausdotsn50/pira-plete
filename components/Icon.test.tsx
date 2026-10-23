import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Icon, IconSvg } from "./Icon";
import { warningOutline } from "./icons.generated";

describe("Icon", () => {
  it("inlines the Ionicons markup in an svg that draws in currentColor", () => {
    const html = renderToStaticMarkup(<Icon name="chevron-back" />);
    expect(html).toMatch(/^<svg [^>]*viewBox="0 0 512 512"/);
    expect(html).toContain('fill="currentColor"');
    // From the Ionicons file itself: the outline draws in currentColor too.
    expect(html).toContain(
      '<path d="M328 112 184 256l144 144" fill="none" stroke="currentColor"',
    );
  });

  it("is 20 px and asphalt by default", () => {
    const html = renderToStaticMarkup(<Icon name="cash-outline" />);
    expect(html).toContain('width="20" height="20"');
    expect(html).toContain('class="text-asphalt"');
  });

  it("takes a size, a tone and extra classes", () => {
    const html = renderToStaticMarkup(
      <Icon name="location" size={32} tone="civic" className="shrink-0" />,
    );
    expect(html).toContain('width="32" height="32"');
    expect(html).toContain('class="text-civic shrink-0"');
  });

  it("is hidden from screen readers and keyboard focus", () => {
    const html = renderToStaticMarkup(<Icon name="warning-outline" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
  });

  it("draws a single icon's file the same way with IconSvg", () => {
    expect(
      renderToStaticMarkup(
        <IconSvg svg={warningOutline} size={22} tone="sail" />,
      ),
    ).toBe(
      renderToStaticMarkup(
        <Icon name="warning-outline" size={22} tone="sail" />,
      ),
    );
  });

  it("only takes the app's Ionicons", () => {
    // @ts-expect-error: "airplane" is an Ionicon, but not one the app uses.
    expect(() => renderToStaticMarkup(<Icon name="airplane" />)).toThrow(
      '"airplane" is not one of the app\'s Ionicons',
    );
  });
});
