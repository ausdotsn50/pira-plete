"use client";

// Pick on map (UC01): a pin stays still over the map and the map moves under
// it. Only about pinning: the nearest place within 150 m names the spot in the
// header, and one button at the bottom takes it.
import { useRouter } from "next/navigation";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
} from "react";

import { nearestLandmark, type Landmark } from "@/lib/search";

import { Button, ButtonLink } from "./Button";
import {
  choosePicked,
  onPickChange,
  pickedSpot,
  pickRequest,
  setPinPoint,
} from "./map-pick";
import { mapFailed, onMapViewChange } from "./map-view";
import { MapCredit } from "./MapCredit";
import { TopProgress } from "./TopProgress";
import { tripHref } from "./trip-search-state";
import { usePlaces } from "./use-places";

type PickOnMapProps = {
  landmarks: readonly Landmark[];
  /** The location pin, rendered on the server. */
  pin: ReactNode;
  /** The way back to the search, rendered on the server. */
  back: ReactNode;
};

/** Where the tip of Ionicons' location pin sits, as a share of its height. */
const PIN_TIP = 0.94;

export function PickOnMap({ landmarks, pin, back }: PickOnMapProps) {
  const router = useRouter();
  const area = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const spot = useSyncExternalStore(onPickChange, pickedSpot, () => undefined);
  // Still loading looks the same as ready, with the button off until a place is
  // under the pin. Only a map that failed changes the screen.
  const failed = useSyncExternalStore(onMapViewChange, mapFailed, () => false);

  // The free area is the map between the header and the button; the pin
  // stands in its middle.
  useLayoutEffect(() => {
    const frame = area.current;
    const marker = pinRef.current;
    const top = head.current;
    const bottom = bar.current;
    if (!frame || !marker || !top || !bottom) return;
    const place = () => {
      const start = top.getBoundingClientRect().bottom;
      const end = bottom.getBoundingClientRect().top;
      frame.style.top = `${start}px`;
      frame.style.height = `${Math.max(end - start, 0)}px`;
      const box = marker.getBoundingClientRect();
      setPinPoint({
        x: box.left + box.width / 2,
        y: box.top + box.height * PIN_TIP,
      });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(top);
    observer.observe(bottom);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);
  useEffect(() => () => setPinPoint(undefined), []);

  // The whole map's places, not only the landmarks that come with the page.
  const places = usePlaces(true);
  const landmark = spot && nearestLandmark([...landmarks, ...places], spot);

  // Where you board can't be where you get off (the UC01 rule).
  const request = pickRequest();
  const sameAsFrom =
    request.field === "to" &&
    landmark !== undefined &&
    request.from?.id === landmark.id;
  const action =
    request.action ??
    (request.field === "to" ? "Set destination" : "Set origin");

  // Taking the spot opens the trip, or goes back to the search: the top bar
  // runs from the tap, as on the search, until the next screen takes over
  // (the trip's own loading screen carries it on).
  const [leaving, startLeaving] = useTransition();
  const opensTrip = request.field === "to" && request.from !== undefined;
  const use = () => {
    if (!landmark || sameAsFrom || leaving) return;
    if (request.field === "to" && request.from) {
      const from = request.from;
      startLeaving(() => router.push(tripHref(from, landmark)));
      return;
    }
    choosePicked(landmark);
    startLeaving(() => router.push("/search"));
  };

  return (
    <>
      {leaving && (
        <TopProgress
          label={opensTrip ? "Loading the trip" : "Going back to the search"}
        />
      )}
      <header
        ref={head}
        className="absolute inset-x-0 top-0 z-10 border-b border-line bg-surface"
      >
        <div className="absolute top-2 left-4">{back}</div>
        <h1 className="sr-only">Pick on map</h1>
        <div
          role="status"
          className="flex min-h-[60px] flex-col items-center justify-center px-14 py-2 text-center"
        >
          {/* One line each, however long: a taller header would move the pin,
              and so the place under it. */}
          <p className="card-title w-full truncate">
            {landmark?.name ?? "Pick on map"}
          </p>
          <p className="small w-full truncate text-muted">
            {sameAsFrom
              ? "This is where you board."
              : (landmark?.detail ??
                (landmark ? "" : "Move the map to a place"))}
          </p>
        </div>
      </header>
      <div
        ref={area}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-center"
      >
        {/* The tip of the pin is the spot; the pin stands on it. */}
        <div ref={pinRef} className={failed ? "hidden" : "-mt-10"}>
          {pin}
        </div>
      </div>
      <section
        ref={bar}
        aria-label="Pick on map"
        data-map-sheet="fit"
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col border-t border-line bg-surface px-4 pt-3 pb-[max(8px,env(safe-area-inset-bottom))]"
      >
        {failed ? (
          <div className="flex flex-col items-start gap-3">
            <p className="body text-muted">
              Picking a spot needs the map. Type a place instead.
            </p>
            <ButtonLink href="/search" variant="outline">
              Type a place
            </ButtonLink>
          </div>
        ) : (
          <Button
            block
            disabled={!landmark || sameAsFrom}
            onClick={use}
            className="disabled:cursor-default disabled:bg-ground disabled:text-muted"
          >
            {action}
          </Button>
        )}
        <MapCredit className="mt-2" />
      </section>
    </>
  );
}
