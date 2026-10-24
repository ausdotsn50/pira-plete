import { FromToMarker } from "./FromToMarker";
import { NewTripLink } from "./NewTripLink";

type TripHeaderProps = { from: string; to: string };

/** The civic band on trip options (H03, H04): "New trip", then From and To. */
export function TripHeader({ from, to }: TripHeaderProps) {
  return (
    <header className="on-civic flex shrink-0 flex-col gap-2.5 bg-civic px-5 pt-2 pb-5 text-on-fill">
      <NewTripLink />
      <div className="flex gap-3">
        <div className="pt-5">
          <FromToMarker tone="civic" length={25} />
        </div>
        <dl className="flex grow flex-col gap-2.5">
          <div className="flex flex-col">
            <dt className="caption text-civic-subtext">From</dt>
            <dd className="header-value">{from}</dd>
          </div>
          <div className="flex flex-col">
            <dt className="caption text-civic-subtext">To</dt>
            <dd className="header-value">{to}</dd>
          </div>
        </dl>
      </div>
    </header>
  );
}
