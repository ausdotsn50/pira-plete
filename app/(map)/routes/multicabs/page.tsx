import type { Metadata } from "next";

import { RoutesSheet } from "../routes-sheet";

export const metadata: Metadata = { title: "Multicab routes – Pira Plete" };

/** The routes multicabs ride (PUJ Class 1), from the home's shortcut. */
export default function MulticabRoutesPage() {
  return <RoutesSheet title="Multicab routes" vehicle="multicab" />;
}
