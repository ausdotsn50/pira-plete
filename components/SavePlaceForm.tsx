"use client";

// Part of the TripSearch island: choosing the place behind "Set Home", "Set
// Work" or "New" on the Saved tab (UC11). The search again with a title: one
// field, Suggestions and Recent. Home and Work save under those names; New
// saves under the place's own name, so there's nothing to type but the place.
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import {
  filterLandmarks,
  LOCATION_RADIUS_KM,
  nearestLandmark,
  type Landmark,
} from "@/lib/search";
import { recentPlaceIds, savePlace } from "@/lib/shortcuts";

import { CurrentLocationRow } from "./CurrentLocationRow";
import { LandmarkList } from "./LandmarkList";
import { requestPick, takePicked } from "./map-pick";
import { LOCATION_OPTIONS, useNearLandmark } from "./near-landmark";
import { ACTION_ROW, ACTION_TEXT, ROW_ICON, ROW_INDENT } from "./search-row";
import { updateShortcuts, useShortcuts } from "./shortcuts-store";
import { Tabs } from "./Tabs";
import type { LocationStatus } from "./trip-search-state";

const LOCATION_MESSAGE: Record<LocationStatus, string> = {
  idle: "",
  locating: "",
  notNear: `No place within ${LOCATION_RADIUS_KM * 1000} m of you. Type the place instead.`,
  failed: "Couldn’t get your location. Type the place instead.",
};

// Looks like the From and To fields: the action border shows focus, with no
// ring of its own, and our clear button rather than the browser's.
const INPUT =
  "h-full min-w-0 flex-1 bg-transparent px-2.5 text-[16px] text-ink placeholder:text-muted focus-visible:shadow-none [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none";

type SavePlaceFormProps = {
  landmarks: readonly Landmark[];
  /** "Home" or "Work"; without one, the place keeps its own name. */
  preset?: string;
  pinIcon: ReactNode;
  mapIcon: ReactNode;
  locateIcon: ReactNode;
  recentIcon: ReactNode;
  searchIcon: ReactNode;
  clearIcon: ReactNode;
  backIcon: ReactNode;
  /** Saved: what to read out. */
  onSaved: (message: string) => void;
  onCancel: () => void;
};

