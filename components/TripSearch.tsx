"use client";

// The endpoint picker (UC01): the one interactive island on the search
// screen. It gets plain data and server-rendered pieces (the marker, the
// icons) from the page, so no icon markup ships to the browser.
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import {
  isPlaceId,
  LOCATION_RADIUS_KM,
  nearestLandmark,
  type Landmark,
} from "@/lib/search";

import { ButtonLink } from "./Button";
import { CurrentLocationRow } from "./CurrentLocationRow";
import { cx } from "./cx";
import { EndpointCard } from "./EndpointCard";
import { LandmarkList } from "./LandmarkList";
import { requestPick, takePicked } from "./map-pick";
import { LOCATION_OPTIONS, useNearLandmark } from "./near-landmark";
import { SavePlaceForm } from "./SavePlaceForm";
import { ACTION_ROW, ACTION_TEXT, ROW_ICON, ROW_INDENT } from "./search-row";
import { RecentList, SavedList } from "./ShortcutList";
import { useShortcuts } from "./shortcuts-store";
import { Tabs } from "./Tabs";
import { TopProgress } from "./TopProgress";
import { loadPlaces, usePlaces } from "./use-places";
import {
  initialState,
  matchesFor,
  tripHref,
  tripSearchReducer,
  type LocationStatus,
} from "./trip-search-state";

const LIST_ID = "landmark-list";

// What the status line under "Current location" says.
const LOCATION_MESSAGE: Record<LocationStatus, string> = {
  idle: "",
  locating: "",
  notNear: `No place within ${LOCATION_RADIUS_KM * 1000} m of you. Type where you board instead.`,
  failed: "Couldn’t get your location. Type where you board instead.",
};

// What a screen reader hears as the list narrows while typing.
const matchMessage = (count: number, query: string) =>
  count === 0
    ? `No place matches “${query}”.`
    : count === 1
      ? "1 place matches."
      : `${count} places match.`;

type TripSearchProps = {
  /** Every landmark on the shown routes, once each. Empty while no route is shown. */
  landmarks: readonly Landmark[];
  /** The FromToMarker, rendered on the server. */
  marker: ReactNode;
  /** The locate-outline icon in action, rendered on the server. */
  locateIcon: ReactNode;
  /** The map-outline icon in action, for "Pick on map", rendered on the server. */
  mapIcon: ReactNode;
  /** The location-outline pin before each result, rendered on the server. */
  pinIcon: ReactNode;
  /** The close-circle icon for the × in the fields, rendered on the server. */
  clearIcon: ReactNode;
  /** time-outline, bookmark and close, for Recent and Saved (UC11). */
  recentIcon?: ReactNode;
  savedIcon?: ReactNode;
  removeIcon?: ReactNode;
  /** add, home-outline and briefcase-outline, for the Saved tab's actions. */
  addIcon?: ReactNode;
  homeIcon?: ReactNode;
  workIcon?: ReactNode;
  /** search-outline and chevron-back, for the screen that saves a place. */
  searchIcon?: ReactNode;
  backIcon?: ReactNode;
  /** The way back to the map, which that screen's own back replaces. */
  back?: ReactNode;
};

