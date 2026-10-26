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
  children: ReactNode;
};

/**
 * The white sheet over the map, with 24px top corners, ending with the map's
 * credit. The map frames its routes above whichever sheet the page shows, by
 * measuring the element marked data-map-sheet.
 */
export function MapSheet({ label, size = "fit", children }: MapSheetProps) {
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
      <MapCredit />
    </section>
  );
}
