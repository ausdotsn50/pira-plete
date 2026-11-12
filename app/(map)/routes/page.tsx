import type { Metadata } from "next";

import { BackButton } from "@/components/BackButton";
import { MapSheet } from "@/components/MapSheet";
import { RouteCards } from "@/components/RouteCards";
import { RoutePlanSource } from "@/components/RoutePlanSource";
import { routeRepository } from "@/lib/data";
import { routeHref } from "@/lib/route-map";
import { vehicleText } from "@/lib/route-words";

export const metadata: Metadata = { title: "Routes – Pira Plete" };

/**
 * Browse routes: every route in the LTFRB route plan (decision 0015), in a
 * sheet over the map, opened from the home's Routes shortcut. A route
 * without a fare matrix yet is listed too: its page shows its route plan
 * row. Trips and fares still use complete routes only. The list is in the
 * page's HTML, so it works before and without the map. Back, top left, is
 * the only way out: a close button would go to the same place, and two
 * buttons that do one thing make commuters wonder how they differ.
 *
 * Top to bottom, by the commuter's questions (board 2D): where am I (Routes,
 * the shortcut's own word), can I trust it (one line: official LTFRB
 * routes), which is my ride (the cards, the biggest thing on the screen),
 * and where does this come from (the source, small, with the map credit).
 */
export default function RoutesPage() {
  const title = "Routes";
  const routes = routeRepository.listRoutes({ includeIncomplete: true });
  const cards = routes.map((route) => {
    const photo = routeRepository.routePhoto(route);
    return {
      href: routeHref(route),
      photo: photo && {
        src: photo.src,
        width: photo.width,
        height: photo.height,
      },
      name: route.name,
      // The same vehicle words as the trip options. Loop and stop count
      // left the card: they don't help a commuter pick their ride.
      details: vehicleText(route),
    };
  });

  return (
    <>
      <BackButton href="/" label="Back to the map" />
      <MapSheet label={title} size="tall" footnote={<RoutePlanSource />}>
        {/* The heading at 24px extra bold over its 16px line: 1.5 times
            both the line and the rows' 16px names, so it leads the sheet,
            and a step under the home's 26px greeting. 4px between them,
            16px down to the rows (with the list's own 8px): one group, then
            the list. */}
        <div className="flex flex-col gap-1 pt-4 pb-2">
          <h1 className="text-[24px] leading-[1.2] font-extrabold">{title}</h1>
          <p className="body text-muted">
            Official LTFRB routes in Tacloban City
          </p>
        </div>
        <RouteCards routes={cards} />
      </MapSheet>
    </>
  );
}
