import { formatPeso } from "@/lib/money";
import type { Centavos } from "@/lib/types";

type MoneyProps = {
  amount: Centavos;
  /** A type style such as fare-display, or any other classes. */
  className?: string;
};

/**
 * An official fare, always in tabular figures so the digits line up and
 * don't shift when the amount changes. Use it for every fare on screen.
 */
export function Money({ amount, className }: MoneyProps) {
  return (
    <span className={["tabular-nums", className].filter(Boolean).join(" ")}>
      {formatPeso(amount)}
    </span>
  );
}
