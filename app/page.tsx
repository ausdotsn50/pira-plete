import { AppHeader } from "@/components/AppHeader";
import { FromToMarker } from "@/components/FromToMarker";
import { Icon } from "@/components/Icon";
import { TripSearch } from "@/components/TripSearch";
import { routeRepository } from "@/lib/data";
import { searchLandmarks } from "@/lib/search";

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/** Trip search (UC01, H01): pick where you board, then where you're going. */
export default function SearchPage() {
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });

  return (
    <div className="mx-auto flex h-dvh w-full max-w-screen flex-col">
      <AppHeader />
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
