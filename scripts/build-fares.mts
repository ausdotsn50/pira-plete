// Builds data/fares.json from the transcribed LTFRB fare guides, one file
// for each vehicle type.
//
//   pnpm data:fares <transcribed fare guide JSON> [<another one> ...]
//
// Only tables transcribed from an LTFRB guide go in; computed tables are left
// out, and so is a period with no start date, because the app picks a rate by
// the date it starts. Amounts become whole centavos. lib/dataset.ts checks
// the result on every build and test run.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

type SourceRates = { base_fare: string; per_km_after_base: string };

type SourcePeriod = {
  id: string;
  effective_from: string | null;
  regular: SourceRates;
  discounted: SourceRates;
  base_km: number;
  rounding: string;
  table_source: string;
  table: { km: number; regular: string; discounted: string }[];
};

type SourceGuide = { vehicle_class: string; periods: SourcePeriod[] };

// "16.00" is 1600. Parsing the text avoids 16.1 * 100 = 1610.0000000000002.
function toCentavos(pesos: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(pesos);
  if (!match) throw new Error(`Not a peso amount with 2 decimals: "${pesos}"`);
  return Number(match[1]) * 100 + Number(match[2]);
}

// "nearest 0.25" is 25 centavos.
function toRoundingStep(rounding: string): number {
  const match = /^nearest (\d+\.\d{2})$/.exec(rounding);
  if (!match?.[1]) throw new Error(`Unknown rounding: "${rounding}"`);
  return toCentavos(match[1]);
}

/**
 * The periods whose guide nobody has found on the LTFRB website yet
 * (https://ltfrb.gov.ph/fare-rates/). Their fares show a Provisional tag.
 * Take a period out of this list once a person finds the same guide there.
 */
const PROVISIONAL = new Set(["aircon-modern-2026-09-28"]);

const toRates = (rates: SourceRates) => ({
  base: toCentavos(rates.base_fare),
  per_km: toCentavos(rates.per_km_after_base),
});

const sourcePaths = process.argv.slice(2);
if (sourcePaths.length === 0) {
  console.error(
    "Usage: pnpm data:fares <transcribed fare guide JSON> [<another one> ...]",
  );
  process.exit(1);
}

const periods = sourcePaths.flatMap((sourcePath) => {
  const guide = JSON.parse(readFileSync(sourcePath, "utf8")) as SourceGuide;
  return guide.periods.flatMap((period) => {
    if (!period.table_source.startsWith("Transcribed")) {
      console.log(
        `Left out ${period.id}: its table is not transcribed from an LTFRB guide.`,
      );
      return [];
    }
    if (period.effective_from === null) {
      console.log(`Left out ${period.id}: it has no start date.`);
      return [];
    }
    return [
      {
        id: period.id,
        vehicle_class: guide.vehicle_class,
        effective_from: period.effective_from,
        source: period.table_source,
        table_origin: "transcribed",
        provisional: PROVISIONAL.has(period.id),
        base_km: period.base_km,
        rounding_step: toRoundingStep(period.rounding),
        regular: toRates(period.regular),
        discounted: toRates(period.discounted),
        table: period.table.map((row) => ({
          km: row.km,
          regular: toCentavos(row.regular),
          discounted: toCentavos(row.discounted),
        })),
      },
    ];
  });
});

const outPath = path.join(process.cwd(), "data", "fares.json");
writeFileSync(outPath, `${JSON.stringify(periods, null, 2)}\n`);
console.log(
  `Wrote ${periods.length} fare periods to data/fares.json: ${periods.map((p) => p.id).join(", ")}`,
);
