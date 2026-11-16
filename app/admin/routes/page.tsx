import Link from "next/link";

import { AdminShell } from "@/components/admin/AdminShell";
import { StatusTag } from "@/components/admin/StatusTag";
import { cx } from "@/components/cx";
import { Icon } from "@/components/Icon";
import {
  listRoutes,
  loadDataset,
  needsText,
  type RouteStatus,
} from "@/lib/admin/store";
import { missingParts } from "@/lib/completeness";
import { routeTitle, vehicleText } from "@/lib/route-words";
import { foldForSearch } from "@/lib/search";

import { db, requireAdmin } from "../auth";

// Reads the session cookie and the database on every request.
export const instant = false;

const FILTERS = [
  { status: undefined, label: "All" },
  { status: "published", label: "Published" },
  { status: "draft", label: "Drafts" },
] as const satisfies readonly { status?: RouteStatus; label: string }[];

/** The list's address with a search and a status filter, either one optional. */
const listHref = (query: string, status?: RouteStatus) => {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  const search = params.toString();
  return `/admin/routes${search ? `?${search}` : ""}`;
};

/**
 * The route list (UC15, board 9A): every route with its status and what it
 * still needs, searchable by name or number and filtered by status. Every
 * LPTRP route is here (decision 0015): published routes give commuters trips
 * and fares, drafts only their route plan facts. The short name leads, as
 * all 20 full names start "Tacloban City –".
 */
export default async function RoutesPage({
  searchParams,
}: PageProps<"/admin/routes">) {
  const admin = await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const status = FILTERS.find(
    (filter) => filter.status && filter.status === params.status,
  )?.status;
  const [routes, dataset] = await Promise.all([
    listRoutes(db()),
    loadDataset(db()),
  ]);
  const count = (wanted?: RouteStatus) =>
    routes.filter((stored) => !wanted || stored.status === wanted).length;
  const wanted = foldForSearch(query);
  const shown = routes.filter(
    (stored) =>
      (!status || stored.status === status) &&
      (!wanted ||
        foldForSearch(stored.route.name).includes(wanted) ||
        String(stored.route.lptrp_no) === wanted),
  );

  return (
    <AdminShell
      email={admin.email}
      current="/admin/routes"
      title="Routes"
      intro={`${routes.length} LPTRP routes: ${count("published")} published, ${count("draft")} drafts. A draft shows commuters its route plan only, no fares.`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <form role="search" className="flex items-center gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <label className="flex min-h-control w-[340px] items-center gap-2 rounded-control border-(length:--border-mid) border-line bg-surface px-3.5 has-[:focus-visible]:shadow-focus">
            <Icon name="search-outline" size={18} tone="muted" />
            <span className="sr-only">Search routes</span>
            <input
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Search by name or LPTRP number"
              className="body min-w-0 flex-1 bg-transparent outline-none focus-visible:shadow-none"
            />
          </label>
        </form>
        <nav aria-label="Show" className="ml-auto flex gap-2">
          {FILTERS.map((filter) => {
            const on = filter.status === status;
            return (
              <Link
                key={filter.label}
                href={listHref(query, filter.status)}
                aria-current={on ? "page" : undefined}
                className={cx(
                  "secondary flex min-h-control items-center gap-1.5 rounded-pill border px-4",
                  on
                    ? "border-action-tint bg-action-tint font-bold text-action-dark"
                    : "border-line bg-surface text-ink",
                )}
              >
                {filter.label}
                <span className="font-normal text-muted">
                  {count(filter.status)}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
      {shown.length === 0 ? (
        <p className="body text-muted">No routes match</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line-card bg-surface">
          <table className="secondary w-full text-left">
            <thead className="small border-b border-line font-semibold text-muted">
              <tr>
                <th className="w-16 px-4 py-3">No.</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Still needs</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ route, status }) => {
                const { title, detail } = routeTitle(route.name);
                return (
                  <tr
                    key={route.lptrp_no}
                    className="border-b border-divider last:border-0"
                  >
                    <td className="px-4 py-2.5 tabular-nums">
                      {route.lptrp_no}
                    </td>
                    <td className="px-4 py-2.5">
                      <Link
                        href={`/admin/routes/${route.lptrp_no}`}
                        // 44px to tap, the row's height unchanged.
                        className="-my-3 block py-3 font-bold text-action underline underline-offset-[3px]"
                      >
                        {detail ? `${title} ${detail}` : title}
                      </Link>
                      <span className="caption block text-muted">
                        {route.name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {vehicleText(route)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusTag status={status} />
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-muted">
                      {needsText(missingParts(route, dataset))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
