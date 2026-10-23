// What the trip search picker remembers, and how it changes. No React here,
// so it can be tested on its own; TripSearch.tsx wires it to the screen.
import {
  filterLandmarks,
  type Landmark,
  type RouteLandmarks,
} from "@/lib/search";

/** The field the landmark list is filling. */
export type Field = "from" | "to";

/** Where "Use my location" has got to. */
export type LocationStatus = "idle" | "locating" | "notNear" | "failed";

export type TripSearchState = {
  active: Field;
  from?: Landmark;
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
  | { type: "clearFrom" };

export const initialState: TripSearchState = {
  active: "from",
  fromNear: false,
  query: "",
  focusField: false,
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
        query: "",
        focusField: true,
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
        query: "",
        focusField: true,
        location: "idle",
      };
    case "notNear":
      return { ...state, location: "notNear" };
    case "locationFailed":
      return { ...state, location: "failed" };
    // Switching fields starts the typing afresh.
    case "focusFrom":
      return { ...state, active: "from", query: "", focusField: true };
    // "To" only opens once there's somewhere to board.
    case "focusTo":
      return state.from
        ? { ...state, active: "to", query: "", focusField: true }
        : state;
    case "type":
      return { ...state, query: action.query };
    case "clearQuery":
      return { ...state, query: "" };
    // Back to the start: nowhere to board yet.
    case "clearFrom":
      return {
        active: "from",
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

/** A part of the list: one route's landmarks, or every match while typing. */
export type ListSection = {
  /** The route the landmarks are on; none for the matches while typing. */
  route?: string;
  landmarks: readonly Landmark[];
};

/**
 * What the list shows. Before typing: each route's landmarks under its name,
 * in route order. While typing: one list of the landmarks that match, from
 * every route, each once.
 */
export function sectionsFor(
  state: TripSearchState,
  routes: readonly RouteLandmarks[],
  landmarks: readonly Landmark[],
): ListSection[] {
  if (!state.query.trim()) {
    return routes.map((route) => ({
      route: route.name,
      landmarks: listFor(state, route.landmarks),
    }));
  }
  return [
    { landmarks: filterLandmarks(listFor(state, landmarks), state.query) },
  ];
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
