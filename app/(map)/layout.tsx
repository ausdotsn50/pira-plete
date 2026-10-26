import type { ReactNode } from "react";

import { Icon } from "@/components/Icon";
import { InfoNote } from "@/components/InfoNote";
import { MapLoader } from "@/components/MapLoader";
import { routeRepository } from "@/lib/data";
import { routeMapData } from "@/lib/route-map";

// Local development and Vercel previews also show routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * The map screens (the home, the routes list, the route pages): one map
 * across the whole screen, kept loaded from page to page, with each page's
 * sheet and buttons over it. The pages work before and without the map.
 */
export default function MapLayout({ children }: { children: ReactNode }) {
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
  return (
    <div className="relative mx-auto h-dvh w-full max-w-screen overflow-hidden bg-concrete">
      <MapLoader
        data={routeMapData(routeRepository, routes)}
        failed={
          <InfoNote>
            The map didn’t load. Everything below still works.
          </InfoNote>
        }
        compassIcon={<Icon name="navigate" size={18} tone="asphalt" />}
      />
      {children}
    </div>
  );
}
