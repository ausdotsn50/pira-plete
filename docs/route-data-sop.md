# How a route gets its data

These are the steps that every route follows, from the official documents to the app. They say who does each step, when a route stops, and when it is done. The commands are in `scripts/README.md`. The words in this page are in `GLOSSARY.md`.

"The agent" is Claude Code or another coding agent. "The person" is the maintainer, who knows the city.

## Where each number comes from

| What                               | Source                                       |
| ---------------------------------- | -------------------------------------------- |
| Route number, streets, terminal    | The route plan (LPTRP, LTFRB MC 2024-035)    |
| Landmarks, and the km between them | The LTFRB fare guide of the route            |
| Pesos                              | The current LTFRB rate, in `data/fares.json` |
| Where a landmark is on the map     | A source that shows the place, not its km    |

Nobody changes a number in an official document to make a check pass. The reasons are in ADR 0017, ADR 0018, ADR 0021 and ADR 0022.

## Steps

Each route has one GitHub issue with the checklist at the end of this page. Finish one route before you start the next one. A parked route counts as finished for now.

Each route goes through every step with its own documents. No route takes its stops or its line from another route.

### 1. Compare the documents (agent)

1. Find the fare guide of the route for each vehicle type.
2. Add the last km of its two directions together, and compare the total with the length in the route plan.
3. If they differ by 2 km or less, write the difference as a flag on the route and continue.
4. If they differ by more than 2 km, park the route.

If a route has several guides for one vehicle type, use the one whose landmarks are on the streets of the route plan. If two guides for one vehicle type list the same landmarks and km, use either one. The fare check compares the other. If a route has no guide, it stays in the list with no fare, and these steps end here.

### 2. Draw the road (agent), then check it (person)

1. The agent adds the fare guide of the route to `GUIDE_ROUTES` in `scripts/build-routes.mts` and runs `pnpm data:routes`. The line is compared with the total of this guide. The agent also writes the five trips of the route now (see step 6), because `pnpm check` fails without them.
2. The agent draws the line along the streets of the route plan, in order (`pnpm data:draw-road`). It uses no landmarks.
3. The person looks at the line and makes sure that it uses the correct roads.

No landmark goes on the line before the person accepts the road. A wrong road moves every landmark after it.

### 3. Find the landmarks (agent)

1. The script puts a draft pin for each landmark at its km along the road.
   If OpenStreetMap has the place, the pin goes to the point of the road that is nearest to it (ADR 0024).
2. The agent searches for each landmark in OpenStreetMap, in street photos, and in local pages that give an address.
3. The agent writes the result of each search in the landmark list of the route. This list is a local working file.

### 4. Accept the pins (person)

The person gives each landmark one result:

- Accepted: a source other than the km shows the place. The list names the source. "Local knowledge" and "visit" are sources.
  The pin is always on the road. A pin from OpenStreetMap is the point of the road nearest to the place.
- Not found: no source shows the place. The list has the date and the places searched. The landmark has no pin, but it keeps its km and its fares.
  The app then uses a stand-in pin: the point of the line at the landmark's km. It uses this point only to find a wrong-way trip. `pnpm data:status` prints it.

The person can look in any map service, and places the pin by hand in geojson.io. Do not copy a position from Google Maps, because its terms do not allow that. If only Google Maps shows a place, the landmark is "not found".

The terminal and the downtown end always need an accepted pin. If one of them is not found, park the route.

### 5. Draw the final line (agent), then check it (person)

1. The agent draws the line through the accepted pins.
2. The agent makes sure that the line is within these limits:
   - Its length is within 0.5 km of the fare guide total or the route plan length, whichever is closer.
   - Each stretch from one pinned landmark to the next is within 0.2 km of the same stretch in the guide.
   - It follows the streets of the route plan, in order.
3. The person looks at the line again.

If the line is over a limit, the agent finds the wrong stretch and corrects the line or suggests a better pin. If the difference stays, park the route.

### 6. Check the fares (agent, then person)

The agent runs the fare check (`pnpm data:fares-check`). It compares:

- the km of each landmark with the fare guide
- the fare of each landmark at the 2022 rate with the fare printed on the guide
- both fares, regular and discounted, for each pair of landmarks at the current rate

The agent writes the five trips of a new route in `scripts/five-trips.mts`, with their km from the fare guide. The fare check prints them with the expected km and both fares. The person then opens the five trips in the preview (`pnpm dev:preview`), and compares the km and both fares with the expected ones:

1. a trip under 4 km
2. a trip over 4 km
3. the full trip to downtown
4. the full trip back
5. a trip that passes through downtown

If the guide has a part km, one of the five trips uses it. If a route is too short for one of them, take another pair of landmarks. The five trips stay the same for the life of the route.

### 7. Publish (person)

The agent commits the data. The person pushes, and the route is then live.

## When a route is parked

1. Write the difference as a flag on the route.
2. Open one GitHub issue with the exact question, and name who can answer it: the maintainer, a person who knows the road, or LTFRB.
3. Start the next route.

The route stays in the list with its streets and no fare. When the answer comes, continue from the step where the route stopped.

Questions for LTFRB go together in one letter, and the person sends it. Flags and questions never show on commuter screens.

## When the rate changes

Add the new rate through `scripts/build-fares.mts`. Then do step 6 again for every live route, with the same five trips.

## Checklist for the route issue

When every box is ticked, the route is done.

```markdown
Agent:

- [ ] The fare guide and the route plan are compared, and any difference is a flag.
- [ ] The road is drawn along the streets of the route plan.
- [ ] Each landmark has a search result in the landmark list.
- [ ] The final line goes through the accepted pins and is within the limits.
- [ ] The fare check and `pnpm check` pass.

Person:

- [ ] The road is correct, before any landmarks go on it.
- [ ] Each landmark is accepted or not found.
- [ ] The final line is correct.
- [ ] The five trips show the expected km and both fares in the preview.
- [ ] The route is pushed.
```
