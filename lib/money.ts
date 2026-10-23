import type { Centavos } from "./types";

/**
 * An official fare as written on screen: "₱15.25", always with two decimals.
 * The one place centavos become pesos (decision 0002). Whole-number
 * arithmetic only, so there is no floating-point drift.
 */
export function formatPeso(amount: Centavos): string {
  if (amount < 0) {
    throw new RangeError(`A fare can't be negative, got ${amount}`);
  }
  const pesos = Math.floor(amount / 100);
  const cents = String(amount % 100).padStart(2, "0");
  return `₱${pesos}.${cents}`;
}
