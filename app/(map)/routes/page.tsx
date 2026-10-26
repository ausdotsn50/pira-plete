import type { Metadata } from "next";

import { RoutesSheet } from "./routes-sheet";

export const metadata: Metadata = { title: "Routes – Pira Plete" };

/** Browse routes: every shown route. */
export default function RoutesPage() {
  return <RoutesSheet title="Routes" />;
}
