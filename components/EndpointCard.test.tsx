// The From and To fields in each state, rendered to HTML.
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { EndpointCard } from "./EndpointCard";

const card = (props: Partial<ComponentProps<typeof EndpointCard>>) =>
  renderToStaticMarkup(
    <EndpointCard
      active="from"
      fromNear={false}
      query=""
      focusField={false}
      inputRef={null}
      listId="landmark-list"
      marker={null}
      clearIcon={<span>clear</span>}
      onFocusFrom={() => {}}
      onFocusTo={() => {}}
      onType={() => {}}
      onInputKeyDown={() => {}}
      onClearQuery={() => {}}
      onClearFrom={() => {}}
      {...props}
    />,
  );

const CLEAR_FROM = 'aria-label="Clear where you board"';
const CLEAR_TO = 'aria-label="Clear where you’re going"';

describe("EndpointCard", () => {
  it("has no × on an empty field", () => {
    const markup = card({});
    expect(markup).not.toContain(CLEAR_FROM);
    expect(markup).not.toContain(CLEAR_TO);
  });

  it("shows what's typed, with a × to clear it", () => {
    const markup = card({ query: "rob" });
    expect(markup).toContain('value="rob"');
    expect(markup).toContain(`${CLEAR_FROM} class="flex size-tap`);
    expect(markup).toContain("<span>clear</span>");
  });

  it("shows where you board in bold once picked, with a × to clear it", () => {
    const markup = card({ active: "to", from: "Robinsons" });
    expect(markup).toContain(
      '<span class="sr-only">From: </span><span class="font-bold">Robinsons</span>',
    );
    expect(markup).toContain(CLEAR_FROM);
    expect(markup).not.toContain(CLEAR_TO);
    expect(markup).toContain('placeholder="Where are you going?"');
  });

  it("gives To its own × once something is typed there", () => {
    const markup = card({ active: "to", from: "Robinsons", query: "sav" });
    expect(markup).toContain(CLEAR_FROM);
    expect(markup).toContain(CLEAR_TO);
  });

  it('reads "Your location, near …" when From came from your location', () => {
    const markup = card({
      active: "to",
      from: "Redemptorist Church",
      fromNear: true,
    });
    expect(markup).toContain(
      '<span class="font-bold">Your location</span><span class="text-[13px] text-kerb">near Redemptorist Church</span>',
    );
  });

  it("puts the caret in a field that appears after the commuter acts", () => {
    expect(card({ active: "to", from: "Robinsons", focusField: true })).toMatch(
      /<input[^>]*autofocus=""/,
    );
  });
});
