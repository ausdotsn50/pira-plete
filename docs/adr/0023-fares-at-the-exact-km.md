# A fare uses the exact km, and only the pesos are rounded

Status: accepted, 2026-12-21. It replaces the older rule, which rounded a ride to the nearest whole km.

The LTFRB table that is in force prints a fare for each whole km only. But some rides have a part km: a few fare guides have a landmark at a part km, and a commuter can board between two landmarks. The app now charges such a ride for its exact km, because the LTFRB fare guides do the same.

## Rules

- The fare is the base fare for the first 4 km, plus the rate for each km after that. The result is rounded to the nearest ₱0.25. All of these numbers come from `data/fares.json`.
- The discounted fare has its own base and its own rate for each km, so the 20% comes off before the rounding.
- A ride of whole km keeps its row of the LTFRB table. The calculation gives the same number there.
- Between two landmarks, the km is the difference between the km in the fare guide. To or from a point between landmarks, it is the km that we measure on the route line, and the ride stays marked as an estimate ("About").
- A screen shows a part km with one decimal, and says that its fare is calculated. The fare itself uses the exact km, not the one on the screen.

| Ride at the rate from 28 September 2026 | Regular | Discounted |
| --------------------------------------- | ------- | ---------- |
| 4.36 km                                 | ₱14.75  | ₱11.75     |
| 5.8 km                                  | ₱17.50  | ₱14.00     |
| 8.8 km                                  | ₱23.50  | ₱19.00     |

## Evidence

The 26 traditional fare guides of LTFRB Region VIII, effective 3 October 2022, have 22 rows with a part km. The regular fare matches the exact km on all 22, and the nearest whole km on only one. The discounted fare matches on 20. The other two are the same print error, on the two copies of one guide.

No written LTFRB rule for a part km was found. So a fare for a part km is our calculation, not a printed fare, and the app says so.

## Result

- Fares between the landmarks of routes 7 and 9 do not change, because all of them are on a whole km.
- Fares to or from a place between those landmarks can change.
- The rule applies to traditional and aircon modern jeepneys. Non-aircon modern jeepneys have no rule yet: their guides use both methods, and no current rate was found.

## Considered options

- The nearest whole km, as before. Rejected: it does not give the fares that the guides print for a part km.
- The next whole km, as another fare site does. Rejected for the same reason, and it charges commuters more than the guides do.
