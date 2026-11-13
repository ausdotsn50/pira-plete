import type { MetadataRoute } from "next";

import { ICON_SIZES } from "./app-icon";

/**
 * What a phone needs to add Pira Plete to its home screen: Android Chrome
 * offers Install app, and iPhone has Share, then Add to Home Screen. It opens
 * full screen on the home map. No service worker and no offline copy, so every
 * launch loads the live site and commuters always see the latest version.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pira Plete",
    short_name: "Pira Plete",
    description:
      "A fare reference for jeepney and multicab commuters in Tacloban City.",
    start_url: "/",
    display: "standalone",
    // --concrete, the map's ground: what shows while the app starts.
    background_color: "#f3eee4",
    theme_color: "#f3eee4",
    // The bus sits inside Android's safe circle, so each image is both.
    icons: ICON_SIZES.flatMap((size) =>
      (["any", "maskable"] as const).map((purpose) => ({
        src: `/app-icons/${size}.png`,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose,
      })),
    ),
  };
}
