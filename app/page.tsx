import { routeRepository } from "@/lib/data";

// Local development and Vercel previews also list routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

// A placeholder until trip search (#8). Listing the routes also means every
// build reads and checks the data.
export default function Home() {
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });

  return (
    <main className="mx-auto w-full max-w-xl p-4">
      <h1 className="text-2xl font-semibold">Pira Plete</h1>
      {routes.length === 0 ? (
        <p className="mt-4">No routes yet.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {routes.map((route) => {
            const missing = routeRepository.missingParts(route);
            return (
              <li key={route.lptrp_no}>
                Route {route.lptrp_no}: {route.name}
                {missing.length > 0 && (
                  <span>
                    {" "}
                    (incomplete, missing{" "}
                    {missing.map((part) => part.replace("_", " ")).join(", ")})
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
