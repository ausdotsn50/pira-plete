import { notFound } from "next/navigation";

import { getGuide } from "@/lib/admin/store";

import { db } from "../auth";

/** The fare guide a page's [id] names, or a 404. */
export async function guideFor(id: string) {
  const guide = await getGuide(db(), id);
  if (!guide) notFound();
  return guide;
}
