// The home sheet's greeting (decision 0013): good morning, noon, afternoon or
// evening in Waray, by the hour in Manila. The wording is still to be confirmed.

/** The greeting for an hour in Manila, 0 to 23. */
export function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 11) return "Maupay nga aga!";
  if (hour >= 11 && hour < 14) return "Maupay nga udto!";
  if (hour >= 14 && hour < 18) return "Maupay nga kulop!";
  return "Maupay nga gab-i!";
}

/**
 * Before the time is known: the prerendered page's HTML, and what stays when
 * scripts are off. Just "good".
 */
export const GREETING_ANY_TIME = "Maupay!";

// The greeting for each hour, 0 to 23, worked out here so the hour rules stay
// in greetingFor and the page's script only looks one up.
const GREETINGS_BY_HOUR = Array.from({ length: 24 }, (_, hour) =>
  greetingFor(hour),
);

/**
 * The inline script that puts the hour's greeting into the heading with this
 * id. The browser runs it while it reads the page's HTML, before anything is
 * drawn, so a first open never shows "Maupay!" changing to the greeting.
 *
 * Manila is UTC+8 all year (no daylight saving), so the script takes the hour
 * as the UTC hour plus 8: the same hour manilaHour gets through Intl.
 */
export function greetingScript(id: string): string {
  const greetings = JSON.stringify(GREETINGS_BY_HOUR);
  return `{var h=document.getElementById(${JSON.stringify(id)});if(h)h.textContent=${greetings}[(new Date().getUTCHours()+8)%24]}`;
}
