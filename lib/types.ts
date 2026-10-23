// At runtime Centavos and Km are plain numbers. The brand exists only for the
// type checker, so a distance can never be passed where a fare is expected.
declare const brand: unique symbol;

type Brand<T, Name extends string> = T & { readonly [brand]: Name };

/** An amount of money in whole centavos: 1600 is ₱16.00. */
export type Centavos = Brand<number, "Centavos">;

/** A distance in kilometres. */
export type Km = Brand<number, "Km">;

/** The one place a bare number becomes Centavos. A fraction of a centavo is always a bug. */
export const centavos = (amount: number): Centavos => {
  if (!Number.isInteger(amount)) {
    throw new RangeError(`Centavos must be a whole number, got ${amount}`);
  }
  return amount as Centavos;
};

/** The one place a bare number becomes a Km. */
export const km = (distance: number): Km => distance as Km;
