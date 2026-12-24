# Pira Plete

A fare reference for jeepney commuters in Tacloban City. These are the words for its routes and fares.

## Language

**Route plan**:
The official list of the city's 20 routes, with the streets, length, vehicle size and number of approved units of each one. Its full name is the Local Public Transport Route Plan (LPTRP). It shows what is approved, not what runs today, and it has no fares.
_Avoid_: LPTRP guide

**Fare guide**:
An LTFRB document for one route and one **vehicle type**, which lists the landmarks and the km between them. Fares are computed from those km.
_Avoid_: Fare matrix, landmark fare matrix, fare-landmark matrix

**Landmark**:
A place that a **fare guide** lists, with its km from the start of the route. It keeps its km and its fares even when nobody knows where it is on the map.
_Avoid_: Fare-landmark, stop (units also stop between landmarks)

**Route line**:
The path of a route that we draw on the map, along the streets of the **route plan**. No official document has one, so only its length and its **landmarks** can be compared with them.
_Avoid_: Own line, traced line

**Stand-in pin**:
The point of the **route line** at the km of a **landmark** that has no pin, between the pinned landmarks either side. The app uses it only to find a wrong-way trip and its walk. It is never saved, never shown on the map and never used for a fare.
_Avoid_: Estimated pin, fake pin

**Rate**:
The price that LTFRB sets for one **vehicle type** from a start date: a base fare for the first 4 km, then an amount for each km. A **fare guide** gives the km, and the rate turns them into pesos.
_Avoid_: Fare table, which is the printed list of fares at one rate

**Vehicle type**:
What kind of jeepney it is for fares: traditional, aircon modern or non-aircon modern. The "Class 1" and "Class 2" of the **route plan** are sizes, not vehicle types.
_Avoid_: Fare class, PUJ class

**Trip option**:
One way to make a trip that has its own fare. A direct option is one route with one **vehicle type** that has both a **fare guide** and a current **rate**.
_Avoid_: Result, alternative
