import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Admin – Pira Plete",
  robots: { index: false, follow: false },
};

/** The admin console: desktop first, fluid down to a phone. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
