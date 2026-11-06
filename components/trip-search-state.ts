// What the trip search picker remembers, and how it changes. No React here,
// so it can be tested on its own; TripSearch.tsx wires it to the screen.
import { filterLandmarks, type Landmark } from "@/lib/search";
import type { SavedPlace } from "@/lib/shortcuts";

/** The field the landmark list is filling. */
export type Field = "from" | "to";

/** Where "Use my location" has got to. */
export type LocationStatus = "idle" | "locating" | "notNear" | "failed";

export type TripSearchState = {
  active: Field;
  from?: Landmark;
  /** Where the commuter gets off, once picked: kept while From is changed. */
  to?: Landmark;
  /** From was set by "Use my location", so it reads "Your location, near …". */
  fromNear: boolean;
  /** What's typed in the active field. */
  query: string;
  /**
   * Put keyboard focus in the active field: true once the commuter does
   * anything, so opening the page doesn't pop up the phone's keyboard.
   */
  focusField: boolean;
  location: LocationStatus;
};

export type TripSearchAction =
  | { type: "pickFrom"; landmark: Landmark }
  | { type: "locate" }
  | { type: "located"; landmark: Landmark }
  | { type: "notNear" }
  | { type: "locationFailed" }
  | { type: "focusFrom" }
  | { type: "focusTo" }
  | { type: "type"; query: string }
  | { type: "clearQuery" }
  | { type: "clearFrom" }
  | { type: "pickTo"; landmark: Landmark }
  | {
      type: "restoreTrip";
      from?: Landmark;
      to?: Landmark;
    };

export const initialState: TripSearchState = {
  active: "from",
  fromNear: false,
  query: "",
  focusField: false,
  location: "idle",
};

const sameId = (a: Landmark | undefined, b: Landmark) => a?.id === b.id;

export function tripSearchReducer(
  state: TripSearchState,
  action: TripSearchAction,
): TripSearchState {
  switch (action.type) {
    // Picking where you board moves on to where you're going, keeping a
    // destination already picked, unless it's now the same place.
    case "pickFrom": {
      const to = sameId(state.to, action.landmark) ? undefined : state.to;
      return {
        active: "to",
        from: action.landmark,
        to,
        fromNear: false,
        query: to?.name ?? "",
        focusField: true,
        location: "idle",
      };
    }
    case "locate":
      return { ...state, location: "locating" };
    // Your location counts as where you board, so it moves on to To too.
    case "located": {
      const to = sameId(state.to, action.landmark) ? undefined : state.to;
      return {
        active: "to",
        from: action.landmark,
        to,
        fromNear: true,
        query: to?.name ?? "",
        focusField: true,
        location: "idle",
      };
    }
    case "notNear":
      return { ...state, location: "notNear" };
    case "locationFailed":
      return { ...state, location: "failed" };
    // Switching fields starts the typing afresh.
    case "focusFrom":
      return { ...state, active: "from", query: "", focusField: true };
    // "To" opens once there's somewhere to board, or a destination to change.
    case "focusTo":
      return state.from || state.to
        ? {
            ...state,
            active: "to",
            query: state.to?.name ?? "",
            focusField: true,
          }
        : state;
    // Changing To's text lets go of the destination picked before.
    case "type":
      return {
        ...state,
        query: action.query,
        to: state.active === "to" ? undefined : state.to,
      };
    case "clearQuery":
      return {
        ...state,
        query: "",
        to: state.active === "to" ? undefined : state.to,
      };
    // The trip opens next; To keeps the name, so Back finds both fields filled.
    // With nowhere to board yet, that's what's left to fill in.
    case "pickTo":
      return state.from
        ? { ...state, to: action.landmark, query: action.landmark.name }
        : {
            ...state,
            active: "from",
            to: action.landmark,
            query: "",
            focusField: true,
          };
    // Back from a trip: the ends it kept filled, ready to change either. With
    // one cleared, or one chosen to change, the commuter is there to type.
    case "restoreTrip": {
      const active = action.from ? "to" : "from";
      return {
        active,
        from: action.from,
        to: action.to,
        fromNear:
          action.from !== undefined &&
          sameId(state.from, action.from) &&
          state.fromNear,
        query: active === "to" ? (action.to?.name ?? "") : "",
        focusField: !action.from || !action.to,
        location: "idle",
      };
    }
    // Nowhere to board yet; a destination already picked stays.
    case "clearFrom":
      return {
        active: "from",
        to: state.to,
        fromNear: false,
        query: "",
        focusField: true,
        location: "idle",
      };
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

/** A short list to read, however many places the map has. */
const MAX_RESULTS = 30;

/**
 * What the list shows: the places matching what's typed, landmarks first and
 * each once, at most 30. Nothing before typing: the list is search results, not a
 * catalogue of every stop (browsing a route's stops belongs on its page).
 * A name saved on this phone finds its landmark too: "home" finds Robinsons
 * once Robinsons is saved as Home.
 */
export function matchesFor(
  state: TripSearchState,
  landmarks: readonly Landmark[],
  saved: readonly SavedPlace[] = [],
): readonly Landmark[] {
  if (!state.query.trim()) return [];
  const labels = new Map(saved.map((item) => [item.placeId, item.label]));
  const searchable = listFor(state, landmarks).map((landmark) => {
    const label = labels.get(landmark.id);
    return label
      ? { ...landmark, aliases: [...(landmark.aliases ?? []), label] }
      : landmark;
  });
  return filterLandmarks(searchable, state.query).slice(0, MAX_RESULTS);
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
