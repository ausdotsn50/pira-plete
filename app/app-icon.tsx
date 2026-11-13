// The app icon (board 7B): the Routes button's bus, white on ink, as a PNG
// for phones' home screens. The bus is the Ionicons file itself, never drawn.
import { ImageResponse } from "next/og";

import { busOutline } from "@/components/icons.generated";

// --ink and --on-fill from globals.css: an image can't read CSS variables.
const INK = "#22303a";
const WHITE = "#ffffff";

/** The manifest's icon sizes, served at /app-icons/<size>.png. */
export const ICON_SIZES = [192, 512] as const;

const busImage = `data:image/svg+xml;base64,${Buffer.from(
  busOutline.replaceAll("currentColor", WHITE),
).toString("base64")}`;

/**
 * A square icon, ink to the edges: iPhone rounds the corners itself, and
 * Android crops it to its own shape. The bus is half the width, so it stays
 * inside Android's safe circle (80% of the icon) and the same image serves as
 * the maskable icon.
 *
 * The browser tab's icon (app/icon.tsx) is the same icon made for 16 px: the
 * bus fills more of it, and its corners are rounded, since nothing crops it.
 */
export function appIcon(
  size: number,
  {
    busShare = 0.5,
    cornerShare = 0,
  }: { busShare?: number; cornerShare?: number } = {},
) {
  const bus = Math.round(size * busShare);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: INK,
        borderRadius: Math.round(size * cornerShare),
      }}
    >
      <img src={busImage} width={bus} height={bus} alt="" />
    </div>,
    { width: size, height: size },
  );
}
