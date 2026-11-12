"use client";

// The home sheet's greeting by the hour in Manila (decision 0013). The page
// is prerendered, so its HTML says "Maupay!". On a first open, the script
// right after the heading puts in the hour's greeting before anything is
// drawn, so the line never changes in front of the commuter. On in-app
// navigation, React works out the greeting itself.
import { useSyncExternalStore } from "react";

import { manilaHour } from "@/lib/dates";
import { GREETING_ANY_TIME, greetingFor, greetingScript } from "@/lib/greeting";

import { InlineScript } from "./InlineScript";

// The hour is read once per render; the greeting doesn't need to tick.
const subscribe = () => () => {};

// There's one greeting on the home, so a fixed id is enough.
const HEADING_ID = "greeting";

export function Greeting() {
  const text = useSyncExternalStore(
    subscribe,
    () => greetingFor(manilaHour(new Date())),
    () => GREETING_ANY_TIME,
  );
  return (
    <>
      {/* The script changes this text before React starts. React first
          renders "Maupay!" (the server's value), so suppressHydrationWarning
          tells it to keep the text it finds; a moment later it renders the
          same greeting the script put in. */}
      <h1
        id={HEADING_ID}
        suppressHydrationWarning
        className="text-[26px] leading-[1.2] font-extrabold"
      >
        {text}
      </h1>
      <InlineScript html={greetingScript(HEADING_ID)} />
    </>
  );
}
