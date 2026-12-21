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
- `pnpm data:fares-check <sources>` checks every fare of each route in `data/route-stops.json`. See "The fare check" below. A new route needs its five trips in `scripts/five-trips.mts` first.

A route needs six parts to show in production:

- stops with km
- a fare guide total within 2 km of the length in the route plan
- a line that passes the checks T8 to T11
- a line checked by eye
- a fare class with a fare period
- no draft pins

The limits that `pnpm data:status` checks (ADR 0021 and ADR 0022):

| Check  | What it compares                                                                | Limit             |
| ------ | ------------------------------------------------------------------------------- | ----------------- |
| Length | The fare guide total (`circuit_km`) and the length in the route plan            | 2 km              |
| T8     | The streets of the line and the streets of the route plan, in order             | 0.15 km elsewhere |
| T9     | The downtown loop of the line and of the route plan                             | Once, and one way |
| T10    | The length of the line, and the fare guide total or the plan length, the closer | 0.5 km            |
| T11    | Each stretch from one pinned landmark to the next, on the line and in the guide | 0.2 km            |

- If the two lengths differ by 2 km or less, the route continues with a flag. `pnpm data:routes` writes the flag. If they differ by more, the route stays out of production.
- T11 measures each stretch on its own, so a small difference does not add up along the route. The last stretch goes from the last landmark back to the first one, where the loop closes.
- For each limit that a route is over, `pnpm data:status` prints the difference and how many km are over the limit.

## The fare check

Run `pnpm data:fares-check exclude/docs/data-sources` after the stops or the rate change. It writes nothing, takes about a second, and exits with 1 when a route has a problem. For each route it checks:

- The guide: the km of each landmark, and each printed fare at the rate printed on the same guide. The 2022 rate is read from the guide each time and never goes into `data/fares.json`.
- The other guides of the route, such as the one for aircon modern jeepneys. A guide that lists other landmarks is named and not compared.
- The current rate: both fares for each pair of landmarks, by the exact km. A trip that goes the wrong way has no fare in the app, so it is only counted.
- The five trips: that each one is a ride in the app with the km written down. It prints the km, both fares and the page of each trip, to compare with the screen in `pnpm dev:preview`.

The five trips are in `scripts/five-trips.mts`. Do not change them when the rate changes: only their km are written down, and the script works out the fares.

The fares that the guides print wrong are in `KNOWN_PRINT_ERRORS` in `scripts/guide-fares.mts`. The script shows them, and they do not make it fail. Add one only after you look at the guide itself.

## Pitfalls

- The route plan does not say if a length is the whole loop or one way. `pnpm data:status` warns when it is too short for the loop. Take ride km from the fare guide, never from this length.
- The public OSRM server times out over IPv6. The `data:trace` and `data:draft-pins` commands already pass `--dns-result-order=ipv4first` to Node.
- Overpass, the public OpenStreetMap query service, is often down on every mirror. Street names come from the map tiles in `public/map/tacloban.pmtiles` instead. Only `data:areas` uses Overpass, and its saved file keeps later runs repeatable.
- The scripts run in Node directly. A script that imports `lib/` registers `scripts/lib-imports.mts` first and runs with `--experimental-transform-types`, as `data-status.mts` does. Scripts import each other's `.mts` files with the extension, as `./guide-places.mts`.
- Place IDs for guide and matrix landmarks come from `guide-places.mts`, so the route builder and the pin drafts always agree. Add a new spelling of a known place there.
