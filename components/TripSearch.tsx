"use client";

// The endpoint picker (UC01): the one interactive island on the search
// screen. It gets plain data and server-rendered pieces (the marker) from the
// page, so no icon markup ships to the browser.
import { useRouter } from "next/navigation";
import { useReducer, type ReactNode } from "react";

import type { Landmark } from "@/lib/search";

import { EndpointCard } from "./EndpointCard";
import { LandmarkList } from "./LandmarkList";
import {
  initialState,
  listFor,
  tripHref,
  tripSearchReducer,
} from "./trip-search-state";

const LIST_ID = "landmark-list";

type TripSearchProps = {
  /** In route order. Empty while no route is shown. */
  landmarks: readonly Landmark[];
  /** Under the fields, for example "Marasbaras – Downtown, in route order". */
  caption: string;
  /** The FromToMarker, rendered on the server. */
  marker: ReactNode;
};

export function TripSearch({ landmarks, caption, marker }: TripSearchProps) {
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
          />
        )}
      </div>
    </>
  );
}
