import Link from "next/link";

import { AdminShell } from "@/components/admin/AdminShell";
import { Banner, type BannerKind } from "@/components/admin/Banner";
import { ConfirmAction } from "@/components/admin/ConfirmAction";
import { StatusTag } from "@/components/admin/StatusTag";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { cx } from "@/components/cx";
import { IconSvg } from "@/components/Icon";
import { checkmark } from "@/components/icons.generated";
import { typedFromOwnMatrix } from "@/lib/admin/matrix-stops";
import {
  getLine,
  getStops,
  listGuides,
  listLog,
  routeNeeds,
} from "@/lib/admin/store";
import { formatDate, formatManilaTime, manilaDate } from "@/lib/dates";
import { routeTitle, vehicleText } from "@/lib/route-words";

import { publishRoute, unpublishRoute } from "../../actions";
import { db, requireAdmin } from "../../auth";
import { routeFor } from "./route-data";

// Reads the session cookie and the database on every request.
export const instant = false;

/** What the page says after an action sent the admin back here. */
const NOTICES: Record<
  string,
  { kind: BannerKind; title: string; detail?: string }
> = {
  updated: { kind: "done", title: "Route plan saved" },
  stops: {
    kind: "done",
    title: "Stops saved",
    detail: "Check the line again: it has to pass every stop.",
  },
  line: { kind: "done", title: "Line checked and saved" },
  published: {
    kind: "done",
    title: "Route published",
    detail: "Commuters get its trips and fares with the next app update.",
  },
  unpublished: {
    kind: "done",
    title: "Route unpublished",
    detail:
      "Its stops and line are kept. Its trips and fares leave the app with the next update.",
  },
  "cant-publish": {
    kind: "error",
    title: "Can’t publish yet",
    detail: "Finish the setup first.",
  },
};

/**
 * One route: its setup in one card, a row for each of the four things a
 * published route needs, in the order they're done, each with its link, and
 * Publish, or Unpublish, where the setup ends; then its recent changes. One
 * narrow column. LPTRP routes are never deleted: the LPTRP fixes the 20.
 */
