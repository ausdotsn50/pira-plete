import { AdminShell } from "@/components/admin/AdminShell";
import { LineForm } from "@/components/admin/LineForm";
import { fingerprint } from "@/lib/admin/fingerprint";
import { getLine } from "@/lib/admin/store";
import { LENGTH_TOLERANCE, STOP_TOLERANCE_KM } from "@/lib/route-line";
import { routeTitle } from "@/lib/route-words";

import { checkRouteLine } from "../../../actions";
import { db, requireAdmin } from "../../../auth";
import { routeFor } from "../route-data";

// Reads the session cookie and the database on every request.
export const instant = false;

/** Check a route's traced line (UC19). */
export default async function LinePage({
  params,
}: PageProps<"/admin/routes/[n]/line">) {
  const admin = await requireAdmin();
  const { route, status } = await routeFor((await params).n);
  const n = route.lptrp_no;
  const stored = await getLine(db(), n);
  const now = stored
    ? stored.checkedAt
      ? "Checked against the route plan and the stops."
      : "Traced, but it doesn’t pass its checks yet."
    : "Not traced yet.";
  return (
    <AdminShell
      email={admin.email}
      current="/admin/routes"
      narrow
      parent={{
        href: `/admin/routes/${n}`,
        label: routeTitle(route.name).title,
      }}
      title="Line"
      intro={now}
    >
      {/* Keyed on the stored line: a new line, or a check, gives a fresh
          form (Next keeps this page alive after leaving it). */}
      <LineForm
        key={fingerprint([stored?.line, stored?.checkedAt])}
        action={checkRouteLine.bind(null, n)}
        initial={stored ? JSON.stringify(stored.line) : ""}
        published={status === "published"}
        cancelHref={`/admin/routes/${n}`}
        guide={
          <div className="grid gap-5 sm:grid-cols-2">
            <section
              aria-labelledby={`how-${n}`}
              className="flex flex-col gap-1.5"
            >
              <h2 id={`how-${n}`} className="small font-semibold">
                How to make it
              </h2>
              <ol className="small flex list-decimal flex-col gap-1 pl-5 text-muted">
                <li>
                  Run{" "}
                  <code className="font-mono text-[13px] text-ink">
                    pnpm data:trace {n}
                  </code>
                </li>
                <li>Look it over in geojson.io</li>
                <li>Open the file here and check it</li>
              </ol>
            </section>
            <section
              aria-labelledby={`passes-${n}`}
              className="flex flex-col gap-1.5"
            >
              <h2 id={`passes-${n}`} className="small font-semibold">
                It passes when it
              </h2>
              <ul className="small flex list-disc flex-col gap-1 pl-5 text-muted">
                <li>follows the route plan’s streets in order</li>
                <li>runs the downtown loop once, one way</li>
                <li>
                  is within {LENGTH_TOLERANCE * 100}% of{" "}
                  {route.official_length_km} km
                </li>
                <li>passes within {STOP_TOLERANCE_KM} km of every stop</li>
              </ul>
            </section>
          </div>
        }
      />
    </AdminShell>
  );
}
