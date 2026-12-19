// Form pieces for the admin console: a label above each field, its error
// under it in error red (kept for form errors, never fares or warnings), tied
// together for screen readers.
import { useId, type ReactNode } from "react";

import { cx } from "../cx";

type Common = {
  name: string;
  label: string;
  error?: string;
  hint?: string;
};

// Sand like the app's search field, so a field shows on a white card: its
// pale border alone is decoration, not enough to find it by.
const control = (error?: string) =>
  cx(
    "body rounded-control border-(length:--border-mid) bg-ground px-3",
    error ? "border-error" : "border-line",
  );

/**
 * A field's id: its name, made unique. Next keeps pages alive, hidden, after
 * leaving them, so two forms with a "name" field can be in the page at once,
 * and a label must point at the one on screen.
 */
function useFieldId(name: string) {
  return `${name}-${useId().replace(/\W/g, "")}`;
}

function Frame({
  id,
  label,
  error,
  hint,
  children,
}: Common & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="small font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="caption text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${id}-error`} className="small text-error">
          {error}
        </p>
      )}
    </div>
  );
}

const described = (id: string, error?: string, hint?: string) =>
  [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") ||
  undefined;

export function TextField({
  defaultValue,
  type = "text",
  onChange,
  ...common
}: Common & {
  defaultValue?: string;
  type?: string;
  /** Called with each new value, for a page that shows what's typed. */
  onChange?: (value: string) => void;
}) {
  const { name, error, hint } = common;
  const id = useFieldId(name);
  return (
    <Frame {...common} id={id}>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        onChange={onChange && ((event) => onChange(event.target.value))}
        aria-invalid={error ? true : undefined}
        aria-describedby={described(id, error, hint)}
        className={cx(control(error), "min-h-tap")}
      />
    </Frame>
  );
}

export function TextArea({
  defaultValue,
  rows = 6,
  mono = false,
  ...common
}: Common & {
  defaultValue?: string;
  rows?: number;
  /** Monospaced, for tables typed as text (fare guides), so columns line up. */
  mono?: boolean;
}) {
  const { name, error, hint } = common;
  const id = useFieldId(name);
  return (
    <Frame {...common} id={id}>
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={described(id, error, hint)}
        className={cx(control(error), "py-2", mono && "font-mono text-[14px]")}
      />
    </Frame>
  );
}

export function Select({
  defaultValue,
  options,
  ...common
}: Common & {
  defaultValue?: string;
  options: { value: string; label: string }[];
}) {
  const { name, error, hint } = common;
  const id = useFieldId(name);
  return (
    <Frame {...common} id={id}>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={described(id, error, hint)}
        className={cx(control(error), "min-h-tap")}
      >
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Frame>
  );
}

export const VEHICLE_OPTIONS = [
  { value: "traditional_puj", label: "Traditional PUJ" },
  { value: "modern_puj", label: "Modern PUJ" },
];
