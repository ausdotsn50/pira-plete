// Part of the TripSearch island.
import type { ReactNode } from "react";

import { cx } from "./cx";
import type { Field } from "./trip-search-state";

type EndpointCardProps = {
  active: Field;
  /** The landmark picked as where you board. */
  from?: string;
  /** From came from "Use my location": it reads "Your location, near …". */
  fromNear: boolean;
  /** The id of the landmark list the fields fill. */
  listId: string;
  /** The FromToMarker, rendered on the server. */
  marker: ReactNode;
  onFocusFrom: () => void;
  onFocusTo: () => void;
};

const FIELD =
  "flex h-control-lg w-full cursor-pointer flex-col items-start justify-center rounded-field px-3.5 text-left text-[16px] text-asphalt disabled:cursor-default";

// The field the list is filling has a 2px civic border; a filled one is
// white with a 1px line; an empty one waiting its turn sits on shoulder.
const fieldLook = (active: boolean, filled: boolean) =>
  active
    ? "border-2 border-civic bg-surface"
    : filled
      ? "border border-line bg-surface"
      : "border border-shoulder bg-shoulder";

/**
 * The From and To fields beside the marker, on a white card that overlaps
 * the header by 42px. The fields are buttons that open the list below; there
 * is no text input, no Swap and no Show fare button.
 */
export function EndpointCard({
  active,
  from,
  fromNear,
  listId,
  marker,
  onFocusFrom,
  onFocusTo,
}: EndpointCardProps) {
  return (
    <div className="mx-4 -mt-10.5 flex shrink-0 gap-2.5 rounded-card border border-line bg-surface py-3.5 pr-3.5 pl-3">
      <div className="pt-4">{marker}</div>
      <div className="flex min-w-0 flex-grow flex-col gap-2">
        <button
          type="button"
          aria-expanded={active === "from"}
          aria-controls={listId}
          onClick={onFocusFrom}
          className={cx(FIELD, fieldLook(active === "from", !!from))}
        >
          <span className="sr-only">From: </span>
          {from && fromNear ? (
            <span className="flex flex-col leading-[1.25]">
              <span className="font-bold">Your location</span>
              <span className="text-[13px] text-kerb">near {from}</span>
            </span>
          ) : from ? (
            <span className="font-bold">{from}</span>
          ) : (
            <span className="text-kerb">Where do you board?</span>
          )}
        </button>
        <button
          type="button"
          aria-expanded={active === "to"}
          aria-controls={listId}
          disabled={!from}
          onClick={onFocusTo}
          className={cx(FIELD, fieldLook(active === "to", false))}
        >
          <span className="sr-only">To: </span>
          <span className="text-kerb">Where are you going?</span>
        </button>
      </div>
    </div>
  );
}
