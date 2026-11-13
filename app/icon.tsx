// The browser tab's icon: the app icon (board 7B), white bus on ink, made
// for 16 px. Next links it from every page, in place of a favicon.ico.
import { appIcon } from "./app-icon";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return appIcon(size.width, { busShare: 0.75, cornerShare: 0.22 });
}