export default async function AdminRoutePage({
  params,
  searchParams,
}: PageProps<"/admin/routes/[n]">) {
  const admin = await requireAdmin();
  const { route, status } = await routeFor((await params).n);
  const query = await searchParams;
  const notice = Object.keys(NOTICES).find((key) => query[key]);
  const n = route.lptrp_no;
  const [needs, stops, line, guides, changes] = await Promise.all([
    routeNeeds(db(), route),
    getStops(db(), n),
    getLine(db(), n),
    listGuides(db()),
    listLog(db(), { entity: "route", entityId: String(n) }),
  ]);
  const today = manilaDate(new Date());
  const guide = guides
    .filter(
      (each) =>
        each.vehicle_class === route.vehicle_class &&
        each.effective_from <= today,
    )
    .at(-1);
  const { title } = routeTitle(route.name);
  const hasStops = !needs.includes("matrix_stops");
  const ownMatrix = typedFromOwnMatrix(stops);

  const rows: SetupRow[] = [
    {
      label: "Route plan",
      done: true,
      detail: `${route.lptrp_mode}, ${route.authorized_units} units, ${route.official_length_km} km, ${route.street_sequence.length} streets`,
      action: { href: `/admin/routes/${n}/edit`, label: "Edit" },
    },
    {
      label: "Stops",
      done: hasStops,
      detail: hasStops
        ? `${stops.length} landmarks from the fare matrix, ${route.circuit_km} km around the loop`
        : "Not set yet. They come from the route’s fare matrix.",
      action: {
        href: `/admin/routes/${n}/stops`,
        label: !ownMatrix ? "View" : hasStops ? "Edit" : "Set stops",
      },
    },
    {
      label: "Line",
      done: !needs.includes("route_line"),
      detail: !needs.includes("route_line")
        ? "Checked against the route plan and the stops"
        : line
          ? "Traced, but it doesn’t pass its checks yet"
          : "Not traced yet",
      action: {
        href: `/admin/routes/${n}/line`,
        label: line ? "Recheck" : "Add line",
      },
    },
    {
      label: "Fare guide",
      done: !needs.includes("fare_period"),
      detail: guide
        ? `${vehicleText(route)}, in force since ${formatDate(guide.effective_from, { short: true })}`
        : route.vehicle_class
          ? `No ${vehicleText(route)} fare guide in force yet`
          : "Follows from the stops: the fare matrix names the vehicle type",
      action: guide
        ? { href: `/admin/fare-guides/${guide.id}`, label: "View" }
        : route.vehicle_class
          ? {
              href: `/admin/fare-guides/new?vehicle=${route.vehicle_class}`,
              label: "Add guide",
            }
          : undefined,
    },
  ];
  const done = rows.filter((row) => row.done).length;
  const left = rows.length - done;
  // Ids carry the route's number: Next keeps other routes' pages alive,
  // hidden, and a label must never point at one of those.
  const ids = {
    setup: `setup-${n}`,
    note: `publish-note-${n}`,
    changes: `recent-changes-${n}`,
  };

  return (
    <AdminShell
      email={admin.email}
      current="/admin/routes"
      parent={{ href: "/admin/routes", label: "Routes" }}
      title={title}
      badge={<StatusTag status={status} />}
      intro={`${route.name}, LPTRP route ${n}`}
      narrow
    >
      {notice && (
        <Banner kind={NOTICES[notice]!.kind} title={NOTICES[notice]!.title}>
          {NOTICES[notice]!.detail}
        </Banner>
      )}

      <section
        aria-labelledby={ids.setup}
        className="flex flex-col rounded-card border border-line-card bg-surface"
      >
        <div className="flex items-baseline justify-between gap-3 px-4 pt-3.5 pb-2.5">
          <h2 id={ids.setup} className="section-title">
            Setup
          </h2>
          <p className="small text-muted">
            {done} of {rows.length} done
          </p>
        </div>
        <ol aria-labelledby={ids.setup}>
          {rows.map((row) => (
            <SetupItem key={row.label} row={row} />
          ))}
        </ol>
        {/* Where the setup ends: what's left, and Publish, or Unpublish. */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-b-card border-t border-line-card bg-ground px-4 py-3.5">
          {status === "published" ? (
            <>
              <p id={ids.note} className="small text-muted">
                Published: its trips and fares go to the app with each update.
              </p>
              <div className="ml-auto">
                <ConfirmAction
                  label="Unpublish"
                  question={`Unpublish ${title}?`}
                  detail="Its trips and fares leave the app. It stays listed with its route plan, and its stops and line are kept."
                  confirmLabel="Unpublish"
                  action={unpublishRoute.bind(null, n)}
                />
              </div>
            </>
          ) : (
            <>
              <p id={ids.note} className="small text-muted">
                {left > 0
                  ? `Publish once the setup is done: ${left} ${left === 1 ? "step" : "steps"} left.`
                  : "Setup done: ready to publish."}
              </p>
              <form action={publishRoute.bind(null, n)}>
                <SubmitButton
                  label="Publish"
                  pendingLabel="Publishing…"
                  disabled={left > 0}
                  aria-describedby={ids.note}
                  className="disabled:cursor-not-allowed disabled:bg-divider disabled:text-muted"
                />
              </form>
            </>
          )}
        </div>
      </section>

      <section
        aria-labelledby={ids.changes}
        className="flex flex-col gap-2 pt-2"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={ids.changes} className="section-title">
            Recent changes
          </h2>
          {changes.length > 0 && (
            <Link
              href={`/admin/change-log?of=route:${n}`}
              // 44px to tap, the line it sits on unchanged.
              className="secondary -my-3 inline-block py-3 text-action underline underline-offset-[3px]"
            >
              See all
            </Link>
          )}
        </div>
        {changes.length === 0 ? (
          <p className="secondary text-muted">
            None since the routes were loaded.
          </p>
        ) : (
          <ul className="secondary overflow-hidden rounded-card border border-line-card bg-surface">
            {changes.slice(0, 5).map((change) => (
              <li
                key={change.id}
                className="flex flex-col gap-0.5 border-b border-divider px-4 py-2.5 last:border-0"
              >
                <span>{change.summary}</span>
                <span className="small text-muted">
                  {formatManilaTime(change.at)}, {change.admin_email}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}

type SetupRow = {
  label: string;
  done: boolean;
  detail: string;
  action?: { href: string; label: string };
};

/**
 * One part of the setup: a tick or an empty ring, what it is, and its link,
 * 44px to tap. A screen reader hears what the link is for: "Edit route
 * plan", "View stops", "Recheck line"; a label that already says it ("Set
 * stops", "Add line") is left as it is.
 */
function SetupItem({ row }: { row: SetupRow }) {
  return (
    <li className="flex items-center gap-3.5 border-t border-divider px-4 py-3">
      <span
        aria-hidden="true"
        className={cx(
          "flex size-6 shrink-0 items-center justify-center rounded-full",
          row.done ? "bg-field-tint" : "border-2 border-line",
        )}
      >
        {row.done && <IconSvg svg={checkmark} size={16} tone="field" />}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="secondary font-bold">
          {row.label}
          <span className="sr-only">{row.done ? ", done" : ", not done"}</span>
        </span>
        <span className="small text-muted">{row.detail}</span>
      </span>
      {row.action && (
        <Link
          href={row.action.href}
          className="secondary ml-auto inline-flex min-h-tap items-center whitespace-nowrap text-action underline underline-offset-[3px]"
        >
          {row.action.label}
          {!row.action.label
            .toLowerCase()
            .includes(row.label.toLowerCase().split(" ").at(-1)!) && (
            <span className="sr-only"> {row.label.toLowerCase()}</span>
          )}
        </Link>
      )}
    </li>
  );
}
