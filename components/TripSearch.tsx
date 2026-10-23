"use client";

// The endpoint picker (UC01): the one interactive island on the search
// screen. It gets plain data and server-rendered pieces (the marker, the
// icons) from the page, so no icon markup ships to the browser.
import { useRouter } from "next/navigation";
import { useReducer, useRef, type KeyboardEvent, type ReactNode } from "react";

import {
  LOCATION_RADIUS_KM,
  nearestLandmark,
  uniqueLandmarks,
  type Landmark,
  type RouteLandmarks,
} from "@/lib/search";

import { ButtonLink } from "./Button";
import { cx } from "./cx";
import { EndpointCard } from "./EndpointCard";
import { LandmarkList } from "./LandmarkList";
import {
  initialState,
  sectionsFor,
  tripHref,
  tripSearchReducer,
  type LocationStatus,
} from "./trip-search-state";

const LIST_ID = "landmark-list";

// What the status line under "Use my location" says.
const LOCATION_MESSAGE: Record<LocationStatus, string> = {
  idle: "",
  locating: "",
  notNear: `No landmark within ${LOCATION_RADIUS_KM * 1000} m of you. Pick where you board from the list.`,
  failed: "Couldn’t get your location. Pick where you board from the list.",
};

// What a screen reader hears as the list narrows while typing.
const matchMessage = (count: number, query: string) =>
  count === 0
    ? `No landmark matches “${query}”.`
    : count === 1
      ? "1 landmark matches."
      : `${count} landmarks match.`;

type TripSearchProps = {
  /** Each shown route's landmarks, in route order. Empty while no route is shown. */
  routes: readonly RouteLandmarks[];
  /** The FromToMarker, rendered on the server. */
  marker: ReactNode;
  /** The locate-outline icon in civic, rendered on the server. */
  locateIcon: ReactNode;
  /** The close-circle icon for the × in the fields, rendered on the server. */
  clearIcon: ReactNode;
};

export function TripSearch({
  routes,
  marker,
  locateIcon,
  clearIcon,
}: TripSearchProps) {
  const router = useRouter();
  const [state, dispatch] = useReducer(tripSearchReducer, initialState);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const landmarks = uniqueLandmarks(routes);
  const typing = state.query.trim() !== "";
  // An empty listbox isn't allowed, so a route with nothing left isn't shown.
  const sections = sectionsFor(state, routes, landmarks).filter(
    (section) => section.landmarks.length > 0,
  );
  const firstMatch = typing ? sections[0]?.landmarks[0] : undefined;
  const matchCount = typing ? (sections[0]?.landmarks.length ?? 0) : 0;
  const question =
    state.active === "from" ? "Where do you board?" : "Where are you going?";

  const pick = (landmark: Landmark) => {
    if (state.active === "from") {
      dispatch({ type: "pickFrom", landmark });
    } else if (state.from) {
      // Picking where you're going opens the trip options straight away.
      router.push(tripHref(state.from, landmark));
    }
  };

  const focusInput = () => inputRef.current?.focus();

  // Down moves into the list, Enter picks the first match, Esc clears.
  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      const option =
        listRef.current?.querySelector<HTMLElement>('[role="option"]');
      if (!option) return;
      event.preventDefault();
      option.focus();
    } else if (event.key === "Enter" && firstMatch) {
      event.preventDefault();
      pick(firstMatch);
    } else if (event.key === "Escape" && state.query) {
      event.preventDefault();
      dispatch({ type: "clearQuery" });
    }
  };

  // "Use my location" finds the nearest pinned landmark within 400 m.
  const findMyLocation = () => {
    if (!("geolocation" in navigator)) {
      dispatch({ type: "locationFailed" });
      return;
    }
    dispatch({ type: "locate" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nearest = nearestLandmark(landmarks, {
          lat: coords.latitude,
          lng: coords.longitude,
        });
        dispatch(
          nearest
            ? { type: "located", landmark: nearest }
            : { type: "notNear" },
        );
      },
      () => dispatch({ type: "locationFailed" }),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  // Only while filling From, and only if some landmark has a pin to compare with.
  const showLocation =
    state.active === "from" && landmarks.some((landmark) => landmark.pin);
  const locating = state.location === "locating";

  return (
    <>
      <EndpointCard
        active={state.active}
        from={state.from?.name}
        fromNear={state.fromNear}
        query={state.query}
        focusField={state.focusField}
        inputRef={inputRef}
        listId={LIST_ID}
        marker={marker}
        clearIcon={clearIcon}
        onFocusFrom={() => dispatch({ type: "focusFrom" })}
        onFocusTo={() => dispatch({ type: "focusTo" })}
        onType={(query) => dispatch({ type: "type", query })}
        onInputKeyDown={onInputKeyDown}
        onClearQuery={() => {
          dispatch({ type: "clearQuery" });
          focusInput();
        }}
        onClearFrom={() => dispatch({ type: "clearFrom" })}
      />
      <div
        ref={listRef}
        id={LIST_ID}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-2"
      >
        {landmarks.length === 0 ? (
          <p className="body pt-6 text-kerb">No routes yet.</p>
        ) : (
          <>
            {showLocation && (
              <>
                <button
                  type="button"
                  onClick={findMyLocation}
                  disabled={locating}
                  className="flex min-h-control-lg cursor-pointer items-center gap-3 border-b border-divider px-0.5 text-left text-[16px] font-bold text-civic disabled:cursor-default"
                >
                  {locateIcon}
                  {locating ? "Finding your location…" : "Use my location"}
                </button>
                <p
                  role="status"
                  className={cx(
                    "small text-kerb",
                    state.location !== "idle" && !locating && "pt-2",
                  )}
                >
                  {LOCATION_MESSAGE[state.location]}
                </p>
              </>
            )}
            {/* Always there, so screen readers notice when it changes. */}
            <p role="status" className="sr-only">
              {typing ? matchMessage(matchCount, state.query.trim()) : ""}
            </p>
            {sections.map((section, index) => (
              <LandmarkList
                // A new list for each field: focus starts again at the top.
                key={`${state.active} ${section.route ?? "matches"}`}
                label={question}
                heading={section.route && `${section.route}, in route order`}
                landmarks={section.landmarks}
                selectedId={
                  state.active === "from" ? state.from?.id : undefined
                }
                onPick={pick}
                onLeaveTop={index === 0 ? focusInput : undefined}
              />
            ))}
            {typing && matchCount === 0 && (
              <div className="flex flex-col items-start gap-1 pt-4">
                <p className="body text-kerb">
                  {matchMessage(0, state.query.trim())}
                </p>
                <ButtonLink href="/landmark-missing" variant="text">
                  Landmark missing?
                </ButtonLink>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
