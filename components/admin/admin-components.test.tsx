import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { needsText } from "@/lib/admin/store";

import { Banner } from "./Banner";
import { StatusTag } from "./StatusTag";

describe("the routes list (UC15, board 9A)", () => {
  it("says what a route still needs in a few words, or Nothing", () => {
    expect(needsText(["matrix_stops", "route_line", "fare_period"])).toBe(
      "Stops, line, fare guide",
    );
    expect(needsText(["route_line"])).toBe("Line");
    expect(needsText([])).toBe("Nothing");
  });

  it("tags a route's status in words, published in green", () => {
    const published = renderToStaticMarkup(<StatusTag status="published" />);
    expect(published).toContain("bg-field-tint text-field");
    expect(published).toContain(">Published</span>");
    expect(renderToStaticMarkup(<StatusTag status="draft" />)).toContain(
      ">Draft</span>",
    );
  });
});

describe("a page's message (board 10B)", () => {
  it("reads an error out at once, with its second line, and can take focus", () => {
    const html = renderToStaticMarkup(
      <Banner kind="error" title="Email or password is wrong">
        Check both, then try again.
      </Banner>,
    );
    expect(html).toMatch(/^<div role="alert" tabindex="-1"/);
    expect(html).toContain("border-error");
    expect(html).toContain(">Email or password is wrong</p>");
    expect(html).toContain(">Check both, then try again.</p>");
  });

  it("reads information and done out politely, in teal and green", () => {
    const info = renderToStaticMarkup(
      <Banner kind="info" title="Your session has ended" />,
    );
    expect(info).toMatch(/^<div role="status"/);
    expect(info).toContain("border-action bg-action-tint");
    const done = renderToStaticMarkup(
      <Banner kind="done" title="You have signed out" />,
    );
    expect(done).toContain("border-field bg-field-tint");
  });

  it("can be a quiet line, with no box, for the sign-in page", () => {
    const html = renderToStaticMarkup(
      <Banner kind="error" title="Email or password is wrong" quiet>
        Check both, then try again.
      </Banner>,
    );
    expect(html).toMatch(
      /^<div role="alert" tabindex="-1" class="flex items-start gap-2/,
    );
    expect(html).not.toContain("border-error");
    expect(html).toContain("text-error");
  });
});
