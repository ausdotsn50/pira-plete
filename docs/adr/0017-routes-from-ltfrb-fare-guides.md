# Routes take their landmarks and km from the LTFRB fare guides

Status: accepted, 2026-12-20

Each number on a route has one source:

- The route plan (LPTRP) is the basis of every route. It gives the route number, the streets in order, the terminal and the official length.
- The LTFRB fare guide for the route gives the landmarks and the km between them. The 51 guides from LTFRB Region VIII cover 18 of the 20 routes.
- The current rate for the vehicle type, in `data/fares.json`, turns those km into pesos by trip date. The fares printed on a guide are never used, because they are the 2022 rates.

## Rules

- The km along a route start at its terminal. The guide direction that leaves the terminal comes first, and the other direction continues from its last km.
- A vehicle type shows a fare on a route only when it has both a fare guide for that route and a current rate. Each one that has both is its own trip option.
- A route without a fare guide stays in the list with no fare and no estimate. Today these are routes 14 and 20.
- A guide shows that a fare is set for a vehicle type on a route. It does not show which units run there today.
- A guide for a route outside the route plan does not become a route.
- Route 9 takes its km from its own guide. They are the same as the km it took from route 7 before.

## Considered options

- Wait for a photo of the guide from a unit on each route, as for route 7. Exact, but most routes then stay without fares for months.
- Use the fares printed on the guides. Rejected: they are the 2022 rates, and the app picks the rate by trip date.
- Estimate the km of a route without a guide from its traced line. Rejected: the fare would come from our measurement, not from an LTFRB guide.