export function SavePlaceForm({
  landmarks,
  preset,
  pinIcon,
  mapIcon,
  locateIcon,
  recentIcon,
  searchIcon,
  clearIcon,
  backIcon,
  onSaved,
  onCancel,
}: SavePlaceFormProps) {
  const { recent, saved } = useShortcuts();
  const [query, setQuery] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [location, setLocation] = useState<LocationStatus>("idle");
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  const hasPins = landmarks.some((landmark) => landmark.pin);
  const near = useNearLandmark(landmarks, hasPins);
  const typing = query.trim() !== "";
  const matches = typing ? filterLandmarks(landmarks, query).slice(0, 30) : [];
  const byId = new Map(landmarks.map((landmark) => [landmark.id, landmark]));
  const recentPlaces = recentPlaceIds(recent).flatMap((id) => {
    const landmark = byId.get(id);
    return landmark ? [landmark] : [];
  });

  const save = (landmark: Landmark) => {
    // New never takes a place away from Home, Work or its other name.
    if (!preset && saved.some((item) => item.placeId === landmark.id)) {
      onSaved(`${landmark.name} is already saved.`);
      return;
    }
    const ok = updateShortcuts((shortcuts) =>
      savePlace(shortcuts, {
        placeId: landmark.id,
        label: preset ?? landmark.name,
      }),
    );
    if (ok) {
      onSaved(
        preset
          ? `${preset} saved as ${landmark.name}.`
          : `${landmark.name} saved.`,
      );
    } else {
      setBlocked(true);
    }
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setLocation("failed");
      return;
    }
    setLocation("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nearest = nearestLandmark(landmarks, {
          lat: coords.latitude,
          lng: coords.longitude,
        });
        if (nearest) {
          setLocation("idle");
          save(nearest);
        } else {
          setLocation("notNear");
        }
      },
      () => setLocation("failed"),
      LOCATION_OPTIONS,
    );
  };

  // Back from Pick on map with a place. This runs before the search's own
  // check, so the place is saved rather than filling From.
  useEffect(() => {
    const picked = takePicked();
    // Comes from outside React, once, as the page shows again.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (picked) save(picked.landmark);
    // Only when the page shows again, not on every change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && matches[0]) {
      event.preventDefault();
      save(matches[0]);
    } else if (event.key === "Escape" && query) {
      event.preventDefault();
      setQuery("");
    } else if (event.key === "ArrowDown") {
      const option =
        results.current?.querySelector<HTMLElement>('[role="option"]');
      if (!option) return;
      event.preventDefault();
      option.focus();
    }
  };

  const pickOnMap = (
    <Link
      href="/pick-on-map"
      onClick={() =>
        requestPick({
          field: "from",
          action: preset ? `Set ${preset}` : "Save place",
        })
      }
      className={ACTION_ROW}
    >
      <span aria-hidden="true" className={ROW_ICON}>
        {mapIcon}
      </span>
      <span className={ACTION_TEXT}>Pick on map</span>
    </Link>
  );

  return (
    <>
      <div className="relative flex shrink-0 items-center px-4 pt-2">
        <button
          type="button"
          aria-label="Back to saved places"
          onClick={onCancel}
          className="-ml-2.5 flex size-tap cursor-pointer items-center justify-center"
        >
          {backIcon}
        </button>
        <h2 className="card-title pointer-events-none absolute inset-x-0 top-2 flex h-tap items-center justify-center">
          {preset ?? "Save a new place"}
        </h2>
      </div>
      <div className="shrink-0 border-b border-line px-4 pt-1 pb-3">
        <div className="flex h-control-lg w-full items-center rounded-field border-(length:--border-mid) border-action bg-surface">
          <span aria-hidden="true" className="flex shrink-0 pl-3.5">
            {searchIcon}
          </span>
          <input
            ref={input}
            autoFocus
            type="search"
            aria-label="Search for a place"
            placeholder="Search for a place"
            autoComplete="off"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            className={INPUT}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear the search"
              onClick={() => {
                setQuery("");
                input.current?.focus();
              }}
              className="flex size-tap shrink-0 cursor-pointer items-center justify-center rounded-full"
            >
              {clearIcon}
            </button>
          )}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4">
        {blocked && (
          <p role="status" className="small pt-3 text-muted">
            This phone isn’t letting Pira Plete save places.
          </p>
        )}
        <p role="status" className="sr-only">
          {typing && matches.length > 0
            ? `${matches.length} places match.`
            : ""}
        </p>
        {/* Hidden, not removed, while typing, as on the search. */}
        <div hidden={typing} className="-mx-4">
          <Tabs
            label="Ways to choose the place"
            panelClassName="px-4 pb-4"
            quiet
            tabs={[
              {
                id: "save-suggestions",
                label: "Suggestions",
                panel: (
                  <>
                    {hasPins && (
                      <CurrentLocationRow
                        icon={locateIcon}
                        near={near?.name}
                        locating={location === "locating"}
                        message={LOCATION_MESSAGE[location]}
                        onClick={locate}
                      />
                    )}
                    {pickOnMap}
                  </>
                ),
              },
              {
                id: "save-recent",
                label: "Recent",
                panel:
                  recentPlaces.length > 0 ? (
                    <LandmarkList
                      label="Places from your recent trips"
                      landmarks={recentPlaces}
                      icon={recentIcon}
                      onPick={save}
                    />
                  ) : (
                    <p className="small pt-3 text-center text-muted">
                      No recent places yet. Places from trips you open show
                      here.
                    </p>
                  ),
              },
            ]}
          />
        </div>
        {matches.length > 0 && (
          <div ref={results}>
            <LandmarkList
              label={
                preset ? `Which place is ${preset}?` : "Which place to save?"
              }
              landmarks={matches}
              icon={pinIcon}
              onPick={save}
            />
          </div>
        )}
        {typing && matches.length === 0 && (
          <>
            <p className={`${ROW_INDENT} body pt-4 pb-2 text-muted`}>
              No place matches “{query.trim()}”.
            </p>
            {pickOnMap}
          </>
        )}
      </div>
    </>
  );
}
