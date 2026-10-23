// The static pieces of the trip search screen, rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppHeader } from "./AppHeader";
import { Button, ButtonLink } from "./Button";
import { ErrorPanel } from "./ErrorPanel";
import { FromToMarker } from "./FromToMarker";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { SearchFooter } from "./SearchFooter";

const html = (node: React.ReactElement) => renderToStaticMarkup(node);

describe("Logo", () => {
  it("is the placeholder P in the yellow circle, then the name", () => {
    const markup = html(<Logo />);
    expect(markup).toContain(
      'aria-hidden="true" class="grid size-logo-mark shrink-0 place-items-center rounded-full bg-wheel',
    );
    expect(markup).toMatch(/text-asphalt">P<\/span>/);
    expect(markup).toContain('<span class="wordmark">Pira Plete</span>');
  });
});

describe("AppHeader", () => {
  it("is the civic band with the logo, leaving room for the card to overlap", () => {
    const markup = html(<AppHeader />);
    expect(markup).toMatch(
      /^<header class="on-civic [^"]*bg-civic[^"]*pb-14\.5"/,
    );
    expect(markup).toContain("Pira Plete");
  });

  it("is a plain band without the overlap", () => {
    expect(html(<AppHeader overlap={false} />)).toMatch(/pb-4\.5"/);
  });
});

describe("FromToMarker", () => {
  it("is decorative and sized to the dotted line", () => {
    const markup = html(<FromToMarker />);
    expect(markup).toMatch(/^<span aria-hidden="true"[^>]*style="height:80px"/);
    expect(markup).toContain("border-marker-dots");
    expect(markup).toContain('style="height:35px"');
  });

  it("is white with lighter dots on the blue header", () => {
    const markup = html(<FromToMarker tone="civic" length={25} />);
    expect(markup).toContain("text-on-fill");
    expect(markup).toContain("border-civic-dots");
    expect(markup).toContain('style="height:70px"');
  });
});

describe("Button", () => {
  it("is a 48px civic pill by default", () => {
    const markup = html(<Button>Try again</Button>);
    expect(markup).toMatch(/^<button type="button" class="[^"]*rounded-pill/);
    expect(markup).toContain("min-h-control ");
    expect(markup).toContain("bg-civic text-on-fill");
  });

  it("has an outline look and a compact size", () => {
    const markup = html(
      <Button variant="outline" size="compact">
        Pick on map
      </Button>,
    );
    expect(markup).toContain("border-2 border-civic bg-surface text-civic");
    expect(markup).toContain("min-h-tap pr-4.5 pl-3.5");
  });

  it("is a quiet underlined link in the text look", () => {
    const markup = html(
      <ButtonLink href="/landmark-missing" variant="text">
        Landmark missing?
      </ButtonLink>,
    );
    expect(markup).toMatch(/^<a class="[^"]*text-kerb underline/);
    expect(markup).toContain('href="/landmark-missing"');
  });

  it("puts the icon before the label", () => {
    const markup = html(
      <Button icon={<Icon name="location-outline" size={18} tone="civic" />}>
        Show on map
      </Button>,
    );
    expect(markup).toMatch(/<svg[^>]*width="18"[\s\S]*<\/svg>Show on map/);
  });
});

describe("ErrorPanel", () => {
  it("says the route data couldn't load, with the fix, as an alert", () => {
    const markup = html(<ErrorPanel action={<Button>Try again</Button>} />);
    expect(markup).toMatch(/^<div role="alert"/);
    expect(markup).toContain("Couldn’t load route data");
    expect(markup).toContain("Check your connection, then try again.");
    expect(markup).toContain(">Try again</button>");
  });

  it("has no button when there's no action", () => {
    expect(html(<ErrorPanel />)).not.toContain("<button");
  });
});

describe("SearchFooter", () => {
  it("links to the two placeholder pages", () => {
    const markup = html(<SearchFooter />);
    expect(markup).toMatch(/href="\/pick-on-map"[\s\S]*Pick on map/);
    expect(markup).toMatch(
      /href="\/landmark-missing"[\s\S]*Landmark missing\?/,
    );
  });
});
