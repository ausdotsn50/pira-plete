"use client";

// Equal tabs (the design system's Tabs): Fare and Info under the trip-detail
// head, Suggestions, Saved and Recent on the search. The WAI-ARIA tabs pattern.
// The panels are passed in; only which one shows lives here.
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cx } from "./cx";

/**
 * The tab a key moves to from `index`, of `count`: Left and Right step and
 * wrap round, Home and End go to the ends. Undefined for any other key.
 */
export function tabAfterKey(
  key: string,
  index: number,
  count: number,
): number | undefined {
  if (key === "ArrowRight") return (index + 1) % count;
  if (key === "ArrowLeft") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return undefined;
}

type TabsProps = {
  /** The tablist's accessible name ("Trip details"). */
  label: string;
  /** Each tab's id (for its element ids), label and panel. */
  tabs: { id: string; label: string; panel: ReactNode }[];
  /** The space around each panel's content. */
  panelClassName?: string;
  /** Smaller and lighter, so the entries below read first (the search). */
  quiet?: boolean;
};

export function Tabs({
  label,
  tabs,
  panelClassName = "pt-4",
  quiet = false,
}: TabsProps) {
  const [selected, setSelected] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  // Moving with the keys selects the tab too, and focus goes with it.
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = tabAfterKey(event.key, selected, tabs.length);
    if (next === undefined) return;
    event.preventDefault();
    setSelected(next);
    buttons.current[next]?.focus();
  };

  return (
    <div className="flex flex-col">
      <div
        role="tablist"
        aria-label={label}
        className="grid auto-cols-fr grid-flow-col border-b border-divider"
      >
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(button) => {
              buttons.current[i] = button;
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={i === selected}
            aria-controls={`panel-${tab.id}`}
            // Only the selected tab is in the Tab order; arrows move between.
            tabIndex={i === selected ? 0 : -1}
            onClick={() => setSelected(i)}
            onKeyDown={onKeyDown}
            className={cx(
              "min-h-tap border-b-(length:--border-tab)",
              quiet ? "text-[15px]" : "text-[16px]",
              i === selected
                ? cx(
                    "border-action text-ink",
                    quiet ? "font-semibold" : "font-bold",
                  )
                : cx(
                    "border-transparent text-muted",
                    quiet ? "font-normal" : "font-semibold",
                  ),
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          hidden={i !== selected}
          tabIndex={0}
          className={panelClassName}
        >
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
