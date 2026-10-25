import type { Metadata } from "next";

import { BackButton } from "@/components/BackButton";
import { FromToMarker } from "@/components/FromToMarker";
import { Icon } from "@/components/Icon";
import { TripSearch } from "@/components/TripSearch";
import { routeRepository } from "@/lib/data";
import { searchLandmarks } from "@/lib/search";

export const metadata: Metadata = { title: "Search – Pira Plete" };

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * Trip search (UC01): pick where you board, then where you're going. Opened
 * from the search bar on the map; Back returns to the map.
 */
export default function SearchPage() {
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });

  return (
    <div className="mx-auto flex h-dvh w-full max-w-screen flex-col">
      <div className="flex h-14 shrink-0 items-center px-4">
        <BackButton href="/" label="Back to the map" variant="plain" />
      </div>
      <main className="flex min-h-0 flex-1 flex-col">
        <h1 className="sr-only">Trip search</h1>
        <TripSearch
          landmarks={searchLandmarks(routeRepository, routes)}
          marker={<FromToMarker length={35} />}
          locateIcon={<Icon name="locate-outline" tone="civic" />}
          mapIcon={<Icon name="map-outline" tone="civic" />}
          pinIcon={<Icon name="location-outline" tone="kerb" />}
          clearIcon={<Icon name="close-circle" tone="kerb" />}
        />
      </main>
    </div>
  );
}
