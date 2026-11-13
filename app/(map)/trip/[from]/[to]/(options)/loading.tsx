import {
  FareSourcePlaceholder,
  RouteCardPlaceholder,
  TripHeadingPlaceholder,
} from "@/components/RouteCardPlaceholder";
import { RouteSheet } from "@/components/RouteSheet";
import { TopProgress } from "@/components/TopProgress";
import { TripLoadingBack } from "@/components/TripLoadingBack";

/**
 * The trip options while they load (a trip from a place on the map is worked
 * out on its first visit): the top bar carries on from the search, Back works
 * already, and a placeholder in the same sheet holds the heading's and the
 * card's place. The map loads behind, under its own curtain (MapCurtain).
 * The options sit in the (options) group so this doesn't show while a
 * route's details load.
 */
export default function TripOptionsLoading() {
  return (
    <>
      <TopProgress />
      <TripLoadingBack />
      <RouteSheet
        label="Trip options"
        header={<TripHeadingPlaceholder />}
        footnote={<FareSourcePlaceholder />}
      >
        <RouteCardPlaceholder />
      </RouteSheet>
    </>
  );
}
