// At runtime a Peso or a Km is a plain number. The brand exists only for the
// type checker, so a distance can never be passed where a fare is expected.
declare const brand: unique symbol;

type Brand<T, Name extends string> = T & { readonly [brand]: Name };

/** An amount in Philippine pesos. */
export type Peso = Brand<number, "Peso">;

/** A distance in kilometres. */
export type Km = Brand<number, "Km">;

/** The one place a bare number becomes a Peso. */
export const peso = (amount: number): Peso => amount as Peso;

/** The one place a bare number becomes a Km. */
export const km = (distance: number): Km => distance as Km;
