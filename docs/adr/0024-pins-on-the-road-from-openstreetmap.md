# A pin is the OpenStreetMap place, moved onto the road of the route

Status: accepted, 2026-12-22. It replaces the first rule of ADR 0018 and the hand pins of route 7.

The final line of a route is traced through its pins, along the streets of the route plan. The pins of route 7 were placed by hand, and the script that drafts the pins of other routes uses them as fixed points. Nobody can repeat a hand pin. An OpenStreetMap record gives a position that anybody can check. But the record is often a building or a compound, not the place on the road where the units stop. The record of NIA is the regional office, 367 m from the highway.

## Rules

- The pin of a landmark is the point of the drawn road of the route that is nearest to its OpenStreetMap place. The OpenStreetMap record is the source of the pin in the landmark list.
- If OpenStreetMap has no place for the landmark, the person can put a pin on the road from a visit or from local knowledge. Otherwise the landmark is "not found".
- A pin from the km alone stays a draft, as in ADR 0018.
- The hand pins of route 7 are replaced by pins made this way. Its line is traced again, and a person checks it by eye.
- Fares do not change, because they use the km of the fare guide.

## Not yet decided

A landmark that several routes share is one place with one pin (ADR 0018). If two routes pass the landmark on different roads, the nearest point is not the same for both. On 2026-12-22, routes 7, 8 and 10 pass each landmark that they share on the same road, so the question has no case yet.

## Considered options

- Keep the hand pins of route 7. Rejected: nobody can repeat them, and the drafts of other routes depend on them.
- Put the pin on the OpenStreetMap place itself. Rejected: with a pin on the NIA office, the traced line goes 367 m off the highway and back.
