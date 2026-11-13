// The icon iPhone uses for Add to Home Screen. Next links it from every page.
import { appIcon } from "./app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return appIcon(size.width);
}
