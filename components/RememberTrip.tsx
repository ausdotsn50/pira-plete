"use client";

import { useEffect } from "react";

import { addRecent } from "@/lib/shortcuts";

import { updateShortcuts } from "./shortcuts-store";

/**
 * Adds the trip on screen to Recent on this phone (UC11). Renders nothing.
 */
export function RememberTrip({ from, to }: { from: string; to: string }) {
  useEffect(() => {
    updateShortcuts((shortcuts) => addRecent(shortcuts, { from, to }));
  }, [from, to]);
  return null;
}
