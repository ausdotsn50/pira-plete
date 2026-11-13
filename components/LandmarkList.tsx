// Part of the TripSearch island.
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import type { Landmark } from "@/lib/search";
import { savedDetail } from "@/lib/shortcuts";

import { cx } from "./cx";
import { ROW, ROW_ICON, ROW_TEXT } from "./search-row";
import { moveIndex } from "./trip-search-state";

type LandmarkListProps = {
  /** The question the list answers, read out when focus enters it. */
  label: string;
  landmarks: readonly Landmark[];
  /** The location-outline pin before each name, rendered on the server. */
  icon: ReactNode;
  /** The names saved on this phone, by landmark id. */
  savedNames?: ReadonlyMap<string, string>;
  /** The bookmark before a saved place's name, rendered on the server. */
  savedIcon?: ReactNode;
  /** The landmark already picked for the field being filled, if any. */
  selectedId?: string;
  /** The landmark whose trip is opening: its row stays lit until it does. */
  pendingId?: string;
  onPick: (landmark: Landmark) => void;
  /** Up from the first option: hand focus back to the search field. */
  onLeaveTop?: () => void;
};

/**
 * The row whose trip is opening (board 5B): a tint as a rounded tile behind
 * it, 8px past the icon and the text on each side and 3px in from the row's
 * top and bottom, so it reads as a press, not a band across the list. The
 * row's own content doesn't move. The top bar says the trip is loading;
 * this only says which place was tapped.
 */
const OPENING =
  "relative isolate before:absolute before:-inset-x-2 before:inset-y-0.75 before:-z-10 before:rounded-control before:bg-action-tint";

/**
 * Search results, one row each: a pin, the name, and the routes it's on
 * underneath, or for a saved place a bookmark, its saved name, and the
 * landmark underneath. A keyboard-accessible listbox: Tab or Down
 * from the search field reaches it, Up, Down, Home and End move, Enter or
 * Space picks, and a tap or click picks too. Only one option at a time can
 * be tabbed to.
 */
export function LandmarkList({
  label,
  landmarks,
  icon,
  savedNames,
  savedIcon,
  selectedId,
  pendingId,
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
      {landmarks.map((landmark, index) => {
        const savedAs = savedNames?.get(landmark.id);
        const detail = savedAs
          ? savedDetail(savedAs, landmark)
          : (landmark.detail ?? landmark.routes?.join(", "));
        return (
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
            className={cx(
              ROW,
              "group min-h-control text-ink",
              landmark.id === pendingId && OPENING,
            )}
          >
            <span aria-hidden="true" className={ROW_ICON}>
              {savedAs ? savedIcon : icon}
            </span>
            <span className={cx(ROW_TEXT, "py-2.5")}>
              <span className="body group-aria-selected:font-bold">
                {savedAs ?? landmark.name}
              </span>
              {detail && <span className="small text-muted">{detail}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
