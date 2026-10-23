import type { Metadata } from "next";

import { atkinson, notoSansPeso } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pira Plete",
  description:
    "A fare reference for jeepney and multicab commuters in Tacloban City.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${atkinson.variable} ${notoSansPeso.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-surface text-asphalt">
        {children}
      </body>
    </html>
  );
}
