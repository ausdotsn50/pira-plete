// Builds data/fares.json from the transcribed LTFRB fare guide.
//
//   pnpm data:fares <path to the transcribed fare guide JSON>
//
// Only tables transcribed from an LTFRB guide go in; computed tables are left
// out. Amounts become whole centavos. lib/dataset.ts checks the result on
// every build and test run.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

type SourceRates = { base_fare: string; per_km_after_base: string };

type SourcePeriod = {
  id: string;
  effective_from: string;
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

const toRates = (rates: SourceRates) => ({
  base: toCentavos(rates.base_fare),
  per_km: toCentavos(rates.per_km_after_base),
});

const sourcePath = process.argv[2];
if (!sourcePath) {
  console.error(
    "Usage: pnpm data:fares <path to the transcribed fare guide JSON>",
  );
  process.exit(1);
}

const guide = JSON.parse(readFileSync(sourcePath, "utf8")) as SourceGuide;

const periods = guide.periods.flatMap((period) => {
  if (!period.table_source.startsWith("Transcribed")) {
    console.log(
      `Left out ${period.id}: its table is not transcribed from an LTFRB guide.`,
    );
    return [];
  }
  return [
    {
      id: period.id,
      vehicle_class: guide.vehicle_class,
      effective_from: period.effective_from,
      source: period.table_source,
      table_origin: "transcribed",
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

const outPath = path.join(process.cwd(), "data", "fares.json");
writeFileSync(outPath, `${JSON.stringify(periods, null, 2)}\n`);
console.log(
  `Wrote ${periods.length} fare periods to data/fares.json: ${periods.map((p) => p.id).join(", ")}`,
);
