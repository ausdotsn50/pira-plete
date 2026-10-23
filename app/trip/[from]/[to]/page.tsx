import { notFound } from "next/navigation";

import { ButtonLink } from "@/components/Button";
import { routeRepository } from "@/lib/data";
import { isTripServed, searchLandmarks } from "@/lib/search";

const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

/**
 * Every pair of landmarks on every route in data/, complete or not, so the
 * list is never empty (Cache Components needs at least one). Pairs no shown
 * route serves, the same place twice included, reach notFound() while
 * prerendering, so they're served as real 404s. An id that isn't a landmark
 * at all can't be listed here: it gets the not-found page with noindex, but
 * a 200 status, because the page has already started streaming.
 */
export function generateStaticParams() {
  const all = searchLandmarks(
    routeRepository,
    routeRepository.listRoutes({ includeIncomplete: true }),
  );
  return all.flatMap((from) => all.map((to) => ({ from: from.id, to: to.id })));
}

/** Trip options (UC02, H03). A placeholder until UC02 builds it. */
export default async function TripPage({
  params,
}: PageProps<"/trip/[from]/[to]">) {
  const { from, to } = await params;
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
  if (!isTripServed(routeRepository, routes, from, to)) notFound();

  const landmarks = searchLandmarks(routeRepository, routes);
  const nameOf = (id: string) =>
    landmarks.find((landmark) => landmark.id === id)?.name;

  return (
    <main className="mx-auto flex w-full max-w-screen flex-col items-start gap-6 p-6">
      <ButtonLink href="/" variant="text">
        New trip
      </ButtonLink>
      <h1 className="page-title">Trip options</h1>
      <dl className="flex flex-col gap-2">
        <div>
          <dt className="label text-kerb">From</dt>
          <dd className="body font-bold">{nameOf(from)}</dd>
        </div>
        <div>
          <dt className="label text-kerb">To</dt>
          <dd className="body font-bold">{nameOf(to)}</dd>
        </div>
      </dl>
      <p className="body text-kerb">Trip options are coming soon.</p>
    </main>
  );
}
