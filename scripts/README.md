# Data scripts

The scripts here write everything in `data/`. Never edit those files by hand. Each script's header comment gives its arguments and what it reads. This page gives the commands for a route and the pitfalls.

The source files are local only. Most scripts take their folder as an argument, usually `exclude/docs/data-sources` for sources and `exclude/drafts` for working files.

## The commands for a route

`docs/route-data-sop.md` has the steps for a route: their order, who does each one, the limits and the checklist. This section has only the commands.

- `pnpm data:draft-pins <n> <sources> <drafts>` drafts a pin for each fare-guide landmark that has no pin yet (ADR 0018). The route must be in the script's `ROUTE_GUIDES` table. If `<drafts>/route-<n>-lptrp.geojson` exists, the pins go on that line. If it does not exist, the script makes its own road, which can be wrong. Open the link in `<drafts>/route-<n>-review-url.txt` to see the drafts.
- Accepted pins go in `<sources>/route-<n>-pins.geojson`. Keep the `id` of each pin. An accepted pin always wins over a draft.
- `pnpm data:routes <sources>` builds `routes.json`, `places.json` and `route-stops.json`. The route must be in its `GUIDE_ROUTES` table. Run it again after the pins change.
- `pnpm data:trace <n> <traces> --refresh` traces the final line through the pins into `data/lines/<n>.geojson`. The route needs its street names in the script's `STREETS` table. After a person checks the line by eye, trace again with `--checked-by-eye`.
- `pnpm data:places <sources>` updates which routes pass near each place on the map. Run it after the line changes.
- `pnpm data:status` lists what each route still needs. When a route's status changes, update its row in `lib/route-status.test.ts`.

A route needs five parts to show in production:

- stops with km
- a line that passes the checks T8 to T11
- a line checked by eye
- a fare class with a fare period
- no draft pins

## Pitfalls

- The route plan does not say if a length is the whole loop or one way. `pnpm data:status` warns when it is too short for the loop. Take ride km from the fare guide, never from this length.
- The public OSRM server times out over IPv6. The `data:trace` and `data:draft-pins` commands already pass `--dns-result-order=ipv4first` to Node.
- Overpass, the public OpenStreetMap query service, is often down on every mirror. Street names come from the map tiles in `public/map/tacloban.pmtiles` instead. Only `data:areas` uses Overpass, and its saved file keeps later runs repeatable.
- The scripts run in Node directly. A script that imports `lib/` registers `scripts/lib-imports.mts` first and runs with `--experimental-transform-types`, as `data-status.mts` does. Scripts import each other's `.mts` files with the extension, as `./guide-places.mts`.
- Place IDs for guide and matrix landmarks come from `guide-places.mts`, so the route builder and the pin drafts always agree. Add a new spelling of a known place there.
