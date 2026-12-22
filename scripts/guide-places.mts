// A landmark's place ID, shared by the route builder and the pin drafts so
// both give a landmark the same ID.

/**
 * Our stable ID for each landmark as route 7's guide (HVU429) prints it. Its
 * name stays in the guide's wording; a landmark linked to the map shows under
 * the map's name instead.
 */
export const PLACE_IDS: Record<string, string> = {
  NIA: "nia",
  "Mikyu Mart": "mikyu-mart",
  Robinsons: "robinsons-south",
  "AEP Signshop": "aep-signshop",
  "Kalipayan Road": "kalipayan-road",
  "Redemptorist Church": "redemptorist-church",
  "Sto Niño Church": "sto-nino-church",
  Savemore: "savemore",
  "Corner Sto Niño St": "corner-sto-nino-st",
};

/** Guide spellings of places that already have an ID. */
export const GUIDE_PLACE_IDS: Record<string, string> = {
  "Sto Niño St Junction": "corner-sto-nino-st",
  "Kalipayan Rd Junction": "kalipayan-road",
  "Robinsons Marasbaras": "robinsons-south",
  "AEP Signshop/Show & Go Autoshop": "aep-signshop",
  "McDonald's Real": "mcdo-real",
  "New Kawayan Junction": "north-kawayan-junction",
};

/** A landmark's name as an ID: "Tea Cup Café" is "tea-cup-cafe". */
export const slugOf = (landmark: string) =>
  landmark
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * A fare guide landmark's place ID (ADR 0017): a known guide spelling, then
 * route 7's spelling, else its slug.
 */
export const guidePlaceId = (landmark: string) =>
  GUIDE_PLACE_IDS[landmark] ?? PLACE_IDS[landmark] ?? slugOf(landmark);
