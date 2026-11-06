import { centavos, type Centavos } from "./types";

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

/**
 * The whole-peso amount to have ready for an official fare (UC10): the
 * nearest whole peso, with ₱0.50 rounding up. ₱12.75 is ₱13, ₱11.25 is ₱11.
 * Drivers collect whole pesos; the official fare stays on screen above it.
 */
export function wholePeso(amount: Centavos): Centavos {
  if (amount < 0) {
    throw new RangeError(`A fare can't be negative, got ${amount}`);
  }
  return centavos(Math.floor((amount + 50) / 100) * 100);
}

/** A whole-peso amount as written on screen: "₱13", no decimals. */
export function formatWholePeso(amount: Centavos): string {
  if (amount % 100 !== 0) {
    throw new RangeError(`Not a whole-peso amount: ${amount} centavos`);
  }
  return `₱${amount / 100}`;
}
