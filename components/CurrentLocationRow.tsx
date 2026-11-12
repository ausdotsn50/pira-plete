// "Current location" with the place below it, on the search and when saving a
// place, and what the tap found out right under the row.
import type { ReactNode } from "react";

import { cx } from "./cx";
import { ACTION_ROW, ROW_ICON, ROW_INDENT, ROW_TEXT } from "./search-row";

type CurrentLocationRowProps = {
  /** The locate-outline icon in action, rendered on the server. */
  icon: ReactNode;
  /** The landmark nearby, when location was already allowed. */
  near?: string;
  locating: boolean;
  /** Why it couldn't find a landmark; empty otherwise. */
  message: string;
  onClick: () => void;
};

export function CurrentLocationRow({
  icon,
  near,
  locating,
  message,
  onClick,
}: CurrentLocationRowProps) {
  return (
    <>
      <button
        type="button"
        onClick={onClick}
        disabled={locating}
        className={ACTION_ROW}
      >
        <span aria-hidden="true" className={ROW_ICON}>
          {icon}
        </span>
        <span className={cx(ROW_TEXT, "py-2")}>
          <span className="caption text-muted">Current location</span>
          <span className="action">
            {locating ? "Locating…" : (near ?? "Use my location")}
          </span>
        </span>
      </button>
      <p
        role="status"
        className={cx(ROW_INDENT, "small text-muted", message && "py-2")}
      >
        {message}
      </p>
    </>
  );
}
