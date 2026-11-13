// The manifest's icons, made once at build time: /app-icons/192.png and
// /app-icons/512.png. Not app/icon.tsx: that one is the browser tab's icon,
// drawn for 16 px.
import { appIcon, ICON_SIZES } from "../../app-icon";

export function generateStaticParams() {
  return ICON_SIZES.map((size) => ({ file: `${size}.png` }));
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/app-icons/[file]">,
) {
  const { file } = await params;
  const size = ICON_SIZES.find((each) => file === `${each}.png`);
  if (size === undefined) return new Response("Not found", { status: 404 });
  return appIcon(size);
}
