// The fare guide form (UC21, UC23): the guide's regular rates, from which
// its table of 50 rows is worked out, regular and 20% discounted, to the
// nearest ₱0.25, and stored as "computed".
// The app reads every fare from the stored table, never from the formula.
// The formula reproduces both printed traditional PUJ guides (2023 and 2026)
// row for row (lib/fare.test.ts, T1).
import {
  FarePeriodSchema,
  VehicleClassSchema,
  type FarePeriod,
} from "../schema";
import type { FieldErrors, Parsed } from "./route-form";

export type FareGuideFields = {
  vehicle_class: string;
  effective_from: string;
  source: string;
  base_km: string;
  regular_base: string;
  regular_per_km: string;
};

const ID_PREFIX = { traditional_puj: "trad", modern_puj: "modern" } as const;

/** LTFRB rounds every fare to the nearest ₱0.25. */
export const ROUNDING_STEP = 25;

/**
 * Students, senior citizens and PWDs pay 80% of the regular fare: 20% off,
 * by law (RA 11314, RA 9994, RA 10754).
 */
export const DISCOUNTED_SHARE = 0.8;

/** The table's 50 rows: km 1 to 50. */
export const TABLE_KMS = Array.from({ length: 50 }, (_, i) => i + 1);

/** "16.00" or "₱16" as centavos, or undefined. */
export function pesosToCentavos(text: string): number | undefined {
  const match = /^\s*₱?\s*(\d+)(?:\.(\d{1,2}))?\s*$/.exec(text);
  if (!match) return undefined;
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
}

const round = (amount: number) =>
  Math.round(amount / ROUNDING_STEP) * ROUNDING_STEP;

type Rates = { base: number; per_km: number };

/** The regular fare for a distance, before rounding: the add-on formula. */
const unrounded = (rates: Rates, baseKm: number, distance: number) =>
  rates.base + rates.per_km * Math.max(0, distance - baseKm);

export type TableRow = { km: number; regular: number; discounted: number };

/**
 * The 50 rows worked out from the regular rates: the base fare for the
 * first base km, then the per-km rate for each km after; the discounted
 * fare is 20% off before rounding; both to the nearest ₱0.25.
 */
export function tableFromRates(guide: {
  base_km: number;
  regular: Rates;
}): TableRow[] {
  return TABLE_KMS.map((km) => {
    const regular = unrounded(guide.regular, guide.base_km, km);
    return {
      km,
      regular: round(regular),
      discounted: round(regular * DISCOUNTED_SHARE),
    };
  });
}

/**
 * The discounted rates the regular ones give, to the centavo, stored and
 * shown with the guide. The table doesn't use them: its discounted fares
 * are 80% of each regular fare before rounding.
 */
export const discountedRates = (regular: Rates): Rates => ({
  base: Math.round(regular.base * DISCOUNTED_SHARE),
  per_km: Math.round(regular.per_km * DISCOUNTED_SHARE),
});

/**
 * A fare guide from the form, its table worked out from its rates. `today`
 * is the Manila date: a guide can't be backdated (UC21, UC23).
 */
export function parseFareGuideForm(
  fields: FareGuideFields,
  today: string,
): Parsed<FarePeriod, FareGuideFields> {
  const errors: FieldErrors<FareGuideFields> = {};
  const vehicle = VehicleClassSchema.safeParse(fields.vehicle_class);
  if (!vehicle.success) errors.vehicle_class = "Choose the vehicle type.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.effective_from)) {
    errors.effective_from = "Choose the date it takes effect.";
  } else if (fields.effective_from < today) {
    errors.effective_from = "A fare guide can’t be backdated.";
  }
  if (!fields.source.trim())
    errors.source = "Name the LTFRB document it comes from.";
  const money = (key: keyof FareGuideFields) => {
    const value = pesosToCentavos(fields[key]);
    if (value === undefined) errors[key] = "Write it like 14.00.";
    return value ?? 0;
  };
  const regular = {
    base: money("regular_base"),
    per_km: money("regular_per_km"),
  };
  const baseKm = Number(fields.base_km);
  if (!Number.isInteger(baseKm) || baseKm < 1)
    errors.base_km = "Use a whole number of km.";
  if (Object.keys(errors).length > 0 || !vehicle.success)
    return { ok: false, errors };

  const parsed = FarePeriodSchema.safeParse({
    id: `${ID_PREFIX[vehicle.data]}-${fields.effective_from}`,
    vehicle_class: vehicle.data,
    effective_from: fields.effective_from,
    source: fields.source.trim(),
    table_origin: "computed",
    base_km: baseKm,
    rounding_step: ROUNDING_STEP,
    regular,
    discounted: discountedRates(regular),
    table: tableFromRates({ base_km: baseKm, regular }),
  });
  if (!parsed.success)
    return {
      ok: false,
      errors: {
        regular_base: parsed.error.issues[0]?.message ?? "Check the rates.",
      },
    };
  return { ok: true, value: parsed.data };
}

/** Where a guide stands on a date: in force, waiting to start, or replaced. */
export function guideStatus(
  guide: FarePeriod,
  all: readonly FarePeriod[],
  today: string,
): "current" | "scheduled" | "past" {
  if (guide.effective_from > today) return "scheduled";
  const newer = all.some(
    (other) =>
      other.vehicle_class === guide.vehicle_class &&
      other.effective_from > guide.effective_from &&
      other.effective_from <= today,
  );
  return newer ? "past" : "current";
}

const pesos = (amount: number) =>
  `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, "0")}`;

export function fareGuideFields(guide: FarePeriod): FareGuideFields {
  return {
    vehicle_class: guide.vehicle_class,
    effective_from: guide.effective_from,
    source: guide.source,
    base_km: String(guide.base_km),
    regular_base: pesos(guide.regular.base),
    regular_per_km: pesos(guide.regular.per_km),
  };
}
