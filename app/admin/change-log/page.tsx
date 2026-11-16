import Link from "next/link";

import { AdminShell } from "@/components/admin/AdminShell";
import { VEHICLE_OPTIONS } from "@/components/admin/fields";
import { Button } from "@/components/Button";
import { listGuides, listLog, listPlaces, listRoutes } from "@/lib/admin/store";
import { formatDate, formatManilaTime } from "@/lib/dates";
import { routeTitle } from "@/lib/route-words";

import { db, requireAdmin } from "../auth";

// Reads the session cookie and the database on every request.
export const instant = false;

/**
 * Who changed route and fare data, and when (UC24): newest first, for
 * everything or for one route or fare guide. Entries can't be edited or
 * deleted: the database refuses it, and this page offers neither.
 */
export default async function ChangeLogPage({
  searchParams,
}: PageProps<"/admin/change-log">) {
  const admin = await requireAdmin();
  const { of } = await searchParams;
  // "route:7" or "fare_guide:trad-2026-09-28"; anything else shows everything.
  const match =
    typeof of === "string" ? /^(route|fare_guide):(.+)$/.exec(of) : null;
  const filter = match
    ? {
        entity: match[1] as "route" | "fare_guide",
        entityId: match[2]!,
      }
    : undefined;
  const selected = filter ? `${filter.entity}:${filter.entityId}` : "";
  const [entries, routes, guides, places] = await Promise.all([
    listLog(db(), filter),
    listRoutes(db()),
    listGuides(db()),
    listPlaces(db()),
  ]);
  const vehicle = (value: string) =>
    VEHICLE_OPTIONS.find((option) => option.value === value)?.label ?? value;
  const guideName = (id: string) => {
    const guide = guides.find((each) => each.id === id);
    return guide
      ? `${vehicle(guide.vehicle_class)}, from ${formatDate(guide.effective_from, { short: true })}`
      : id;
  };
  const routeName = (n: string) => {
    const stored = routes.find((each) => String(each.route.lptrp_no) === n);
    return stored ? routeTitle(stored.route.name).title : `Route ${n}`;
  };

  return (
    <AdminShell
      email={admin.email}
      current="/admin/change-log"
      title="Change log"
      intro="Every change to route and fare data: who made it, and when. Entries can’t be edited or deleted."
    >
      <div className="overflow-hidden rounded-card border border-line-card bg-surface">
        <form className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <label htmlFor="of" className="secondary font-semibold">
            Show changes to
          </label>
          <select
            id="of"
            name="of"
            defaultValue={selected}
            className="secondary min-h-tap w-[320px] max-w-full rounded-control border-(length:--border-mid) border-line bg-surface px-3"
          >
            <option value="">Everything</option>
            <optgroup label="Routes">
              {routes.map(({ route }) => (
                <option key={route.lptrp_no} value={`route:${route.lptrp_no}`}>
                  {route.lptrp_no}. {routeTitle(route.name).title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Fare guides">
              {guides.map((guide) => (
                <option key={guide.id} value={`fare_guide:${guide.id}`}>
                  {guideName(guide.id)}
                </option>
              ))}
            </optgroup>
          </select>
          <Button
            type="submit"
            variant="outline"
            size="compact"
            shape="control"
          >
            Show
          </Button>
        </form>

        {entries.length === 0 ? (
          <p className="secondary px-4 py-6 text-muted">
            {filter
              ? `No changes to this ${filter.entity === "route" ? "route" : "fare guide"} yet.`
              : "No changes yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="secondary w-full text-left">
              <thead className="small border-b border-line bg-ground font-semibold text-muted">
                <tr>
                  <th className="px-4 py-2.5 whitespace-nowrap">When</th>
                  <th className="px-4 py-2.5">What changed</th>
                  <th className="px-4 py-2.5">On</th>
                  <th className="px-4 py-2.5">By</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b border-divider align-top last:border-0"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-muted tabular-nums">
                      {formatManilaTime(entry.at)}
                    </td>
                    <td className="px-4 py-3">{entry.summary}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {entry.entity === "place" ? (
                        // A place has no page of its own: its name only.
                        <span className="font-bold">
                          {places.find((place) => place.id === entry.entity_id)
                            ?.name ?? entry.entity_id}
                        </span>
                      ) : (
                        <Link
                          href={
                            entry.entity === "route"
                              ? `/admin/routes/${entry.entity_id}`
                              : `/admin/fare-guides/${entry.entity_id}`
                          }
                          // 44px to tap, the row's height unchanged.
                          className="-my-3 inline-block py-3 font-bold text-action underline underline-offset-[3px]"
                        >
                          {entry.entity === "route"
                            ? routeName(entry.entity_id)
                            : guideName(entry.entity_id)}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {entry.admin_email}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
