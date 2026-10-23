// Part of the TripSearch island.
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import type { Landmark } from "@/lib/search";

import { cx } from "./cx";
import { ROW, ROW_ICON, ROW_TEXT } from "./search-row";
import { moveIndex } from "./trip-search-state";

type LandmarkListProps = {
  /** The question the list answers, read out when focus enters it. */
  label: string;
  landmarks: readonly Landmark[];
  /** The location-outline pin before each name, rendered on the server. */
  icon: ReactNode;
  /** The landmark already picked for the field being filled, if any. */
  selectedId?: string;
  onPick: (landmark: Landmark) => void;
  /** Up from the first option: hand focus back to the search field. */
  onLeaveTop?: () => void;
};

/**
 * Search results, one row each: a pin, the name, and the routes it's on
 * underneath. A keyboard-accessible listbox: Tab or Down
 * from the search field reaches it, Up, Down, Home and End move, Enter or
 * Space picks, and a tap or click picks too. Only one option at a time can
 * be tabbed to.
 */
export function LandmarkList({
  label,
  landmarks,
  icon,
  selectedId,
  onPick,
  onLeaveTop,
}: LandmarkListProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const options = useRef<(HTMLLIElement | null)[]>([]);
  // Typing can shorten the list under the option that was last focused.
  const tabbable = Math.min(activeIndex, landmarks.length - 1);

  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>, index: number) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const landmark = landmarks[index];
      if (landmark) onPick(landmark);
      return;
    }
    if (event.key === "ArrowUp" && index === 0 && onLeaveTop) {
      event.preventDefault();
      onLeaveTop();
      return;
    }
    const next = moveIndex(event.key, index, landmarks.length);
    if (next === undefined) return;
    event.preventDefault();
    setActiveIndex(next);
    options.current[next]?.focus();
  };

  return (
    <ul role="listbox" aria-label={label}>
      {landmarks.map((landmark, index) => (
        <li
          key={landmark.id}
          ref={(element) => {
            options.current[index] = element;
          }}
          role="option"
          aria-selected={landmark.id === selectedId}
          tabIndex={index === tabbable ? 0 : -1}
          onClick={() => onPick(landmark)}
          onKeyDown={(event) => onKeyDown(event, index)}
          onFocus={() => setActiveIndex(index)}
          className={cx(ROW, "group min-h-control text-asphalt")}
        >
          <span aria-hidden="true" className={ROW_ICON}>
            {icon}
          </span>
          <span className={cx(ROW_TEXT, "py-2.5")}>
            <span className="body group-aria-selected:font-bold">
              {landmark.name}
            </span>
            {landmark.routes && landmark.routes.length > 0 && (
              <span className="small text-kerb">
                {landmark.routes.join(", ")}
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
