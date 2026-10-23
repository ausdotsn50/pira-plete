// What the trip search picker remembers, and how it changes. No React here,
// so it can be tested on its own; TripSearch.tsx wires it to the screen.
import type { Landmark } from "@/lib/search";

/** The field the landmark list is filling. */
export type Field = "from" | "to";

/** Where "Use my location" has got to. */
export type LocationStatus = "idle" | "locating" | "notNear" | "failed";

export type TripSearchState = {
  active: Field;
  from?: Landmark;
  /** From was set by "Use my location", so it reads "Your location, near …". */
  fromNear: boolean;
  /** Move keyboard focus into the list: true after the commuter does anything. */
  focusList: boolean;
  location: LocationStatus;
};

export type TripSearchAction =
  | { type: "pickFrom"; landmark: Landmark }
  | { type: "locate" }
  | { type: "located"; landmark: Landmark }
  | { type: "notNear" }
  | { type: "locationFailed" }
  | { type: "focusFrom" }
  | { type: "focusTo" };

export const initialState: TripSearchState = {
  active: "from",
  fromNear: false,
  focusList: false,
  location: "idle",
};

export function tripSearchReducer(
  state: TripSearchState,
  action: TripSearchAction,
): TripSearchState {
  switch (action.type) {
    // Picking where you board moves on to where you're going.
    case "pickFrom":
      return {
        active: "to",
        from: action.landmark,
        fromNear: false,
        focusList: true,
        location: "idle",
      };
    case "locate":
      return { ...state, location: "locating" };
    // Your location counts as where you board, so it moves on to To too.
    case "located":
      return {
        active: "to",
        from: action.landmark,
        fromNear: true,
        focusList: true,
        location: "idle",
      };
    case "notNear":
      return { ...state, location: "notNear" };
    case "locationFailed":
      return { ...state, location: "failed" };
    case "focusFrom":
      return { ...state, active: "from", focusList: true };
    // "To" only opens once there's somewhere to board.
    case "focusTo":
      return state.from ? { ...state, active: "to", focusList: true } : state;
  }
}

/** The landmarks the list offers: all of them for From; for To, all but where you board. */
export function listFor(
  state: TripSearchState,
  landmarks: readonly Landmark[],
): readonly Landmark[] {
  const from = state.from;
  return state.active === "to" && from
    ? landmarks.filter((landmark) => landmark.id !== from.id)
    : landmarks;
}

/** Where picking the destination goes: the trip options for the pair. */
export const tripHref = (from: Landmark, to: Landmark) =>
  `/trip/${from.id}/${to.id}`;

/**
 * Where focus moves in a list of `count` options when a key is pressed, or
 * undefined for any other key. It stops at the ends rather than wrapping.
 */
export function moveIndex(
  key: string,
  index: number,
  count: number,
): number | undefined {
  switch (key) {
    case "ArrowDown":
      return Math.min(index + 1, count - 1);
    case "ArrowUp":
      return Math.max(index - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return undefined;
  }
}
