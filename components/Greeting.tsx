"use client";

// The home sheet's greeting by the hour in Manila (decision 0013). The page
// is prerendered, so the server can't know the hour: it says "Maupay!", and
// the browser puts in the greeting for the hour.
import { useSyncExternalStore } from "react";

import { manilaHour } from "@/lib/dates";
import { GREETING_ANY_TIME, greetingFor } from "@/lib/greeting";

// The hour is read once per render; the greeting doesn't need to tick.
const subscribe = () => () => {};

export function Greeting() {
  const text = useSyncExternalStore(
    subscribe,
    () => greetingFor(manilaHour(new Date())),
    () => GREETING_ANY_TIME,
  );
  return <h1 className="text-[26px] leading-[1.2] font-extrabold">{text}</h1>;
}
