# The fare guide and the route plan can differ by up to 2 km

Status: accepted, 2026-12-21

ADR 0021 stops a route when the total of its fare guide and the length in the route plan differ by more than 1.5 km. The limit is now 2 km. Every other rule of ADR 0021 stays.

The 18 routes with a fare guide fall into two groups. Ten of them differ by 0.04 to 1.78 km. The other eight differ by 5.97 to 16.12 km. No route is between the two groups, so 2 km separates them. In the first group, the two documents describe the same trip with a small difference in measurement. In the second group, the length in the route plan is close to only one direction of the guide.

The risk is low, because a fare uses the km of the guide. The length in the route plan never changes the pesos.

## Result

- Routes 3 (1.7 km) and 13 (1.78 km) no longer stop at this check. They continue with a flag, and the other checks still apply to them.
- Routes 2, 5, 6, 11, 15, 16, 17 and 19 still wait for LTFRB.

## Considered options

- Keep 1.5 km. Rejected: it stops two routes for a difference that does not change a fare.
- A limit above 5.97 km. Rejected: it lets routes through whose two documents can describe different trips.
