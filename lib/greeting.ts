// The home sheet's greeting (decision 0013): good morning, noon, afternoon or
// evening in Waray, by the hour in Manila. The wording is Dina's to confirm.

/** The greeting for an hour in Manila, 0 to 23. */
export function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 11) return "Maupay nga aga!";
  if (hour >= 11 && hour < 14) return "Maupay nga udto!";
  if (hour >= 14 && hour < 18) return "Maupay nga kulop!";
  return "Maupay nga gab-i!";
}

/** Before the time is known (the prerendered page): just "good". */
export const GREETING_ANY_TIME = "Maupay!";
