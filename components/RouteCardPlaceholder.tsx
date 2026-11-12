// A grey bar of the placeholder, with a soft shine passing across it.
const BAR =
  "block rounded-[6px] bg-[linear-gradient(90deg,var(--divider),var(--ground),var(--divider))] bg-size-[200%_100%] motion-safe:animate-shimmer";

/**
 * The trip options while they load: the line above the cards and one card,
 * in the shape of RouteOptionCard, so nothing jumps when the fare arrives.
 * Screen readers hear "Loading the trip" once.
 */
export function RouteCardPlaceholder() {
  return (
    <div aria-busy="true" className="flex flex-col">
      <p className="sr-only">Loading the trip</p>
      <span aria-hidden="true" className={`${BAR} mt-4 mb-2 h-3.5 w-2/5`} />
      <div
        aria-hidden="true"
        className="flex flex-col rounded-card border-2 border-divider"
      >
        <div className="flex justify-between gap-4 px-4 pt-4 pb-3.5">
          <div className="flex flex-col gap-2.5">
            <span className={`${BAR} h-4.5 w-28`} />
            <span className={`${BAR} h-3.5 w-40`} />
          </div>
          <div className="flex flex-col items-end gap-2.5">
            <span className={`${BAR} h-7 w-24`} />
            <span className={`${BAR} h-3.5 w-28`} />
          </div>
        </div>
        <div className="flex min-h-tap items-center justify-between border-t border-divider px-4">
          <span className={`${BAR} h-3.5 w-32`} />
          <span className={`${BAR} h-3.5 w-16`} />
        </div>
      </div>
    </div>
  );
}
