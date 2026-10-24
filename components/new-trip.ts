// "New trip" and the search picker live on different pages but in the same
// browser session: the link leaves a one-time request here, and the picker
// takes it when its page comes back into view (TripSearch.tsx).
let requested = false;

/** Called by the "New trip" link: the next search starts empty. */
export const requestNewTrip = () => {
  requested = true;
};

/** True once after requestNewTrip, then false until it's called again. */
export const takeNewTripRequest = () => {
  const wasRequested = requested;
  requested = false;
  return wasRequested;
};
