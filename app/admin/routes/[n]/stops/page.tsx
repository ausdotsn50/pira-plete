import { AdminShell } from "@/components/admin/AdminShell";
import { StopsForm } from "@/components/admin/StopsForm";
import { matrixText, typedFromOwnMatrix } from "@/lib/admin/matrix-stops";
import { getStops, listPlaces, listRoutes } from "@/lib/admin/store";
import { routeTitle } from "@/lib/route-words";

import { addPlace, saveRouteStops } from "../../../actions";
import { db, requireAdmin } from "../../../auth";
import { routeFor } from "../route-data";

// Reads the session cookie and the database on every request.
export const instant = false;

/**
 * A route's stops from its LTFRB fare-landmark matrix (UC18): typed as the
 * matrix prints them, with the vehicle type it names. Route 9's come from
 * route 7's matrix (decision 0016), so they're shown, not typed.
 */
export default async function StopsPage({
  params,
}: PageProps<"/admin/routes/[n]/stops">) {
  const admin = await requireAdmin();
  const { route, status, version } = await routeFor((await params).n);
  const n = route.lptrp_no;
  const [stops, places] = await Promise.all([
    getStops(db(), n),
    listPlaces(db()),
  ]);
  const parent = {
    href: `/admin/routes/${n}`,
    label: routeTitle(route.name).title,
  };
  const name = (id: string) =>
    places.find((place) => place.id === id)?.name ?? id;

  if (!typedFromOwnMatrix(stops)) {
    // The route whose matrix these stops were typed from: route 9's are
    // route 7's (decision 0016).
    const plate = stops[0]?.matrix_plate;
    const others = (await listRoutes(db())).filter(
      (other) => other.route.lptrp_no !== n,
    );
    let source: number | undefined;
    for (const other of others) {
      const theirs = await getStops(db(), other.route.lptrp_no);
      if (
        theirs.some((stop) => stop.matrix_plate === plate) &&
        typedFromOwnMatrix(theirs)
      ) {
        source = other.route.lptrp_no;
        break;
      }
    }
    const from = source
      ? `route ${source}’s fare matrix`
      : "another route’s fare matrix";
    return (
      <AdminShell
        email={admin.email}
        current="/admin/routes"
        narrow
        parent={parent}
        title="Stops"
        intro={`From ${from}, set by the data scripts, so they can’t be typed here.`}
      >
        <ol className="secondary max-w-xl overflow-hidden rounded-card border border-line-card bg-surface">
          {stops.map((stop) => (
            <li
              key={`${stop.place_id}-${stop.chainage_km}`}
              className="flex justify-between gap-3 border-b border-divider px-4 py-2.5 last:border-0"
            >
              <span>{name(stop.place_id)}</span>
              <span className="text-muted tabular-nums">
                km {stop.chainage_km}
              </span>
            </li>
          ))}
        </ol>
      </AdminShell>
    );
  }

  const text = matrixText(stops, places, route.circuit_km);
  return (
    <AdminShell
      email={admin.email}
      current="/admin/routes"
      narrow
      parent={parent}
      title="Stops"
      intro="Copy the route’s fare matrix: the landmark at each km of both lists."
    >
      {/* Keyed on the route's version, as the route plan form is: a save
          gives a fresh form; an unsaved draft survives until the route
          changes. */}
      <StopsForm
        key={version}
        action={saveRouteStops.bind(null, n, version)}
        addPlace={addPlace}
        initial={{ ...text, vehicle_class: route.vehicle_class ?? "" }}
        title={routeTitle(route.name).title}
        placeNames={places.map((place) => place.name).sort()}
        published={status === "published"}
        cancelHref={`/admin/routes/${n}`}
      />
    </AdminShell>
  );
}
