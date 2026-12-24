# Data scripts

The scripts here write everything in `data/`. Never edit those files by hand. Each script's header comment gives its arguments and what it reads. This page gives the commands for a route and the pitfalls.

The source files are local only. Most scripts take their folder as an argument, usually `exclude/docs/data-sources` for sources and `exclude/drafts` for working files.

## The commands for a route

`docs/route-data-sop.md` has the steps for a route: their order, who does each one, the limits and the checklist. This section has only the commands.

- `pnpm data:draw-road <n> <drafts>` draws the road of the route along the streets of the route plan, with no landmarks. For a new route, run `pnpm data:routes` first, to get its fare guide total. See "The road" below.
- `pnpm data:draft-pins <n> <sources> <drafts>` drafts a pin for each fare-guide landmark that has no pin yet (ADR 0018). The route must be in the script's `ROUTE_GUIDES` table. The pins go on the road in `<drafts>/route-<n>-lptrp.geojson`, and the script stops when that file does not exist. A draft from an OpenStreetMap place, such as a place with the same name, a hint or the terminal, goes on the point of the road nearest to the place (ADR 0024). Open the link in `<drafts>/route-<n>-review-url.txt` to see the drafts. It also adds each draft to the landmark list of the route. See "The landmark list" below.
- Accepted pins go in `<sources>/route-<n>-pins.geojson`. Keep the `id` of each pin. An accepted pin always wins over a draft. Each one also needs its source in the landmark list.
- `pnpm data:routes <sources>` builds `routes.json`, `places.json` and `route-stops.json`. The route must be in its `GUIDE_ROUTES` table, with one fare guide for each vehicle type. The first guide gives the stops and km. Run it again after the pins or a landmark list change.
- `pnpm data:trace <n> <traces> --refresh` traces the final line through the pins into `data/lines/<n>.geojson`. The route needs its street names in the `STREETS` table of `scripts/route-streets.mts`. After a person checks the line by eye, trace again with `--checked-by-eye`.
- `pnpm data:places <sources>` updates which routes pass near each place on the map. Run it after the line changes.
- `pnpm data:status` lists what each route still needs. When a route's status changes, update its row in `lib/route-status.test.ts`.
- `pnpm data:fares-check <sources>` checks every fare of each route in `data/route-stops.json`. See "The fare check" below. A new route needs its five trips in `scripts/five-trips.mts` first.

A route needs six parts to show in production:

- stops with km
- a fare guide total within 2 km of the length in the route plan
- a line that passes the checks T8 to T11
- a line checked by eye
- a fare guide whose vehicle type has a fare period
- no draft pins

The limits that `pnpm data:status` checks (ADR 0021 and ADR 0022):

| Check  | What it compares                                                                | Limit             |
| ------ | ------------------------------------------------------------------------------- | ----------------- |
| Length | The fare guide total (`circuit_km`) and the length in the route plan            | 2 km              |
| T8     | The streets of the line and the streets of the route plan, in order             | 0.15 km elsewhere |
| T9     | The downtown loop of the line and of the route plan                             | Once, and one way |
| T10    | The length of the line, and the fare guide total or the plan length, the closer | 0.5 km            |
| T11    | Each stretch from one pinned landmark to the next, on the line and in the guide | 0.2 km            |
| T11    | The stand-in pins of one landmark with no pin, when the route passes it twice   | 0.2 km apart      |

- If the two lengths differ by 2 km or less, the route continues with a flag. `pnpm data:routes` writes the flag. If they differ by more, the route stays out of production.
- T11 measures each stretch on its own, so a small difference does not add up along the route. The last stretch goes from the last landmark back to the first one, where the loop closes.
- For each limit that a route is over, `pnpm data:status` prints the difference and how many km are over the limit.
- A landmark with no pin gets a stand-in pin: the point of the line at its km, between the pinned landmarks either side. The app uses it only to find a wrong-way trip and its walk. `pnpm data:status` prints each stand-in pin with its position, for a check by eye. A route with no pinned landmark has no stand-in pins, so it fails T11.

## The road

`pnpm data:draw-road 10 exclude/drafts` draws the road of route 10 (step 2 of the SOP). It takes less than a second, uses no network, and gives the same line each time.

- The streets and their order come from the route plan (`street_sequence` in `data/routes.json`). Their shape and one-way directions come from our own street map, `public/map/tacloban.pmtiles`.
- A new route first needs its fare guide total. Add the route to `GUIDE_ROUTES` in `scripts/build-routes.mts`, then run `pnpm data:routes <sources>`, then `pnpm data:draw-road`. Without the total, the script stops and writes nothing, because it cannot check the limits.
- A new route also needs two things in `scripts/route-streets.mts`: the map's names for its streets in `STREETS`, and the position of its terminal in `PLACES`. Never take that position from the km of a landmark.
- It writes `<drafts>/route-<n>-lptrp.geojson`, with the line and the point where each street starts. Open the link in `<drafts>/route-<n>-lptrp-url.txt` to check the line by eye.
- It prints the length of the line, the length in the route plan and the fare guide total, with the limits of ADR 0021 and ADR 0022. It writes the line also when a limit is exceeded, because a person must look at it.
- It prints the streets in order, each street that the line misses or adds, and each place where the line turns back on the same road.
- The map does not know where a jeepney turns or which side road it takes to a terminal. A person decides if the line is correct.

