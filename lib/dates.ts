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

const manilaHourFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  hour: "numeric",
  hourCycle: "h23",
});

/** The hour in Manila at an instant, 0 to 23. */
export function manilaHour(instant: Date): number {
  return Number(
    manilaHourFormat.formatToParts(instant).find((part) => part.type === "hour")
      ?.value,
  );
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

/**
 * A YYYY-MM-DD date in words: "2026-09-28" is "28 September 2026". Short,
 * for small print that should fit one line: "28 Sep 2026".
 */
export function formatDate(
  isoDate: string,
  { short = false }: { short?: boolean } = {},
): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const name = MONTHS[(month ?? 1) - 1] ?? "";
  return `${day} ${short ? name.slice(0, 3) : name} ${year}`;
}

/** The day before a YYYY-MM-DD date: "2026-09-28" gives "2026-09-27". */
export function dayBefore(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  // Noon UTC, so no time zone can move the date.
  const date = new Date(Date.UTC(year!, month! - 1, day!, 12));
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

const manilaClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h12",
});

/** A moment in Manila for people, as "13 Nov 2026, 4:05 pm" (the admin's change log). */
export function formatManilaTime(instant: Date): string {
  const parts = Object.fromEntries(
    manilaClock.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  const period = (parts.dayPeriod ?? "").toLowerCase();
  return `${formatDate(manilaDate(instant), { short: true })}, ${parts.hour}:${parts.minute} ${period}`;
}
