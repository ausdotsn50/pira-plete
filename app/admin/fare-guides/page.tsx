import Link from "next/link";

import { AdminShell } from "@/components/admin/AdminShell";
import { VEHICLE_OPTIONS } from "@/components/admin/fields";
import { GuideStatusTag } from "@/components/admin/StatusTag";
import { ButtonLink } from "@/components/Button";
import { guideStatus } from "@/lib/admin/fare-guide-form";
import { listGuides } from "@/lib/admin/store";
import { formatDate, manilaDate } from "@/lib/dates";

import { db, requireAdmin } from "../auth";

// Reads the session cookie and the database on every request.
export const instant = false;

/**
 * The fare guides by vehicle type (UC22): newest first, each with its date,
 * status and source, a card per vehicle type. One Add fare guide at the top
 * right: the form asks for the vehicle type.
 */
export default async function FareGuidesPage() {
  const admin = await requireAdmin();
  const guides = await listGuides(db());
  const today = manilaDate(new Date());
  return (
    <AdminShell
      email={admin.email}
      current="/admin/fare-guides"
      narrow
      title="Fare guides"
      intro="LTFRB fare tables by vehicle type. Trips use the one in force on their date."
      actions={
        <ButtonLink
          href="/admin/fare-guides/new"
          size="compact"
          shape="control"
        >
          Add fare guide
        </ButtonLink>
      }
    >
      {VEHICLE_OPTIONS.map(({ value, label }) => {
        const mine = guides
          .filter((guide) => guide.vehicle_class === value)
          .reverse();
        const id = `guides-${value}`;
        return (
          <section
            key={value}
            aria-labelledby={id}
            className="flex flex-col rounded-card border border-line-card bg-surface px-6 pt-4 pb-2"
          >
            <h2 id={id} className="section-title pb-2">
              {label}
            </h2>
            {mine.length === 0 ? (
              <p className="secondary border-t border-divider py-3 text-muted">
                No fare guide yet, so no {label} route can be published.
              </p>
            ) : (
              <ul>
                {mine.map((guide) => (
                  <li
                    key={guide.id}
                    className="flex items-center gap-4 border-t border-divider py-3"
                  >
                    <span className="flex min-w-0 flex-col">
                      <Link
                        href={`/admin/fare-guides/${guide.id}`}
                        className="secondary font-bold text-action underline underline-offset-[3px]"
                      >
                        From {formatDate(guide.effective_from, { short: true })}
                      </Link>
                      <span className="small truncate text-muted">
                        {guide.source}
                      </span>
                    </span>
                    <span className="ml-auto">
                      <GuideStatusTag
                        status={guideStatus(guide, guides, today)}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </AdminShell>
  );
}
