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
      parent={{
        href: `/admin/routes/${n}`,
        label: routeTitle(route.name).title,
      }}
      title="Edit route plan"
      intro={`LPTRP route ${n}. Its number, its address on the app and its vehicle type stay as they are.`}
    >
      <RouteForm
        action={editRoute.bind(null, n, version)}
        initial={routeFields(route)}
        published={status === "published"}
        cancelHref={`/admin/routes/${n}`}
      />
    </AdminShell>
  );
}
