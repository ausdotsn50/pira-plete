import type { Metadata } from "next";

import { RoutesSheet } from "../routes-sheet";

export const metadata: Metadata = { title: "Jeepney routes – Pira Plete" };

/** The routes jeepneys ride (PUJ Class 2), from the home's shortcut. */
export default function JeepneyRoutesPage() {
  return <RoutesSheet title="Jeepney routes" vehicle="jeepney" />;
}
