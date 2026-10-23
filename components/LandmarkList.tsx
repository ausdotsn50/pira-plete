// Part of the TripSearch island.
import { useRef, useState, type KeyboardEvent } from "react";

import type { Landmark } from "@/lib/search";

import { moveIndex } from "./trip-search-state";

type LandmarkListProps = {
  /** The question the list answers, read out when focus enters it. */
  label: string;
  /** Above the list, for example "Tacloban City – Marasbaras, in route order". */
  heading?: string;
  landmarks: readonly Landmark[];
  /** The landmark already picked for the field being filled, if any. */
  selectedId?: string;
  onPick: (landmark: Landmark) => void;
  /** Up from the first option: hand focus back to the search field. */
  onLeaveTop?: () => void;
};

/**
 * Landmarks on a grey spine, as a keyboard-accessible listbox: Tab or Down
 * from the search field reaches it, Up, Down, Home and End move, Enter or
 * Space picks, and a tap or click picks too. Only one option at a time can
 * be tabbed to.
 */
export function LandmarkList({
  label,
  heading,
  landmarks,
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
    <div className="flex flex-col">
      {heading && (
        <h2 className="caption pt-3.5 pb-1.5 text-kerb">{heading}</h2>
      )}
      <div className="relative">
        <span
          aria-hidden="true"
          className="absolute top-6 bottom-6 left-1.75 w-1 rounded-[2px] bg-spine"
        />
        <ul role="listbox" aria-label={label} className="relative">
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
              className="flex min-h-control cursor-pointer items-center gap-4 text-asphalt aria-selected:font-bold"
            >
              <span
                aria-hidden="true"
                className="flex w-4.5 shrink-0 justify-center"
              >
                <span className="size-3 rounded-full border-3 border-asphalt bg-surface" />
              </span>
              <span className="flex-1 border-b border-divider py-3">
                {landmark.name}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
