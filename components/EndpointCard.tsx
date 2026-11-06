// Part of the TripSearch island.
import type { KeyboardEvent, ReactNode, Ref } from "react";

import { cx } from "./cx";
import type { Field } from "./trip-search-state";

type EndpointCardProps = {
  active: Field;
  /** The landmark picked as where you board. */
  from?: string;
  /** Where the commuter gets off, shown while From is being changed. */
  to?: string;
  /** From came from "Use my location": it reads "Your location, near …". */
  fromNear: boolean;
  /** What's typed in the active field. */
  query: string;
  /** Focus the active field when it appears (not on first load). */
  focusField: boolean;
  /** The active field's input, so the list can hand focus back to it. */
  inputRef: Ref<HTMLInputElement>;
  /** The id of the landmark list the fields fill. */
  listId: string;
  /** The FromToMarker, rendered on the server. */
  marker: ReactNode;
  /** The close-circle icon, rendered on the server. */
  clearIcon: ReactNode;
  onFocusFrom: () => void;
  onFocusTo: () => void;
  onType: (query: string) => void;
  onInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onClearQuery: () => void;
  onClearFrom: () => void;
};

// Every field has the same 1.5px border, so nothing moves when one becomes
// active: action on the field being filled (with the caret, that's its focus
// indicator), line on the others, and ground on To while it's empty and
// there's nowhere to board yet.
const fieldLook = (active: boolean, waiting: boolean) =>
  active
    ? "border-action bg-surface"
    : waiting
      ? "border-ground bg-ground"
      : "border-line bg-surface";

const BOX =
  "flex h-control-lg w-full items-center rounded-field border-(length:--border-mid)";

// No ring of its own: the action border shows focus. The browser's own clear
// button is hidden in favour of ours.
const INPUT =
  "h-full min-w-0 flex-1 bg-transparent px-3.5 text-[16px] text-ellipsis text-ink placeholder:text-muted focus-visible:shadow-none [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none";

const BUTTON =
  "flex h-full min-w-0 flex-1 cursor-pointer flex-col items-start justify-center rounded-field px-3.5 text-left text-[16px] text-ink disabled:cursor-default";

// A field is one line tall, so a long place name cuts off with "…". The whole
// name is still read out, and shows in the search results.
const NAME = "w-full truncate font-bold";

const CLEAR =
  "flex size-tap shrink-0 cursor-pointer items-center justify-center rounded-full";

/**
 * The From and To fields beside the marker, on white under the header, with
 * a rule below them (decision 0005). The field being filled is a search box
 * that filters the list; the other is a button that switches to it. A ×
 * clears a field that has something in it. No Swap and no Show fare button.
 */
export function EndpointCard({
  active,
  from,
  to,
  fromNear,
  query,
  focusField,
  inputRef,
  listId,
  marker,
  clearIcon,
  onFocusFrom,
  onFocusTo,
  onType,
  onInputKeyDown,
  onClearQuery,
  onClearFrom,
}: EndpointCardProps) {
  const input = (question: string) => (
    <input
      ref={inputRef}
      type="search"
      value={query}
      placeholder={question}
      aria-label={question}
      aria-controls={listId}
      aria-autocomplete="list"
      enterKeyHint="search"
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="none"
      spellCheck={false}
      autoFocus={focusField}
      onChange={(event) => onType(event.target.value)}
      onKeyDown={onInputKeyDown}
      className={INPUT}
    />
  );

  const clear = (label: string, onClick: () => void) => (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={CLEAR}
    >
      {clearIcon}
    </button>
  );

  return (
    <div className="flex shrink-0 gap-2.5 border-b border-line bg-surface px-4 pt-1 pb-3">
      <div className="pt-4">{marker}</div>
      <div className="flex min-w-0 flex-grow flex-col gap-2">
        <div className={cx(BOX, fieldLook(active === "from", false))}>
          {active === "from" ? (
            input("Where do you board?")
          ) : (
            <button type="button" onClick={onFocusFrom} className={BUTTON}>
              <span className="sr-only">From: </span>
              {from && fromNear ? (
                <span className="flex w-full flex-col leading-[1.25]">
                  <span className="font-bold">Your location</span>
                  <span className="truncate text-[13px] text-muted">
                    near {from}
                  </span>
                </span>
              ) : from ? (
                <span className={NAME}>{from}</span>
              ) : (
                <span className="text-muted">Where do you board?</span>
              )}
            </button>
          )}
          {active === "from" && query
            ? clear("Clear where you board", onClearQuery)
            : active !== "from" && from
              ? clear("Clear where you board", onClearFrom)
              : null}
        </div>
        <div className={cx(BOX, fieldLook(active === "to", !from && !to))}>
          {active === "to" ? (
            input("Where are you going?")
          ) : (
            <button
              type="button"
              disabled={!from && !to}
              onClick={onFocusTo}
              className={BUTTON}
            >
              <span className="sr-only">To: </span>
              {to ? (
                <span className={NAME}>{to}</span>
              ) : (
                <span className="text-muted">Where are you going?</span>
              )}
            </button>
          )}
          {active === "to" && query
            ? clear("Clear where you’re going", onClearQuery)
            : null}
        </div>
      </div>
    </div>
  );
}
