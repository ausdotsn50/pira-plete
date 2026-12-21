# Landmark pins are drafted by a script and accepted by a person

Status: accepted, 2026-12-20. Its first rule is replaced by ADR 0024.

The fare guides for the 18 routes name about 160 landmarks, and most of them have no match by name on OpenStreetMap. To pin all of them by hand from nothing holds back every route. So a script drafts each pin, and a person accepts it, moves it or removes it.

## Rules

- The script puts each landmark at its km along the route. If an OpenStreetMap place with the same name is near that point, the pin moves to the place.
- A person accepts a pin only when one source other than the km shows the place there: OpenStreetMap, a street photo, a local page with the address, a visit or local knowledge. The km alone is not enough, because the script used the same km to place the pin.
- The source goes in a short note next to the pin in the working file. The note never goes into `data/` or the app.
- No coordinates come from Google Maps, because its terms do not allow it.
- If nobody finds a landmark in any source, it has no pin. It keeps its name, km and fares, and the route can go live. The terminal and the downtown end always need an accepted pin, because the route line depends on them.
- A route with a draft pin never shows in production. It shows in local development and previews, to check it on the real screens.
- An accepted pin always wins over a draft.
- A landmark that several routes share is one place with one pin.

## Considered options

- Pin every landmark by hand, as for route 7. Exact, but too slow for about 160 landmarks.
- Accept the drafted pins without a check. Rejected: a wrong pin sends a commuter to the wrong place to wait, and makes the estimated fare from a point between landmarks wrong. The fare between two landmarks does not change, because it uses the km of the fare guide.
- Hold a route until every landmark has a pin. Rejected: one closed shop then holds back a whole route.
