import { AdminShell } from "@/components/admin/AdminShell";
import { RouteForm } from "@/components/admin/RouteForm";
import { routeFields } from "@/lib/admin/route-form";
import { routeTitle } from "@/lib/route-words";

import { editRoute } from "../../../actions";
import { requireAdmin } from "../../../auth";
import { routeFor } from "../route-data";

// Reads the session cookie and the database on every request.
export const instant = false;

/** Edit a route's plan: its LPTRP details (UC16). */
export default async function EditRoutePage({
  params,
}: PageProps<"/admin/routes/[n]/edit">) {
  const admin = await requireAdmin();
  const { route, status, version } = await routeFor((await params).n);
  const n = route.lptrp_no;
  return (
    <AdminShell
      email={admin.email}
      current="/admin/routes"
      narrow
      parent={{
        href: `/admin/routes/${n}`,
        label: routeTitle(route.name).title,
      }}
      title="Route plan"
      intro="As the LTFRB route plan (LPTRP) lists it."
    >
      {/* Keyed on the version it was opened with: Next keeps this page alive
          after leaving it, so without the key a save would come back to the
          first visit's values. A draft survives until the route changes. */}
      <RouteForm
        key={version}
        action={editRoute.bind(null, n, version)}
        initial={routeFields(route)}
        published={status === "published"}
        cancelHref={`/admin/routes/${n}`}
      />
    </AdminShell>
  );
}
