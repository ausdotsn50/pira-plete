// "Today" for a fare is today in Manila (decision 0002), whatever time zone
// the device or server is in. Built on Intl, so no date library.
const manila = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The date in Manila at an instant, as YYYY-MM-DD. */
export function manilaDate(instant: Date): string {
  // formatToParts names each piece, so the result doesn't depend on how a
  // locale orders or separates the year, month and day.
  const parts = Object.fromEntries(
    manila.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** A YYYY-MM-DD date in words: "2026-09-28" is "28 September 2026". */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${day} ${MONTHS[(month ?? 1) - 1]} ${year}`;
}
