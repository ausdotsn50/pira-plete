"use client";

// The endpoint picker (UC01): the one interactive island on the search
// screen. It gets plain data and server-rendered pieces (the marker, the
// locate icon) from the page, so no icon markup ships to the browser.
import { useRouter } from "next/navigation";
import { useReducer, type ReactNode } from "react";

import {
  LOCATION_RADIUS_KM,
  nearestLandmark,
  type Landmark,
} from "@/lib/search";

import { cx } from "./cx";
import { EndpointCard } from "./EndpointCard";
import { LandmarkList } from "./LandmarkList";
import {
  initialState,
  listFor,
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

type TripSearchProps = {
  /** In route order. Empty while no route is shown. */
  landmarks: readonly Landmark[];
  /** Under the fields, for example "Marasbaras – Downtown, in route order". */
  caption: string;
  /** The FromToMarker, rendered on the server. */
  marker: ReactNode;
  /** The locate-outline icon in civic, rendered on the server. */
  locateIcon: ReactNode;
};

export function TripSearch({
  landmarks,
  caption,
  marker,
  locateIcon,
}: TripSearchProps) {
  const router = useRouter();
  const [state, dispatch] = useReducer(tripSearchReducer, initialState);

  const pick = (landmark: Landmark) => {
    if (state.active === "from") {
      dispatch({ type: "pickFrom", landmark });
    } else if (state.from) {
      // Picking where you're going opens the trip options straight away.
      router.push(tripHref(state.from, landmark));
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
        listId={LIST_ID}
        marker={marker}
        onFocusFrom={() => dispatch({ type: "focusFrom" })}
        onFocusTo={() => dispatch({ type: "focusTo" })}
      />
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-2">
        {landmarks.length === 0 ? (
          <p className="body pt-6 text-kerb">No routes yet.</p>
        ) : (
          <LandmarkList
            // A new list for each field: focus starts again at the top.
            key={state.active}
            id={LIST_ID}
            label={
              state.active === "from"
                ? "Where do you board?"
                : "Where are you going?"
            }
            caption={caption}
            landmarks={listFor(state, landmarks)}
            selectedId={state.active === "from" ? state.from?.id : undefined}
            autoFocus={state.focusList}
            onPick={pick}
            before={
              showLocation && (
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
              )
            }
          />
        )}
      </div>
    </>
  );
}
