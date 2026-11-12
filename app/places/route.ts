// Every named place, for the search: fetched when the commuter starts typing,
// so the first load stays small (decision 0014). Rows, not objects, to keep it
// small. Picking one opens /trip/<id>/..., which works out its ride.
import { routeRepository } from "@/lib/data";
import { searchPlaceRows } from "@/lib/search";

// Local development and Vercel previews also show routes that aren't complete
// yet, so screens can be built before every part of a route is in.
const showIncomplete = process.env.NEXT_PUBLIC_SHOW_INCOMPLETE === "1";

export function GET() {
  const routes = routeRepository.listRoutes({
    includeIncomplete: showIncomplete,
  });
  return Response.json(searchPlaceRows(routeRepository, routes));
}
