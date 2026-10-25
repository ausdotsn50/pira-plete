import Link from "next/link";

import { FromToMarker } from "./FromToMarker";

type TripFieldProps = { from: string; to: string };

/**
 * The trip at the top of the trip sheets (decision 0012): the home's search
 * bar with the trip filled in, From over To. The whole field opens the
 * search to change it; Next.js keeps the search page alive, so both fields
 * are still filled there.
 */
export function TripField({ from, to }: TripFieldProps) {
  return (
    <Link
      href="/search"
      aria-label={`Change the trip, ${from} to ${to}`}
      className="flex items-center gap-3 rounded-field border-(length:--border-mid) border-line bg-shoulder py-2.5 pr-4 pl-3.5"
    >
      <FromToMarker length={6} />
      {/* Rows 20px tall with an 11px gap, so each name lines up with its
          marker icon (20px icon, the 6px line and its gaps, 20px icon). */}
      <span className="flex min-w-0 grow flex-col gap-2.75">
        <span className="label leading-5 text-asphalt">{from}</span>
        <span className="label leading-5 text-asphalt">{to}</span>
      </span>
      <span className="label shrink-0 text-civic">Edit</span>
    </Link>
  );
}
