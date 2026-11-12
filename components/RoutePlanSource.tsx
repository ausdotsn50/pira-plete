// LTFRB MC 2024-035, the approved LPTRP of Tacloban City, as the LTFRB
// publishes it under Memorandum Circulars on its website.
export const LPTRP_URL =
  "https://ltfrb.gov.ph/wp-content/uploads/2024/09/MC-2024-035.pdf";

/**
 * The route plan as a source, in the small print at the foot of a sheet
 * (MapSheet's footnote), just above the map credit. 24px under what comes
 * before it, so it reads as small print and not as part of the last item.
 */
export function RoutePlanSource() {
  return (
    <p className="mt-6 text-[11px] leading-[1.4] text-muted">
      Source:{" "}
      {/* Commuters don't say "LPTRP", so the link says "route plan". A new
          tab keeps the page open behind the PDF; screen readers hear that
          before they tap. */}
      <a
        href={LPTRP_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="underline"
      >
        LTFRB route plan for Tacloban City (PDF)
        <span className="sr-only">, opens in a new tab</span>
      </a>
    </p>
  );
}
