"use client";

// A fare guide (UC21 add, UC23 correct a scheduled one): what it is and its
// regular rates. Its table of 50 rows, regular and 20% discounted, is worked
// out from them, shown here as they're typed, so it can be checked against
// the printed guide.
import { useActionState, useId, useRef, useState, type ReactNode } from "react";

import type { GuideState } from "@/app/admin/actions";
import {
  discountedRates,
  pesosToCentavos,
  tableFromRates,
  type FareGuideFields,
} from "@/lib/admin/fare-guide-form";
import { formatPeso } from "@/lib/money";
import type { Centavos } from "@/lib/types";

import { Button, ButtonLink } from "../Button";
import { cx } from "../cx";
import { Banner } from "./Banner";
import { FormFooter } from "./FormFooter";
import { Select, TextField, VEHICLE_OPTIONS } from "./fields";
import { useFocusOnRefusal } from "./useFocusOnRefusal";

type FareGuideFormProps = {
  action: (state: GuideState, form: FormData) => Promise<GuideState>;
  initial: FareGuideFields;
  /** Correcting a scheduled guide: its vehicle type stays. */
  editing: boolean;
  cancelHref: string;
};

type RateKey = "base_km" | "regular_base" | "regular_per_km";

export function FareGuideForm({
  action,
  initial,
  editing,
  cancelHref,
}: FareGuideFormProps) {
  const [state, formAction, pending] = useActionState(action, {
    fields: initial,
  });
  const form = useRef<HTMLFormElement>(null);
  useFocusOnRefusal(state, form);
  const f = state.fields ?? initial;
  const e = state.errors ?? {};
  return (
    <form
      key={JSON.stringify(state)}
      ref={form}
      action={formAction}
      className="flex flex-col gap-6 rounded-card border border-line-card bg-surface p-6"
    >
      {state.message && (
        <Banner kind="error" title="Not saved">
          {state.message}
        </Banner>
      )}

      <Section title="The guide">
        <div className="grid gap-4 sm:grid-cols-2">
          {editing ? (
            <div className="flex flex-col gap-1">
              <span className="small font-semibold">Vehicle type</span>
              <span className="body flex min-h-tap items-center">
                {VEHICLE_OPTIONS.find((o) => o.value === f.vehicle_class)
                  ?.label ?? f.vehicle_class}
              </span>
              <input
                type="hidden"
                name="vehicle_class"
                value={f.vehicle_class}
              />
            </div>
          ) : (
            <Select
              name="vehicle_class"
              label="Vehicle type"
              options={VEHICLE_OPTIONS}
              defaultValue={f.vehicle_class}
              error={e.vehicle_class}
            />
          )}
          <TextField
            name="effective_from"
            label="Takes effect"
            type="date"
            defaultValue={f.effective_from}
            error={e.effective_from}
          />
        </div>
        <TextField
          name="source"
          label="Source"
          hint="The LTFRB document, as titled, like “LTFRB PUJ General Fare Guide effective 28 Sep 2026”."
          defaultValue={f.source}
          error={e.source}
        />
      </Section>

      <RatesAndTable fields={f} errors={e} />

      <FormFooter>
        <ButtonLink href={cancelHref} variant="text">
          Cancel
        </ButtonLink>
        <Button type="submit" size="compact" shape="control" disabled={pending}>
          {pending ? "Saving…" : "Save guide"}
        </Button>
      </FormFooter>
    </form>
  );
}

/** A titled part of the form, with a line of help under its title. */
function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <div className="flex flex-col gap-0.5">
        <h2 id={id} className="secondary font-bold">
          {title}
        </h2>
        {hint && <p className="caption text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * The regular rates, as printed above LTFRB's table, and the table they
 * give: km 1 to 50, regular and 20% discounted, to the nearest ₱0.25,
 * worked out as the rates are typed. The table only shows once every rate
 * reads as an amount.
 */
function RatesAndTable({
  fields,
  errors,
}: {
  fields: FareGuideFields;
  errors: Partial<Record<keyof FareGuideFields, string>>;
}) {
  const [rates, setRates] = useState<Record<RateKey, string>>({
    base_km: fields.base_km,
    regular_base: fields.regular_base,
    regular_per_km: fields.regular_per_km,
  });
  const set = (key: RateKey) => (value: string) =>
    setRates((all) => ({ ...all, [key]: value }));

  const base = pesosToCentavos(rates.regular_base);
  const perKm = pesosToCentavos(rates.regular_per_km);
  const baseKm = Number(rates.base_km);
  const regular =
    Number.isInteger(baseKm) &&
    baseKm >= 1 &&
    base !== undefined &&
    perKm !== undefined
      ? { base, per_km: perKm }
      : undefined;
  const table = regular && tableFromRates({ base_km: baseKm, regular });
  const discounted = regular && discountedRates(regular);
  const columns = "grid grid-cols-[3.5rem_1fr_1fr] items-center gap-3";

  return (
    <>
      <Section
        title="Rates"
        hint="The regular rates, as printed above LTFRB’s fare table."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            name="base_km"
            label="Base fare covers (km)"
            defaultValue={rates.base_km}
            error={errors.base_km}
            onChange={set("base_km")}
          />
          <TextField
            name="regular_base"
            label="Base fare"
            defaultValue={rates.regular_base}
            error={errors.regular_base}
            onChange={set("regular_base")}
          />
          <TextField
            name="regular_per_km"
            label="Each km after"
            defaultValue={rates.regular_per_km}
            error={errors.regular_per_km}
            onChange={set("regular_per_km")}
          />
        </div>
        <p className="small text-muted">
          Students, senior citizens and PWDs pay 20% less
          {discounted
            ? `: ${formatPeso(discounted.base as Centavos)}, then ${formatPeso(discounted.per_km as Centavos)} each km after.`
            : "."}
        </p>
      </Section>

      <Section
        title="Fare table"
        hint="Worked out from the rates, to the nearest ₱0.25. Check a few rows against the printed guide before saving."
      >
        {table ? (
          <div className="overflow-hidden rounded-control border border-line">
            <div
              aria-hidden="true"
              className={cx(
                columns,
                "caption border-b border-line bg-ground px-3 py-1.5 font-semibold text-muted",
              )}
            >
              <span>km</span>
              <span>Regular</span>
              <span>Discounted</span>
            </div>
            <table className="block max-h-96 overflow-y-auto bg-surface">
              <caption className="sr-only">
                The fare at each km, worked out from the rates
              </caption>
              <tbody className="block">
                {table.map((row) => (
                  <tr
                    key={row.km}
                    className={cx(
                      columns,
                      "secondary border-b border-divider px-3 py-2 tabular-nums last:border-0",
                    )}
                  >
                    <th
                      scope="row"
                      className="text-left font-normal text-muted"
                    >
                      {row.km}
                    </th>
                    <td>{formatPeso(row.regular as Centavos)}</td>
                    <td>{formatPeso(row.discounted as Centavos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="secondary rounded-control border border-dashed border-marker-dots bg-ground px-4 py-3 text-muted">
            Fill in the rates to see the table.
          </p>
        )}
      </Section>
    </>
  );
}