export function TripSearch({
  landmarks,
  marker,
  locateIcon,
  mapIcon,
  pinIcon,
  clearIcon,
  recentIcon,
  savedIcon,
  removeIcon,
  addIcon,
  homeIcon,
  workIcon,
  searchIcon,
  backIcon,
  back,
}: TripSearchProps) {
  const router = useRouter();
  // Opening a trip: the top bar runs and the tapped row stays lit until the
  // trip's own loading screen takes over.
  const [opening, startOpening] = useTransition();
  const [openingId, setOpeningId] = useState<string>();
  const goToTrip = (from: Landmark, to: Landmark) =>
    startOpening(() => router.push(tripHref(from, to)));
  const openTrip = (from: Landmark, to: Landmark, tapped?: Landmark) => {
    setOpeningId(tapped?.id);
    goToTrip(from, to);
  };
  const [state, dispatch] = useReducer(tripSearchReducer, initialState);
  const inputRef = useRef<HTMLInputElement>(null);

  // Set Home, Set Work or New is open. `preset` is empty for New.
  const [adding, setAdding] = useState<{ preset?: string }>();
  const [savedMessage, setSavedMessage] = useState("");
  const backToSaved = useRef(false);
  const closeAdding = () => {
    backToSaved.current = true;
    setAdding(undefined);
  };
  // The form that had focus is gone: carry on from the tab it was opened from.
  useEffect(() => {
    if (adding || !backToSaved.current) return;
    backToSaved.current = false;
    document.getElementById("tab-saved")?.focus();
  }, [adding]);

  // Next.js keeps this page alive, with its state, while a trip is open, so
  // Back and the trip's field ("Change the trip") find both fields filled.
  const listRef = useRef<HTMLDivElement>(null);

  const { recent, saved } = useShortcuts();
  const savedNames = new Map(saved.map((item) => [item.placeId, item.label]));

  const typing = state.query.trim() !== "";
  // Landmarks come with the page. The rest of the map's places load when
  // they're wanted: typing, saving a place, or a shortcut that uses one.
  const places = usePlaces(
    typing ||
      adding !== undefined ||
      saved.some((item) => isPlaceId(item.placeId)) ||
      recent.some((trip) => isPlaceId(trip.from) || isPlaceId(trip.to)),
  );
  const everywhere = useMemo(
    () => [...landmarks, ...places],
    [landmarks, places],
  );
  const matches = matchesFor(state, everywhere, saved);
  const question =
    state.active === "from" ? "Where do you board?" : "Where are you going?";

  const pick = (landmark: Landmark) => {
    if (state.active === "from") {
      dispatch({ type: "pickFrom", landmark });
      // Changing where you board of a trip already chosen: straight to it.
      if (state.to && state.to.id !== landmark.id) {
        openTrip(landmark, state.to, landmark);
      }
    } else {
      dispatch({ type: "pickTo", landmark });
      // Picking where you're going opens the trip options straight away, or
      // moves on to where you board if that's still empty.
      if (state.from) openTrip(state.from, landmark, landmark);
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

  // The Current location row finds the nearest place within 150 m, loading the
  // map's places first so it isn't limited to the landmarks.
  const findMyLocation = () => {
    if (!("geolocation" in navigator)) {
      dispatch({ type: "locationFailed" });
      return;
    }
    dispatch({ type: "locate" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        void loadPlaces().then((found) => {
          const nearest = nearestLandmark([...landmarks, ...found], {
            lat: coords.latitude,
            lng: coords.longitude,
          });
          dispatch(
            nearest
              ? { type: "located", landmark: nearest }
              : { type: "notNear" },
          );
          if (nearest && state.to && state.to.id !== nearest.id) {
            openTrip(nearest, state.to);
          }
        });
      },
      () => dispatch({ type: "locationFailed" }),
      LOCATION_OPTIONS,
    );
  };

  // Only while filling From, and only if some landmark has a pin to compare with.
  const showLocation =
    state.active === "from" && landmarks.some((landmark) => landmark.pin);
  const locating = state.location === "locating";
  const near = useNearLandmark(everywhere, showLocation);

  // Always one tap away before typing, and again when nothing matches.
  // Pick on map comes back with the place for the field being filled.
  const askMap = () =>
    requestPick({
      field: state.active,
      from: state.active === "to" ? state.from : undefined,
    });
  const pickOnMap = (
    <Link href="/pick-on-map" onClick={askMap} className={ACTION_ROW}>
      <span aria-hidden="true" className={ROW_ICON}>
        {mapIcon}
      </span>
      <span className={ACTION_TEXT}>Pick on map</span>
    </Link>
  );

  // Quiet, at the end of the results: for a place the search didn't find.
  const landmarkMissing = (
    <div className={cx(ROW_INDENT, "pt-1")}>
      <ButtonLink href="/pick-on-map" variant="text" onClick={askMap}>
        Can’t find it? Pick it on the map
      </ButtonLink>
    </div>
  );

  // The field being filled takes the cursor once the commuter has done
  // something. Its input may already be on the page, so autoFocus alone isn't
  // enough: coming back to change From finds it there.
  useEffect(() => {
    if (state.focusField) inputRef.current?.focus();
  }, [state.active, state.focusField]);

  // Back from a trip, whose address says what to fill in. In the address so it
  // survives a reload, unlike this page's memory. Read here, not in rendering,
  // so the page can stay prerendered.
  useEffect(() => {
    const address = new URLSearchParams(window.location.search);
    const from = address.get("from");
    const to = address.get("to");
    if (!from && !to) return;
    let current = true;
    const wanted =
      (from && isPlaceId(from)) || (to && isPlaceId(to))
        ? loadPlaces()
        : Promise.resolve<readonly Landmark[]>([]);
    void wanted.then((found) => {
      if (!current) return;
      const all = [...landmarks, ...found];
      dispatch({
        type: "restoreTrip",
        from: all.find((place) => place.id === from),
        to: all.find((place) => place.id === to),
      });
    });
    return () => {
      current = false;
    };
    // Only when the page shows again, not on every change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back from Pick on map with a place: fill it in. Next.js keeps this page
  // alive while away, and its effects run again when it shows.
  useEffect(() => {
    const picked = takePicked();
    if (!picked) return;
    if (picked.field === "to" && !state.from) {
      dispatch({ type: "pickTo", landmark: picked.landmark });
    } else if (
      picked.field === "to" &&
      state.from &&
      state.from.id !== picked.landmark.id
    ) {
      dispatch({ type: "pickTo", landmark: picked.landmark });
      goToTrip(state.from, picked.landmark);
    } else {
      dispatch({ type: "pickFrom", landmark: picked.landmark });
      if (state.to && state.to.id !== picked.landmark.id) {
        goToTrip(picked.landmark, state.to);
      }
    }
    // Only when the page shows again, not on every change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      {opening && <TopProgress />}
      <p role="status" className="sr-only">
        {savedMessage}
      </p>
      {adding && (
        <SavePlaceForm
          landmarks={everywhere}
          preset={adding.preset}
          pinIcon={pinIcon}
          mapIcon={mapIcon}
          locateIcon={locateIcon}
          recentIcon={recentIcon}
          searchIcon={searchIcon}
          clearIcon={clearIcon}
          backIcon={backIcon}
          onSaved={(message) => {
            setSavedMessage(message);
            closeAdding();
          }}
          onCancel={closeAdding}
        />
      )}
      {/* Hidden, not removed, while adding: the fields and tab stay as they were. */}
      <div hidden={adding !== undefined} className="contents">
        <div className="flex shrink-0 items-center px-4 pt-2">{back}</div>
        <EndpointCard
          active={state.active}
          from={state.from?.name}
          to={state.to?.name}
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
            <p className="body pt-6 text-muted">No routes yet.</p>
          ) : (
            <>
              {/* Always there, so screen readers notice when it changes. */}
              <p role="status" className="sr-only">
                {typing ? matchMessage(matches.length, state.query.trim()) : ""}
              </p>
              {/* Hidden, not removed, while typing: results take the whole
                list, and clearing the text comes back to the same tab. Reaches
                the screen edges, so its panels bring back the side padding. */}
              <div hidden={typing} className="-mx-4">
                <Tabs
                  label="Ways to choose a place"
                  panelClassName="px-4 pb-4"
                  quiet
                  tabs={[
                    {
                      id: "suggestions",
                      label: "Suggestions",
                      panel: (
                        <>
                          {showLocation && (
                            <CurrentLocationRow
                              icon={locateIcon}
                              near={near?.name}
                              locating={locating}
                              message={LOCATION_MESSAGE[state.location]}
                              onClick={findMyLocation}
                            />
                          )}
                          {pickOnMap}
                        </>
                      ),
                    },
                    {
                      id: "saved",
                      label: "Saved",
                      panel: (
                        <SavedList
                          landmarks={everywhere}
                          excludeId={
                            state.active === "to" ? state.from?.id : undefined
                          }
                          onPick={pick}
                          onAdd={(preset) => setAdding({ preset })}
                          icon={savedIcon}
                          addIcon={addIcon}
                          homeIcon={homeIcon}
                          workIcon={workIcon}
                          removeIcon={removeIcon}
                        />
                      ),
                    },
                    {
                      id: "recent",
                      label: "Recent",
                      panel: (
                        <RecentList
                          landmarks={everywhere}
                          onPick={(from, to) => {
                            dispatch({ type: "pickFrom", landmark: from });
                            dispatch({ type: "pickTo", landmark: to });
                            openTrip(from, to);
                          }}
                          icon={recentIcon}
                          removeIcon={removeIcon}
                        />
                      ),
                    },
                  ]}
                />
              </div>
              {matches.length > 0 && (
                <>
                  <LandmarkList
                    // A new list for each field: focus starts again at the top.
                    key={state.active}
                    label={question}
                    landmarks={matches}
                    icon={pinIcon}
                    savedNames={savedNames}
                    savedIcon={savedIcon}
                    selectedId={
                      state.active === "from" ? state.from?.id : undefined
                    }
                    pendingId={opening ? openingId : undefined}
                    onPick={pick}
                    onLeaveTop={focusInput}
                  />
                  {landmarkMissing}
                </>
              )}
              {typing && matches.length === 0 && (
                <>
                  <p className={cx(ROW_INDENT, "body pt-4 pb-2 text-muted")}>
                    {matchMessage(0, state.query.trim())}
                  </p>
                  {pickOnMap}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
