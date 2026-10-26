// The static pieces of the trip search screen, rendered to HTML.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AppHeader } from "./AppHeader";
import { Button, ButtonLink } from "./Button";
import { ErrorPanel } from "./ErrorPanel";
import { FromToMarker } from "./FromToMarker";
import { Icon } from "./Icon";
import { Logo } from "./Logo";

const html = (node: React.ReactElement) => renderToStaticMarkup(node);

describe("Logo", () => {
  it("is the placeholder P in the coral circle, then the name", () => {
    const markup = html(<Logo />);
    expect(markup).toContain(
      'aria-hidden="true" class="grid size-logo-mark shrink-0 place-items-center rounded-full bg-accent',
    );
    expect(markup).toMatch(/text-ink">P<\/span>/);
    expect(markup).toContain('<span class="wordmark">Pira Plete</span>');
  });
});

describe("AppHeader", () => {
  it("is a slim action band with the logo", () => {
    const markup = html(<AppHeader />);
    expect(markup).toMatch(/^<header class="on-action [^"]*bg-action[^"]*py-3/);
    expect(markup).toContain("Pira Plete");
  });
});

describe("FromToMarker", () => {
  it("is decorative and sized to the dotted line", () => {
    const markup = html(<FromToMarker />);
    expect(markup).toMatch(/^<span aria-hidden="true"[^>]*style="height:80px"/);
    expect(markup).toContain("border-marker-dots");
    expect(markup).toContain('style="height:35px"');
  });

  it("is white with lighter dots on an action fill", () => {
    const markup = html(<FromToMarker tone="action" length={25} />);
    expect(markup).toContain("text-on-fill");
    expect(markup).toContain("border-action-dots");
    expect(markup).toContain('style="height:70px"');
  });
});

describe("Button", () => {
  it("is a 48px action pill by default", () => {
    const markup = html(<Button>Try again</Button>);
    expect(markup).toMatch(/^<button type="button" class="[^"]*rounded-pill/);
    expect(markup).toContain("min-h-control ");
    expect(markup).toContain("bg-action text-on-fill");
  });

  it("has an outline look and a compact size", () => {
    const markup = html(
      <Button variant="outline" size="compact">
        Pick on map
      </Button>,
    );
    expect(markup).toContain("border-2 border-action bg-surface text-action");
    expect(markup).toContain("min-h-tap pr-4.5 pl-3.5");
  });

  it("is a quiet underlined link in the text look", () => {
    const markup = html(
      <ButtonLink href="/landmark-missing" variant="text">
        Landmark missing?
      </ButtonLink>,
    );
    expect(markup).toMatch(/^<a class="[^"]*text-muted underline/);
    expect(markup).toContain('href="/landmark-missing"');
  });

  it("puts the icon before the label", () => {
    const markup = html(
      <Button icon={<Icon name="location-outline" size={18} tone="action" />}>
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
