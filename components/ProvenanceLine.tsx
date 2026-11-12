import { formatDate } from "@/lib/dates";
import type { FarePeriod } from "@/lib/schema";

const CLASS_WORDS: Record<FarePeriod["vehicle_class"], string> = {
  traditional_puj: "traditional PUJ",
  modern_puj: "modern PUJ",
};

/** "traditional PUJ", for lines that name a fare guide. */
export const fareClassWords = (period: Pick<FarePeriod, "vehicle_class">) =>
  CLASS_WORDS[period.vehicle_class];

type ProvenanceLineProps = {
  period: FarePeriod;
  /** A newer guide that starts after the trip date (UC08). */
  next?: FarePeriod;
};

/**
 * Where a fare comes from: the LTFRB rate and the date it took effect
 * (UC08). The 2026-09-28 rate is official, so no Provisional tag (decision
 * 0006). When a newer guide is scheduled, its start date follows.
 */
export function ProvenanceLine({ period, next }: ProvenanceLineProps) {
  return (
    <p className="caption text-muted">
      Fares follow the LTFRB {fareClassWords(period)} rate, effective{" "}
      {formatDate(period.effective_from)}.
      {next && (
        <> New rate takes effect on {formatDate(next.effective_from)}.</>
      )}
    </p>
  );
}
