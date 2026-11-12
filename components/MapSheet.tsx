import type { ReactNode } from "react";

import { cx } from "./cx";
import { MapCredit } from "./MapCredit";

type MapSheetProps = {
  /** What the sheet is, for screen readers ("Trip search", "Routes"). */
  label: string;
  /**
   * "fit": as tall as its content, at the bottom (the home). "tall": from
   * about a quarter down the screen, scrolling inside (the routes list).
   */
  size?: "fit" | "tall";
  /**
   * Small print just above the map credit, like a source. It brings its own
   * space above. The credit sits 2px under it: both say where things come
   * from, so they read as one block of small print, with just enough apart
   * that a source wrapping onto two lines still reads as its own item.
   */
  footnote?: ReactNode;
  children: ReactNode;
};

/**
 * The white sheet over the map, with 24px top corners, ending with the map's
 * credit. The map frames its routes above whichever sheet the page shows, by
 * measuring the element marked data-map-sheet.
 */
export function MapSheet({
  label,
  size = "fit",
  footnote,
  children,
}: MapSheetProps) {
  return (
    <section
      aria-label={label}
      data-map-sheet={size}
      className={cx(
        "absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-sheet border-t border-line bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))]",
        size === "tall" && "top-[23dvh] overflow-y-auto",
      )}
    >
      {children}
      {footnote}
      <MapCredit className={footnote ? "mt-0.5" : undefined} />
    </section>
  );
}
