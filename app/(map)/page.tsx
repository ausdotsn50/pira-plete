import Link from "next/link";

import { Greeting } from "@/components/Greeting";
import { Icon } from "@/components/Icon";
import { MapControls } from "@/components/MapControls";
import { MapSheet } from "@/components/MapSheet";
import { RoutesShortcut } from "@/components/RoutesShortcut";
import { routeRepository } from "@/lib/data";

// Local development and Vercel previews also show routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * The home (board 24, decision 0013): the map of Tacloban with no logo on
 * it; the map's buttons on the right and the way into the routes on the
 * left, just above the sheet; and the sheet with a greeting and the
 * search bar that opens the trip search. Landmarks are the search's job.
 */
export default function HomePage() {
  // The Routes circle shows the first shown route's photo, if one has one.
  const photo = routeRepository
    .listRoutes({ includeIncomplete: showIncomplete })
    .map((route) => routeRepository.routePhoto(route))
    .find((found) => found !== undefined);
  return (
    <MapSheet label="Trip search">
      <div className="absolute right-4 bottom-full mb-4">
        <MapControls
          zoomInIcon={<Icon name="add" size={22} tone="on-fill" />}
          zoomOutIcon={<Icon name="remove" size={22} tone="on-fill" />}
          compassIcon={<Icon name="navigate" size={22} tone="accent" />}
        />
      </div>
      <div className="absolute bottom-full left-4 mb-4">
        <RoutesShortcut photo={photo?.src} />
      </div>
      <div className="mt-5 mb-3">
        <Greeting />
      </div>
      <Link
        href="/search"
        className="flex h-control-lg items-center gap-3 rounded-field border-(length:--border-mid) border-line bg-ground px-3.5 text-[16px] text-muted"
      >
        <Icon name="search-outline" tone="muted" />
        Search a landmark, like Robinsons
      </Link>
    </MapSheet>
  );
}
