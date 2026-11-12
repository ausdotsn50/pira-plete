import { formatDate } from "@/lib/dates";
import type { FarePeriod } from "@/lib/schema";

import { fareClassWords } from "./ProvenanceLine";

/**
 * Where the fares on the cards come from, in the small print at the foot of
 * the trip options (MapSheet's footnote), just above the map credit: one line
 * per LTFRB fare guide the cards use. It names the vehicle class, so the
 * cards don't repeat it. The short month keeps it on one line on a phone.
 * 20px under the last card's border.
 */
export function FareSource({ periods }: { periods: readonly FarePeriod[] }) {
  if (periods.length === 0) return null;
  return (
    <div className="mt-5 flex flex-col text-[11px] leading-[1.4] text-muted">
      {periods.map((period) => (
        <p key={period.id}>
          Fares: LTFRB {fareClassWords(period)} fare guide, effective{" "}
          {formatDate(period.effective_from, { short: true })}
        </p>
      ))}
    </div>
  );
}
