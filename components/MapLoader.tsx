"use client";

// Decides when the routes map loads: straight away, after "Show map" when
// saving data, or not at all if it fails. The routes list never waits for it.
import dynamic from "next/dynamic";
import {
  useCallback,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { RouteMapData } from "@/lib/route-map";

import { Button } from "./Button";
import { MapCurtain } from "./MapCurtain";
import { waitForMap, type Connection } from "./map-loading";
import { setMapFailed } from "./map-view";

// MapLibre is about 300 KB of code, so it comes in its own chunk, only in the
// browser, once the page is showing (CLAUDE.md). Until it has drawn, the
// curtain covers it.
const MapCanvas = dynamic(() => import("./MapCanvas"), {
  ssr: false,
  loading: () => <MapCurtain />,
});

/** How long the curtain takes to fade away, as in MapCurtain. */
const LIFT_MS = 300;

const connection = () =>
  (navigator as Navigator & { connection?: Connection }).connection;
// Read once: a connection that changes while the map is open doesn't matter.
const subscribe = () => () => {};

type MapLoaderProps = {
  data: RouteMapData;
  /** What shows if the map fails; rendered on the server, as it has an icon. */
  failed: ReactNode;
};

export function MapLoader({ data, failed }: MapLoaderProps) {
  // null on the server, which can't know the connection: nothing shows there.
  const wait = useSyncExternalStore(
    subscribe,
    () => waitForMap(connection()),
    () => null,
  );
  const [asked, setAsked] = useState(false);
  const [broken, setBroken] = useState(false);
  const fail = useCallback(() => {
    setBroken(true);
    setMapFailed();
  }, []);
  // Up while the map loads, lifting as it fades away, then gone. Once per
  // load of the map: it stays loaded from page to page after that.
  const [curtain, setCurtain] = useState<"up" | "lifting" | "gone">("up");
  const ready = useCallback(() => {
    setCurtain("lifting");
    window.setTimeout(() => setCurtain("gone"), LIFT_MS + 50);
  }, []);

  // The server can't know the connection, so it shows the curtain too.
  if (wait === null) return <MapCurtain />;
  if (broken) return <Centred>{failed}</Centred>;
  if (wait && !asked) {
    return (
      <Centred>
        <p className="caption text-center text-muted">
          To save data, the map loads when you ask.
        </p>
        <Button variant="outline" onClick={() => setAsked(true)}>
          Show map
        </Button>
      </Centred>
    );
  }
  return (
    <>
      <MapCanvas data={data} onError={fail} onReady={ready} />
      {curtain !== "gone" && <MapCurtain lifting={curtain === "lifting"} />}
    </>
  );
}

/**
 * Near the top of the map, under the floating buttons: the sheet covers
 * the lower part of the screen.
 */
function Centred({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-x-0 top-20 flex flex-col items-center gap-3 px-5">
      {children}
    </div>
  );
}
