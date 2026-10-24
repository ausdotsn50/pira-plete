"use client";

// The endpoint picker (UC01): the one interactive island on the search
// screen. It gets plain data and server-rendered pieces (the marker, the
// icons) from the page, so no icon markup ships to the browser.
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useReducer,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import {
  LOCATION_RADIUS_KM,
  nearestLandmark,
  type Landmark,
} from "@/lib/search";

import { ButtonLink } from "./Button";
import { cx } from "./cx";
import { EndpointCard } from "./EndpointCard";
import { LandmarkList } from "./LandmarkList";
import { takeNewTripRequest } from "./new-trip";
import { ROW, ROW_ICON, ROW_INDENT, ROW_TEXT } from "./search-row";
import {
  initialState,
  matchesFor,
  tripHref,
  tripSearchReducer,
  type LocationStatus,
} from "./trip-search-state";

const LIST_ID = "landmark-list";

// What the status line under "Use my location" says.
const LOCATION_MESSAGE: Record<LocationStatus, string> = {
  idle: "",
  locating: "",
  notNear: `No landmark within ${LOCATION_RADIUS_KM * 1000} m of you. Type where you board instead.`,
  failed: "Couldn’t get your location. Type where you board instead.",
};

// What a screen reader hears as the list narrows while typing.
const matchMessage = (count: number, query: string) =>
  count === 0
    ? `No landmark matches “${query}”.`
    : count === 1
      ? "1 landmark matches."
      : `${count} landmarks match.`;

type TripSearchProps = {
  /** Every landmark on the shown routes, once each. Empty while no route is shown. */
  landmarks: readonly Landmark[];
  /** The FromToMarker, rendered on the server. */
  marker: ReactNode;
  /** The locate-outline icon in civic, rendered on the server. */
  locateIcon: ReactNode;
  /** The map-outline icon in civic, for "Pick on map", rendered on the server. */
  mapIcon: ReactNode;
  /** The location-outline pin before each result, rendered on the server. */
  pinIcon: ReactNode;
  /** The close-circle icon for the × in the fields, rendered on the server. */
  clearIcon: ReactNode;
};

export function TripSearch({
  landmarks,
  marker,
  locateIcon,
  mapIcon,
  pinIcon,
  clearIcon,
}: TripSearchProps) {
  const router = useRouter();
  const [state, dispatch] = useReducer(tripSearchReducer, initialState);
  const inputRef = useRef<HTMLInputElement>(null);

  // Next.js keeps this page alive, with its state, while a trip is open, so
  // Back finds both fields filled. "New trip" asks for a fresh start instead;
  // the effect runs each time the page comes back into view.
  useEffect(() => {
    if (takeNewTripRequest()) dispatch({ type: "newTrip" });
  }, []);
  const listRef = useRef<HTMLDivElement>(null);

  const typing = state.query.trim() !== "";
  const matches = matchesFor(state, landmarks);
  const question =
    state.active === "from" ? "Where do you board?" : "Where are you going?";

  const pick = (landmark: Landmark) => {
    if (state.active === "from") {
      dispatch({ type: "pickFrom", landmark });
    } else if (state.from) {
      // Picking where you're going opens the trip options straight away.
      dispatch({ type: "pickTo", landmark });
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
    } else if (event.key === "Enter" && matches[0]) {
      event.preventDefault();
      pick(matches[0]);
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

  // Always one tap away before typing, and again when nothing matches.
  const pickOnMap = (
    <Link
      href="/pick-on-map"
      className={cx(ROW, "action min-h-control-lg text-civic")}
    >
      <span aria-hidden="true" className={ROW_ICON}>
        {mapIcon}
      </span>
      <span className={ROW_TEXT}>Pick on map</span>
    </Link>
  );

  // Quiet, at the end of the results: for a place the search didn't find.
  const landmarkMissing = (
    <div className={cx(ROW_INDENT, "pt-1")}>
      <ButtonLink href="/landmark-missing" variant="text">
        Landmark missing?
      </ButtonLink>
    </div>
  );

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
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4"
      >
        {landmarks.length === 0 ? (
          <p className="body pt-6 text-kerb">No routes yet.</p>
        ) : (
          <>
            {/* Always there, so screen readers notice when it changes. */}
            <p role="status" className="sr-only">
              {typing ? matchMessage(matches.length, state.query.trim()) : ""}
            </p>
            {!typing && (
              <>
                {showLocation && (
                  <>
                    <button
                      type="button"
                      onClick={findMyLocation}
                      disabled={locating}
                      className={cx(
                        ROW,
                        "action min-h-control-lg text-civic disabled:cursor-default",
                      )}
                    >
                      <span aria-hidden="true" className={ROW_ICON}>
                        {locateIcon}
                      </span>
                      <span className={ROW_TEXT}>
                        {locating
                          ? "Finding your location…"
                          : "Use my location"}
                      </span>
                    </button>
                    <p
                      role="status"
                      className={cx(
                        ROW_INDENT,
                        "small text-kerb",
                        state.location !== "idle" && !locating && "pt-2",
                      )}
                    >
                      {LOCATION_MESSAGE[state.location]}
                    </p>
                  </>
                )}
                {pickOnMap}
                <p className={cx(ROW_INDENT, "small pt-3 text-kerb")}>
                  Type the name of a landmark.
                </p>
              </>
            )}
            {matches.length > 0 && (
              <>
                <LandmarkList
                  // A new list for each field: focus starts again at the top.
                  key={state.active}
                  label={question}
                  landmarks={matches}
                  icon={pinIcon}
                  selectedId={
                    state.active === "from" ? state.from?.id : undefined
                  }
                  onPick={pick}
                  onLeaveTop={focusInput}
                />
                {landmarkMissing}
              </>
            )}
            {typing && matches.length === 0 && (
              <>
                <p className={cx(ROW_INDENT, "body pt-4 pb-2 text-kerb")}>
                  {matchMessage(0, state.query.trim())}
                </p>
                {pickOnMap}
                {landmarkMissing}
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}
