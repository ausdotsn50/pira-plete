import { notFound } from "next/navigation";

import { getRoute, zLptrpNo } from "@/lib/admin/store";

import { db } from "../../auth";

/** The route a page's [n] names, or a 404. */
export async function routeFor(n: string) {
  const parsed = zLptrpNo.safeParse(n);
  if (!parsed.success) notFound();
  const stored = await getRoute(db(), parsed.data);
  if (!stored) notFound();
  return stored;
}