## The landmark list

`<sources>/route-<n>-landmarks.json` says what happened to each landmark of route `<n>` (steps 3 and 4 of the SOP). It is a local file, and nothing in it goes into `data/` or the app.

```json
{
  "lptrp_no": 10,
  "landmarks": [
    { "id": "old-terminal", "name": "Old Terminal", "state": "draft" },
    {
      "id": "police-station",
      "name": "Police Station",
      "state": "accepted",
      "sources": [
        { "kind": "OpenStreetMap", "note": "way/123, 20 m from the pin" }
      ]
    },
    {
      "id": "tea-cup-cafe",
      "name": "Tea Cup Café",
      "state": "not found",
      "date": "2026-12-21",
      "searched": ["OpenStreetMap", "Mapillary"]
    }
  ]
}
```

- The `kind` of a source is `OpenStreetMap`, `street photo`, `local page`, `visit`, `local knowledge` or `Google Maps`. The last one is never enough alone, and a note with a Google link counts as Google Maps too. Each kind needs a `note`, except `visit` and `local knowledge`.
- Only the person writes `visit` or `local knowledge`. If you do not know the source of an accepted pin, leave `sources` empty (`[]`) and ask.
- `pnpm data:draft-pins` adds a `draft` entry for each landmark that it drafts. It never changes an entry that is there, and it drafts no pin for a `not found` landmark.
- `pnpm data:routes` writes nothing when an accepted pin has no source, or when the lists and the pins disagree. It ignores an old draft pin of a `not found` landmark.
- A landmark that several routes share has one result. An entry in the list of one route counts for all of them, and two lists cannot disagree.
- The terminal and the downtown end cannot be `not found`.

## The fare guides of a route

A route can have a fare guide for each vehicle type: traditional, aircon modern and non-aircon modern. List them all in `GUIDE_ROUTES`. The route keeps one list of stops, from its first guide.

- If another guide gives a landmark a different km, or lists other landmarks, `pnpm data:routes` stops and writes nothing. It names each difference. A person decides what the route takes.
- Keep one guide for each vehicle type. Route 7 has two traditional guides with the same km: the route takes HVU429, and the fare check compares HVU766.
- A vehicle type without a current rate in `data/fares.json` gives no fare. Today that is non-aircon modern.

## The rates

`pnpm data:fares exclude/docs/data-sources/traditional-puj-fares.json exclude/docs/data-sources/aircon-modern-puj-fares.json` rewrites `data/fares.json` from all the transcribed fare tables. Name every table each time, because the script writes only the ones it is given.

- It leaves out a computed table, and a rate with no start date.
- A rate in `PROVISIONAL` in `scripts/build-fares.mts` gets a Provisional mark. The aircon modern rate stays there until a person finds the same guide on https://ltfrb.gov.ph/fare-rates/.

## The fare check

Run `pnpm data:fares-check exclude/docs/data-sources` after the stops or the rate change. It writes nothing, takes about a second, and exits with 1 when a route has a problem. For each route it checks:

- The guide: the km of each landmark, and each printed fare at the rate printed on the same guide. The 2022 rate is read from the guide each time and never goes into `data/fares.json`.
- The other guides of the route, such as the one for aircon modern jeepneys. A guide that lists other landmarks is named and not compared.
- The current rate: both fares for each pair of landmarks, by the exact km, once for each vehicle type of the route that has a rate. A trip that goes the wrong way has no fare in the app, so it is only counted.
- The five trips: that each one is a ride in the app with the km written down. It prints the km, both fares and the page of each trip for each vehicle type, to compare with the screen in `pnpm dev:preview`.

The five trips are in `scripts/five-trips.mts`. Do not change them when the rate changes: only their km are written down, and the script works out the fares.

The fares that the guides print wrong are in `KNOWN_PRINT_ERRORS` in `scripts/guide-fares.mts`. The script shows them, and they do not make it fail. Add one only after you look at the guide itself.

## Pitfalls

- The route plan does not say if a length is the whole loop or one way. `pnpm data:status` warns when it is too short for the loop. Take ride km from the fare guide, never from this length.
- The public OSRM server times out over IPv6. The `data:trace` command already passes `--dns-result-order=ipv4first` to Node.
- Overpass, the public OpenStreetMap query service, is often down on every mirror. Street names come from the map tiles in `public/map/tacloban.pmtiles` instead. Only `data:areas` uses Overpass, and its saved file keeps later runs repeatable.
- The scripts run in Node directly. A script that imports `lib/` registers `scripts/lib-imports.mts` first and runs with `--experimental-transform-types`, as `data-status.mts` does. Scripts import each other's `.mts` files with the extension, as `./guide-places.mts`.
- Place IDs for guide landmarks come from `guide-places.mts`, so the route builder and the pin drafts always agree. Add a new spelling of a known place there.
