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
  it("sits on white under a rule, with no card around it", () => {
    const markup = card({});
    expect(markup).toMatch(/^<div class="[^"]*border-b border-line bg-surface/);
    expect(markup).not.toContain("rounded-card");
  });

  it("gives every field the same 1.5px border: action on the active one", () => {
    const markup = card({ active: "to", from: "Robinsons" });
    const fields = [
      ...markup.matchAll(
        /rounded-field border-\(length:--border-mid\) ([^"]+)"/g,
      ),
    ].map((match) => match[1]);
    expect(fields).toEqual([
      "border-line bg-surface",
      "border-action bg-surface",
    ]);
  });

  it("greys out To while there's nowhere to board", () => {
    expect(card({})).toContain("border-ground bg-ground");
  });

  it("keeps a filled To open while where you board is empty", () => {
    const markup = card({ to: "SaveMore" });
    expect(markup).not.toContain("border-ground bg-ground");
    expect(markup).not.toContain('disabled=""');
  });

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
      '<span class="sr-only">From: </span><span class="w-full truncate font-bold">Robinsons</span>',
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
      '<span class="font-bold">Your location</span><span class="truncate text-[13px] text-muted">near Redemptorist Church</span>',
    );
  });

  it("cuts off a long name on one line instead of wrapping in the field", () => {
    const name = "National Irrigation Administration Regional Office VIII";
    const markup = card({ active: "from", from: "Robinsons", to: name });
    expect(markup).toContain(`<span class="w-full truncate font-bold">${name}`);
  });

  it("puts the caret in a field that appears after the commuter acts", () => {
    expect(card({ active: "to", from: "Robinsons", focusField: true })).toMatch(
      /<input[^>]*autofocus=""/,
    );
  });
});
