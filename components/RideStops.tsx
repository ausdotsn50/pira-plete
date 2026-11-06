import { cx } from "./cx";

type RideStopsProps = {
  /** The stops' names in order. */
  names: readonly string[];
  /** A short second line for each stop, such as its km on the matrix. */
  details?: readonly string[];
  /**
   * "ride": from boarding to getting off, with both ends marked. "loop": a
   * route's stops round its loop, all alike.
   */
  kind?: "ride" | "loop";
};

/**
 * Landmarks in order, as a list with a line down the side (CSS only): the
 * stops a ride passes on the Info tab, or a route's stops on its page.
 */
export function RideStops({ names, details, kind = "ride" }: RideStopsProps) {
  return (
    <ol className="flex flex-col">
      {names.map((name, i) => {
        const end = kind === "ride" && (i === 0 || i === names.length - 1);
        const detail = details?.[i];
        return (
          <li
            key={`${i}-${name}`}
            className="relative flex min-h-9 items-center gap-3 pl-1"
          >
            {/* The line between stops, behind the dots. */}
            {i < names.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-[11px] h-full w-0.5 bg-strip-line"
              />
            )}
            <span
              aria-hidden="true"
              className={cx(
                "relative size-3.5 shrink-0 rounded-full border-2",
                end
                  ? "border-action bg-action"
                  : "border-strip-line bg-surface",
              )}
            />
            <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
              <span className={cx("secondary", end && "font-bold")}>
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
