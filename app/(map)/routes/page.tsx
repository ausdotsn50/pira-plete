import type { Metadata } from "next";

import { BackButton } from "@/components/BackButton";
import { MapSheet } from "@/components/MapSheet";
import { RouteCards } from "@/components/RouteCards";
import { routeRepository } from "@/lib/data";
import { routeHref } from "@/lib/route-map";
import { vehicleText } from "@/lib/route-words";

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

export const metadata: Metadata = { title: "Routes – Pira Plete" };

// LTFRB MC 2024-035, the approved LPTRP of Tacloban City, as the LTFRB
// publishes it under Memorandum Circulars on its website.
const LPTRP_URL =
  "https://ltfrb.gov.ph/wp-content/uploads/2024/09/MC-2024-035.pdf";

/**
 * Browse routes: every shown route, in a sheet over the map, opened from the
 * home's Routes shortcut. The list is in the page's HTML, so it works before
 * and without the map. Back, top left, is the only way out: a close button
 * would go to the same place, and two buttons that do one thing make
 * commuters wonder how they differ.
 *
 * Top to bottom, by the commuter's questions (board 2D): where am I (Routes,
 * the shortcut's own word), can I trust it (one line: official LTFRB
 * routes), which is my ride (the cards, the biggest thing on the screen),
 * and where does this come from (the source, small, with the map credit).
 */
export default function RoutesPage() {
  const title = "Routes";
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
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
      <MapSheet
        label={title}
        size="tall"
        footnote={
          // 24px under the cards, so it reads as small print and not as
          // part of the last card.
          <p className="mt-6 text-[11px] leading-[1.4] text-muted">
            Source:{" "}
            {/* Commuters don't say "LPTRP", so the link says "route plan".
                A new tab keeps the routes open behind the PDF; screen
                readers hear that before they tap. */}
            <a
              href={LPTRP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              LTFRB route plan for Tacloban City (PDF)
              <span className="sr-only">, opens in a new tab</span>
            </a>
          </p>
        }
      >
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
