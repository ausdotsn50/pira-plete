import { formatDate } from "@/lib/dates";
import type { FarePeriod } from "@/lib/schema";

const CLASS_WORDS: Record<FarePeriod["vehicle_class"], string> = {
  traditional_puj: "traditional PUJ",
  modern_puj: "modern PUJ",
};

/**
 * Where a fare comes from: the LTFRB rate and the date it took effect. The
 * 2026-09-28 rate is official, so no Provisional tag (decision 0006).
 */
export function ProvenanceLine({ period }: { period: FarePeriod }) {
  return (
    <p className="caption text-muted">
      Fares follow the LTFRB {CLASS_WORDS[period.vehicle_class]} rate, effective{" "}
      {formatDate(period.effective_from)}.
    </p>
  );
}
