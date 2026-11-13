// Grey, with a soft shine passing across it.
const SHINE =
  "bg-[linear-gradient(90deg,var(--divider),var(--ground),var(--divider))] bg-size-[200%_100%] motion-safe:animate-shimmer";
// A grey bar of the placeholder, standing in for a line of text.
const BAR = `block rounded-[6px] ${SHINE}`;

/**
 * The trip options' heading and trip line while they load, in the sheet's
 * header as the real ones are, each bar in a box of its text's line height.
 */
export function TripHeadingPlaceholder() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-1 pb-4">
      {/* 22px at 1.2, then 14px at 1.4. */}
      <span className="flex h-[26.4px] items-center">
        <span className={`${BAR} h-5 w-56`} />
      </span>
      <span className="flex h-[19.6px] items-center">
        <span className={`${BAR} h-3.5 w-48`} />
      </span>
    </div>
  );
}

/**
 * The trip options while they load: one card in the shape of
 * RouteOptionCard, each bar in a box of its text's line height, so nothing
 * jumps when the fare arrives. Screen readers hear "Loading the trip" once.
 */
export function RouteCardPlaceholder() {
  return (
    <div aria-busy="true" className="flex flex-col">
      <p className="sr-only">Loading the trip</p>
      <div
        aria-hidden="true"
        className="flex flex-col rounded-card border-2 border-divider"
      >
        {/* 1px less padding: the border is 2px here, 1px plus an outline on
            the card. */}
        <div className="flex items-center gap-3 px-3.75 py-2.75">
          {/* The thumbnail, with its own corners. */}
          <span className={`block h-12 w-16 shrink-0 rounded-field ${SHINE}`} />
          <div className="flex flex-1 flex-col">
            {/* 16px at 1.4, then two 13px lines at 1.4. */}
            <span className="flex h-[22.4px] items-center">
              <span className={`${BAR} h-4 w-28`} />
            </span>
            <span className="flex h-[18.2px] items-center">
              <span className={`${BAR} h-3 w-20`} />
            </span>
            <span className="flex h-[18.2px] items-center">
              <span className={`${BAR} h-3 w-28`} />
            </span>
          </div>
          <div className="flex flex-col items-end">
            {/* 20px at 1.2, then 13px at 1.4. */}
            <span className="flex h-6 items-center">
              <span className={`${BAR} h-5 w-16`} />
            </span>
            <span className="flex h-[18.2px] items-center">
              <span className={`${BAR} h-3 w-12`} />
            </span>
          </div>
        </div>
        <div className="flex min-h-tap items-center justify-between border-t border-divider px-3.75">
          <span className={`${BAR} h-3 w-28`} />
          <span className={`${BAR} h-3.5 w-16`} />
        </div>
      </div>
    </div>
  );
}

/**
 * The fare source's line while the options load, in MapSheet's footnote, so
 * the map credit sits where it will once the page arrives.
 */
export function FareSourcePlaceholder() {
  return (
    <span aria-hidden="true" className="mt-5 flex h-[15.4px] items-center">
      <span className={`${BAR} h-2.5 w-64`} />
    </span>
  );
}
