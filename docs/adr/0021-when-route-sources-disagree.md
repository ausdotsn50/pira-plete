# A route stops when its sources disagree by more than a set number of km

Status: accepted, 2026-12-21. ADR 0022 raises the 1.5 km limit to 2 km.

A route has two official documents, the route plan (LPTRP, LTFRB MC 2024-035) and the LTFRB fare guide, and one line that we draw. They rarely agree exactly. The route plan decides the streets and the fare guide decides the km, as in ADR 0017. This decision says how large a difference can be before the route stops.

A route that stops gets a flag. It stays in the list with its streets, but with no fare, until a person or LTFRB settles the difference. Nobody changes the km of a guide or the length in the route plan to make a check pass.

## Rules

- The length in the route plan counts as printed. The circular does not say if it is one way or out and back, so we do not double it until LTFRB confirms what it means.
- The fare guide's total is the last km of its two directions added together. If it differs from the route plan's length by up to 1.5 km, the route continues with a flag. If it differs by more, the route stops.
- The length of the route line must be within 0.5 km of the closer of those two lengths.
- The distance from each pinned landmark to the next one along the route line must be within 0.2 km of the same distance in the guide.
- The route line follows the streets of the route plan, in order. A guide landmark that is not on those streets stops the route.
- If a route has several different guides for one vehicle type, the one whose landmarks are on the streets of the route plan applies. If none fits better than the others, the route stops. A guide for a shorter version of the route is not used, and it is not a disagreement.

The limits are our choice. No LTFRB rule gives them.

## Result on 2026-12-21

| Routes                      | Outcome                                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 7, 9                        | Pass                                                                                                                                   |
| 1, 4, 12                    | Can continue. Route 12 uses the V&G Phase 3 & 6 guide.                                                                                 |
| 8, 10, 18                   | Stop for a person: a landmark off the streets (8), a line that is too long (10), a guide that follows the route plan only in part (18) |
| 3, 13                       | Stop: the lengths differ by 1.7 km and 1.78 km                                                                                         |
| 2, 5, 6, 11, 15, 16, 17, 19 | Stop until LTFRB says what the length in the route plan means                                                                          |
| 14, 20                      | No fare guide                                                                                                                          |

For all eight routes that wait for LTFRB, the length in the route plan is within 1.5 km of one direction of the guide. So "one way" is the likely answer.

## Considered options

- Double the length when it looks like one way. Rejected for now: the circular does not say so, and the two directions use partly different streets.
- Continue with only a flag when the line matches one of the two lengths. Rejected: a fare then shows on a route whose documents describe different trips.
- A limit of 3% on the length of the line, as before. Rejected: it compared the line only with the route plan, and its size in km changed with each route.
- Measure each landmark from the start of the route, as before. Rejected: small differences add up, so a landmark near the end fails although its pin is correct.
