import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { centavos } from "@/lib/types";

import { Money } from "./Money";

describe("Money", () => {
  it("shows the fare in tabular figures", () => {
    expect(renderToStaticMarkup(<Money amount={centavos(1525)} />)).toBe(
      '<span class="tabular-nums">₱15.25</span>',
    );
  });

  it("adds a type style", () => {
    expect(
      renderToStaticMarkup(
        <Money amount={centavos(1525)} className="fare-display" />,
      ),
    ).toBe('<span class="tabular-nums fare-display">₱15.25</span>');
  });
});
