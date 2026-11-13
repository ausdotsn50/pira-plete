import { cx } from "./cx";

type RideStopsProps = {
  /** The stops' names in order. */
  names: readonly string[];
  /** A short second line for each stop, such as its km on the matrix. */
  details?: readonly string[];
  /**
   * "ride": from boarding to getting off, and screen readers hear which end
   * is which. "loop": a route's stops or streets round its loop, from its
   * terminal and back.
   */
  kind?: "ride" | "loop";
};

/**
 * Landmarks in order, as a list with a line down the side (CSS only): the
 * stops a ride passes on the Info tab (board F4), or a route's stops or
 * streets on its page (boards 2B and 2C).
 *
 * After the DavaoGo stop list: a 1.5px hairline through small dots, 6px for
 * the places in between and 8px teal for the two ends; the ends bold, the
 * rest muted. Every dot sits in one 16px column, so every name starts on the
 * same line whatever its dot's size.
 */
export function RideStops({ names, details, kind = "ride" }: RideStopsProps) {
  return (
    <ol className="flex flex-col">
      {names.map((name, i) => {
        const end = i === 0 || i === names.length - 1;
        const detail = details?.[i];
        return (
          <li
            key={`${i}-${name}`}
            // A name that wraps keeps its dot beside its first line: rows
            // start at the top, 7.5px down, so a one-line row still sits in
            // the middle of its 36px.
            className="relative flex min-h-9 items-start gap-3 py-[7.5px]"
          >
            {/* The line between stops, behind the dots: from this dot to the
                next one, a row further down. */}
            {i < names.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-[18px] left-[7.25px] h-full w-[1.5px] bg-handle"
              />
            )}
            <span
              aria-hidden="true"
              // As tall as the first line of the name (15px at 1.4).
              className="relative flex h-[21px] w-4 shrink-0 items-center justify-center"
            >
              <span
                className={cx(
                  "rounded-full",
                  end ? "size-2 bg-action" : "size-1.5 bg-strip-line",
                )}
              />
            </span>
            <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
              <span
                className={cx("secondary", end ? "font-bold" : "text-muted")}
              >
                {name}
                {kind === "ride" && i === 0 && (
                  <span className="sr-only">, where you board</span>
                )}
                {kind === "ride" && i === names.length - 1 && (
                  <span className="sr-only">, where you get off</span>
                )}
              </span>
              {detail && (
                <span className="caption shrink-0 text-muted tabular-nums">
                  {detail}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
