import { formatDate } from "@/lib/dates";
import type { FarePeriod } from "@/lib/schema";

import { fareClassWords } from "./ProvenanceLine";

/**
 * Each LTFRB fare guide, as the LTFRB shares it, by vehicle class. The
 * traditional PUJ guide effective 2026-09-28 holds both of its periods: the
 * new rate, and the old one in its "OLD FARE RATE" columns. A class without
 * a guide here is named without a link.
 */
export const FARE_GUIDE_URLS: Partial<
  Record<FarePeriod["vehicle_class"], string>
> = {
  traditional_puj:
    "https://drive.google.com/file/d/15IcGdAKFdlSAqaCy8SHh759e6OP8mIZF/view",
};

/**
 * Where a trip's fare comes from, in the small print at the foot of its
 * details (RouteSheet's footnote), just above the map credit: one line per
 * LTFRB fare guide, linking to the guide. It names the vehicle class, so
 * the photo card doesn't repeat it. Not on the trip options: the routes of
 * one trip can be different vehicles, with different guides. The short
 * month keeps it on one line on a phone. 20px under what comes before it.
 */
export function FareSource({ periods }: { periods: readonly FarePeriod[] }) {
  if (periods.length === 0) return null;
  return (
    <div className="mt-5 flex flex-col text-[11px] leading-[1.4] text-muted">
      {periods.map((period) => {
        const name = `LTFRB ${fareClassWords(period)} fare guide`;
        const url = FARE_GUIDE_URLS[period.vehicle_class];
        return (
          <p key={period.id}>
            Fares:{" "}
            {url ? (
              // As the route plan's link: a new tab keeps the trip open
              // behind the PDF; screen readers hear that before they tap.
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                {name} (PDF)
                <span className="sr-only">, opens in a new tab</span>
              </a>
            ) : (
              name
            )}
            , effective {formatDate(period.effective_from, { short: true })}
          </p>
        );
      })}
    </div>
  );
}
