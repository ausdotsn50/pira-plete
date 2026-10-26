import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackButton } from "@/components/BackButton";
import { ButtonLink } from "@/components/Button";
import { MapSheet } from "@/components/MapSheet";
import { routeRepository } from "@/lib/data";
import { routeHref } from "@/lib/route-map";

// Local development and Vercel previews also show routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

const shownRoutes = () =>
  routeRepository.listRoutes({ includeIncomplete: showIncomplete });

/** /routes/7-marasbaras: the LPTRP number, then the route's slug. */
const slugOf = (route: { lptrp_no: number; slug: string }) =>
  routeHref(route).replace("/routes/", "");

export function generateStaticParams() {
  return shownRoutes().map((route) => ({ slug: slugOf(route) }));
}

export const metadata: Metadata = { title: "Route – Pira Plete" };

// Every shown route's page is prerendered from generateStaticParams. The
// page reads its address outside a Suspense boundary on purpose, so an
// unknown route still answers 404: there's nothing to show instantly anyway.
export const instant = false;

/**
 * A route's page. For now the map draws the route (the layout reads the
 * number from the address) and the sheet says the details are coming: the
 * photo, "Look for" and the stops follow (decision 0010).
 */
export default async function RoutePage({
  params,
}: PageProps<"/routes/[slug]">) {
  const { slug } = await params;
  const route = shownRoutes().find((r) => slugOf(r) === slug);
  if (!route) notFound();

  return (
    <>
      <BackButton href="/routes" label="Back to routes" />
      <MapSheet label={route.name}>
        <h1 className="sheet-title mt-5">{route.name}</h1>
        <p className="small mt-1 text-muted">LPTRP route {route.lptrp_no}</p>
        <p className="body mt-3 text-muted">
          A photo of this route’s jeepney and its stops are coming soon.
        </p>
        <ButtonLink
          href="/routes"
          variant="outline"
          className="mt-4 self-start"
        >
          Back to routes
        </ButtonLink>
      </MapSheet>
    </>
  );
}
