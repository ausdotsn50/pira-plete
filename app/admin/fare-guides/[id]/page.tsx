import { AdminShell } from "@/components/admin/AdminShell";
import { Banner } from "@/components/admin/Banner";
import { VEHICLE_OPTIONS } from "@/components/admin/fields";
import { FormFooter } from "@/components/admin/FormFooter";
import { GuideStatusTag } from "@/components/admin/StatusTag";
import { ButtonLink } from "@/components/Button";
import { cx } from "@/components/cx";
import { guideStatus } from "@/lib/admin/fare-guide-form";
import { listGuides } from "@/lib/admin/store";
import { formatDate, manilaDate } from "@/lib/dates";
import { formatPeso } from "@/lib/money";

import { db, requireAdmin } from "../../auth";
import { guideFor } from "../guide-data";

// Reads the session cookie and the database on every request.
export const instant = false;

/**
 * One fare guide (UC22): its rates and its table, as printed or worked out
 * from the rates. One that hasn't taken effect yet can be corrected (UC23);
 * one in force is locked, and a new guide replaces it from its own date.
 */
export default async function FareGuidePage({
  params,
  searchParams,
}: PageProps<"/admin/fare-guides/[id]">) {
  const admin = await requireAdmin();
  const guide = await guideFor((await params).id);
  const { saved } = await searchParams;
  const status = guideStatus(
    guide,
    await listGuides(db()),
    manilaDate(new Date()),
  );
  const vehicle =
    VEHICLE_OPTIONS.find((option) => option.value === guide.vehicle_class)
      ?.label ?? guide.vehicle_class;
  const columns = "grid grid-cols-[3.5rem_1fr_1fr] items-center gap-3";

  return (
    <AdminShell
      email={admin.email}
      current="/admin/fare-guides"
      narrow
      parent={{ href: "/admin/fare-guides", label: "Fare guides" }}
      title={`${vehicle}, from ${formatDate(guide.effective_from, { short: true })}`}
      badge={<GuideStatusTag status={status} />}
      intro={guide.source}
    >
      {saved && <Banner kind="done" title="Fare guide saved" />}

      <section
        aria-labelledby={`rates-${guide.id}`}
        className="flex flex-col gap-5 rounded-card border border-line-card bg-surface p-6"
      >
        <div className="flex flex-col gap-2">
          <h2 id={`rates-${guide.id}`} className="secondary font-bold">
            Rates
          </h2>
          <dl className="secondary">
            {[
              ["Base fare covers", `${guide.base_km} km`],
              [
                "Regular",
                `${formatPeso(guide.regular.base)}, then ${formatPeso(guide.regular.per_km)} a km`,
              ],
              [
                "Discounted, 20% less",
                `${formatPeso(guide.discounted.base)}, then ${formatPeso(guide.discounted.per_km)} a km`,
              ],
            ].map(([term, value]) => (
              <div
                key={term}
                className="flex justify-between gap-3 border-b border-divider py-2 last:border-0"
              >
                <dt className="text-muted">{term}</dt>
                <dd className="font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-0.5">
            <h2 className="secondary font-bold">Fare table</h2>
            <p className="caption text-muted">
              {guide.table_origin === "computed"
                ? "Worked out from the rates, to the nearest ₱0.25."
                : "As printed in the LTFRB guide."}
            </p>
          </div>
          <div className="overflow-hidden rounded-control border border-line">
            <div
              aria-hidden="true"
              className={cx(
                columns,
                "caption border-b border-line bg-ground px-3 py-1.5 font-semibold text-muted",
              )}
            >
              <span>km</span>
              <span>Regular</span>
              <span>Discounted</span>
            </div>
            <table className="block max-h-96 overflow-y-auto bg-surface">
              <caption className="sr-only">
                The fare at each km, regular and discounted
              </caption>
              <tbody className="block">
                {guide.table.map((row) => (
                  <tr
                    key={row.km}
                    className={cx(
                      columns,
                      "secondary border-b border-divider px-3 py-2 tabular-nums last:border-0",
                    )}
                  >
                    <th
                      scope="row"
                      className="text-left font-normal text-muted"
                    >
                      {row.km}
                    </th>
                    <td>{formatPeso(row.regular)}</td>
                    <td>{formatPeso(row.discounted)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <FormFooter>
          {status === "scheduled" ? (
            <>
              <p className="small mr-auto text-muted">
                Not in force yet, so it can still be corrected.
              </p>
              <ButtonLink
                href={`/admin/fare-guides/${guide.id}/edit`}
                size="compact"
                shape="control"
              >
                Correct
              </ButtonLink>
            </>
          ) : (
            <>
              <p className="small mr-auto text-muted">
                {status === "current" ? "In force" : "Replaced"}, so it can’t
                change. A new guide takes over from its own date.
              </p>
              <ButtonLink
                href={`/admin/fare-guides/new?vehicle=${guide.vehicle_class}`}
                variant="outline"
                size="compact"
                shape="control"
              >
                Add guide
              </ButtonLink>
            </>
          )}
        </FormFooter>
      </section>
    </AdminShell>
  );
}
