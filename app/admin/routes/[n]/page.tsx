import Link from "next/link";
import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin/AdminShell";
import { Banner, type BannerKind } from "@/components/admin/Banner";
import { ConfirmAction } from "@/components/admin/ConfirmAction";
import { StatusTag } from "@/components/admin/StatusTag";
import { Button } from "@/components/Button";
import { cx } from "@/components/cx";
import { IconSvg } from "@/components/Icon";
import { checkmark } from "@/components/icons.generated";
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
  updated: { kind: "done", title: "Route updated" },
  published: {
    kind: "done",
    title: "Route published",
    detail:
      "Commuters get its trips and fares with the next update of the app.",
  },
  unpublished: {
    kind: "done",
    title: "Route unpublished",
    detail:
      "Its stops and line are kept. Commuters stop seeing its trips and fares with the next update of the app.",
  },
  "cant-publish": {
    kind: "error",
    title: "Can’t publish yet",
    detail: "Finish the steps in To publish first.",
  },
};

/**
 * One route (board 9B, 9C): what publishing it still needs, in the order an
 * admin works through it, beside its route plan; then its recent changes.
 * Publish is on the title's right once all four steps are done; a published
 * route offers Unpublish there instead. LPTRP routes are never deleted
 * (decision 0015).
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
  const left = needs.length;
  const { title } = routeTitle(route.name);

  const steps: Step[] = [
    {
      label: "Route plan",
      done: true,
      detail: `From the LPTRP: ${route.street_sequence.length} streets, ${route.official_length_km} km`,
      action: { href: `/admin/routes/${n}/edit`, label: "Edit" },
    },
    {
      label: "Stops from the fare matrix",
      done: !needs.includes("matrix_stops"),
      detail: needs.includes("matrix_stops")
        ? "Each landmark matched to a place, with its printed km"
        : `${stops.length} stops, ${route.circuit_km} km around the loop`,
    },
    {
      label: "Line",
      done: !needs.includes("route_line"),
      detail: !needs.includes("route_line")
        ? "Checked: street order, one-way loop, length, stops"
        : line
          ? "Traced, but not checked yet"
          : "Traced along the LPTRP streets, then checked",
    },
    {
      label: "Fare guide",
      done: !needs.includes("fare_period"),
      detail: guide
        ? `${vehicleText(route)}, effective ${formatDate(guide.effective_from, { short: true })}`
        : route.vehicle_class
          ? `No ${vehicleText(route)} fare guide in force yet`
          : "Comes with the stops: the matrix names the vehicle type",
    },
  ];

  return (
    <AdminShell
      email={admin.email}
      current="/admin/routes"
      parent={{ href: "/admin/routes", label: "Routes" }}
      title={title}
      badge={<StatusTag status={status} />}
      intro={`LPTRP route ${n}, ${route.name}`}
      actions={
        <div className="flex flex-col items-end gap-1.5">
          {status === "published" ? (
            <ConfirmAction
              label="Unpublish"
              note="Commuters get its trips and fares."
              question={`Take ${title} off the app?`}
              detail="Its trips and fares stop showing to commuters. Its route plan stays listed, and its stops and line are kept."
              confirmLabel="Unpublish"
              action={unpublishRoute.bind(null, n)}
            />
          ) : (
            <>
              <form action={publishRoute.bind(null, n)}>
                <Button
                  type="submit"
                  disabled={left > 0}
                  aria-describedby="publish-note"
                  className="disabled:cursor-not-allowed disabled:bg-divider disabled:text-muted"
                >
                  Publish
                </Button>
              </form>
              <p id="publish-note" className="caption text-muted">
                {left > 0
                  ? `Can’t publish yet: ${left} ${left === 1 ? "step" : "steps"} left`
                  : "All 4 steps done"}
              </p>
            </>
          )}
        </div>
      }
    >
      {notice && (
        <Banner kind={NOTICES[notice]!.kind} title={NOTICES[notice]!.title}>
          {NOTICES[notice]!.detail}
        </Banner>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card title="To publish" titleId="to-publish">
          <ol aria-labelledby="to-publish">
            {steps.map((step, i) => (
              <StepRow key={step.label} number={i + 1} step={step} />
            ))}
          </ol>
        </Card>

        <Card
          title="Route plan"
          titleId="route-plan"
          action={
            <Link
              href={`/admin/routes/${n}/edit`}
              className="secondary text-action underline underline-offset-[3px]"
            >
              Edit
            </Link>
          }
        >
          <dl className="secondary px-4 pb-2">
            {[
              ["LPTRP class", route.lptrp_mode],
              ["Units allowed", String(route.authorized_units)],
              ["Length in the route plan", `${route.official_length_km} km`],
              [
                "Streets",
                `${route.street_sequence.length}, terminal to terminal`,
              ],
            ].map(([term, value]) => (
              <div
                key={term}
                className="flex justify-between gap-3 border-b border-divider py-2.5 last:border-0"
              >
                <dt className="text-muted">{term}</dt>
                <dd className="text-right font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          {route.flags.length > 0 && (
            <div className="border-t border-divider px-4 py-3">
              <p className="small font-semibold">Notes on the data</p>
              <ul className="small mt-1 flex list-disc flex-col gap-1 pl-5 text-muted">
                {route.flags.map((flag) => (
                  <li key={flag}>{flag}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <section aria-labelledby="recent-changes" className="flex flex-col gap-2">
        <h2 id="recent-changes" className="section-title">
          Recent changes
        </h2>
        {changes.length === 0 ? (
          <p className="secondary text-muted">
            No changes since the routes were loaded.
          </p>
        ) : (
          <ul className="secondary overflow-hidden rounded-card border border-line-card bg-surface">
            {changes.slice(0, 5).map((change) => (
              <li
                key={change.id}
                className="flex flex-wrap gap-x-4 gap-y-0.5 border-b border-divider px-4 py-2.5 last:border-0"
              >
                <span className="w-44 shrink-0 text-muted tabular-nums">
                  {formatManilaTime(change.at)}
                </span>
                <span className="flex-1">{change.summary}</span>
                <span className="text-muted">{change.admin_email}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminShell>
  );
}

type Step = {
  label: string;
  done: boolean;
  detail: string;
  action?: { href: string; label: string };
};

/** One step of To publish: a tick or an empty ring, the step, and its link. */
function StepRow({ number, step }: { number: number; step: Step }) {
  return (
    <li className="flex items-center gap-3.5 border-b border-divider px-4 py-3 last:border-0">
      <span
        aria-hidden="true"
        className={cx(
          "flex size-6 shrink-0 items-center justify-center rounded-full",
          step.done ? "bg-field-tint" : "border-2 border-line",
        )}
      >
        {step.done && <IconSvg svg={checkmark} size={16} tone="field" />}
      </span>
      <span className="flex flex-col">
        <span className="secondary font-bold">
          {number}. {step.label}
          <span className="sr-only">{step.done ? ", done" : ", not done"}</span>
        </span>
        <span className="small text-muted">{step.detail}</span>
      </span>
      {step.action && (
        <Link
          href={step.action.href}
          className="secondary ml-auto whitespace-nowrap text-action underline underline-offset-[3px]"
        >
          {step.action.label}
        </Link>
      )}
    </li>
  );
}

/** A white card with its title, and maybe a link, in a row at the top. */
function Card({
  title,
  titleId,
  action,
  children,
}: {
  title: string;
  titleId: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col rounded-card border border-line-card bg-surface"
    >
      <div className="flex items-baseline justify-between gap-3 px-4 pt-3.5 pb-1.5">
        <h2 id={titleId} className="section-title">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
