// The printed rows of the LTFRB fare guides of routes 7 to 10, for tests. The
// guides themselves are local files, so a test can't read them. The km, the
// names and the fares are as printed, effective 3 October 2022.
import type { FareGuide, GuideRow } from "./guide-fares.mts";

type Row = [km: number, landmark: string, regular: string, discounted: string];

const rows = (list: Row[]): GuideRow[] =>
  list.map(([km, landmark, regular_printed, discounted_printed]) => ({
    km,
    landmark,
    regular_printed,
    discounted_printed,
  }));

const TRADITIONAL = [
  "REGULAR",
  "First Four (4) kilometers = P 12.00",
  "Succeeding kilometers = Additional P 1.80 per kilometer",
  "STUDENT/ELDERLY/DISABLED ( 20% Discount )",
  "First Four (4) kilometers = P 9.60",
  "Succeeding kilometers = Additional P 1.44 per kilometer",
  "NOTE: Fares are rounded off to the nearest 25 centavos",
];
const AIRCON_MODERN = [
  "REGULAR",
  "First Four (4) kilometers = P 14.00",
  "Succeeding kilometers = Additional P 2.20 per kilometer",
  "STUDENT/ELDERLY/DISABLED ( 20% Discount )",
  "First Four (4) kilometers = P 11.20",
  "Succeeding kilometers = Additional P 1.76 per kilometer",
  "NOTE: Fares are rounded off to the nearest 25 centavos",
];

const route7Rows = {
  outbound: rows([
    [0, "Savemore", "0.00", "0.00"],
    [1, "Corner Sto Niño St", "12.00", "9.50"],
    [2, "Redemptorist Church", "12.00", "9.50"],
    [3, "Kalipayan Road", "12.00", "9.50"],
    [4, "AEP Signshop", "12.00", "9.50"],
    [5, "Robinsons", "13.75", "11.00"],
    [6, "Mikyu Mart", "15.50", "12.50"],
    [7, "NIA", "17.50", "14.00"],
  ]),
  inbound: rows([
    [0, "NIA", "0.00", "0.00"],
    [1, "Mikyu Mart", "12.00", "9.50"],
    [2, "Robinsons", "12.00", "9.50"],
    [3, "AEP Signshop", "12.00", "9.50"],
    [4, "Kalipayan Road", "12.00", "9.50"],
    [5, "Redemptorist Church", "13.75", "11.00"],
    [6, "Sto Niño Church", "15.50", "12.50"],
    [7, "Savemore", "17.50", "14.00"],
  ]),
};

/** The matrix photographed in a unit, as its own file holds it. */
export const matrix7 = {
  plate: "084402",
  document:
    "LTFRB Traditional PUJ General Fare Guide (route fare-landmark matrix)",
  lptrp_no: 7,
  directions: {
    outbound: { rows: route7Rows.outbound },
    inbound: { rows: route7Rows.inbound },
  },
};

export const guide7: FareGuide = {
  plate: "HVU429",
  lptrp_no: 7,
  vehicle_class: "traditional_puj",
  computation: TRADITIONAL,
  directions: [{ rows: route7Rows.outbound }, { rows: route7Rows.inbound }],
};

/** Prints ₱16.20 at km 5 one way, and ₱16.25 the other way. */
export const airconGuide7: FareGuide = {
  plate: "HAG4664",
  lptrp_no: 7,
  vehicle_class: "aircon_modern_puj",
  computation: AIRCON_MODERN,
  directions: [
    {
      rows: rows([
        [0, "Savemore", "0.00", "0.00"],
        [1, "Corner Sto Niño St", "14.00", "11.25"],
        [2, "Redemptorist Church", "14.00", "11.25"],
        [3, "Kalipayan Road", "14.00", "11.25"],
        [4, "AEP Signshop", "14.00", "11.25"],
        [5, "Robinsons", "16.20", "13.00"],
        [6, "Mikyu Mart", "18.50", "14.75"],
        [7, "NIA", "20.50", "16.50"],
      ]),
    },
    {
      rows: rows([
        [0, "NIA", "0.00", "0.00"],
        [1, "Mikyu Mart", "14.00", "11.25"],
        [2, "Robinsons", "14.00", "11.25"],
        [3, "AEP Signshop", "14.00", "11.25"],
        [4, "Kalipayan Road", "14.00", "11.25"],
        [5, "Redemptorist Church", "16.25", "13.00"],
        [6, "Sto Niño Church", "18.50", "14.75"],
        [7, "Savemore", "20.50", "16.50"],
      ]),
    },
  ],
};

export const guide8: FareGuide = {
  plate: "HVU899",
  lptrp_no: 8,
  vehicle_class: "traditional_puj",
  computation: TRADITIONAL,
  directions: [
    {
      rows: rows([
        [0, "Savemore", "0.00", "0.00"],
        [1, "Quezon Blvd", "12.00", "9.50"],
        [2, "New Bus Terminal", "12.00", "9.50"],
      ]),
    },
    {
      rows: rows([
        [0, "New Bus Terminal", "0.00", "0.00"],
        [1, "Quezon Blvd", "12.00", "9.50"],
        [2, "St. Paul's Hospital", "12.00", "9.50"],
        [3, "Plaza Rizal", "12.00", "9.50"],
        [3.9, "Savemore", "12.00", "9.50"],
      ]),
    },
  ],
};

export const guide9: FareGuide = {
  plate: "HVN980",
  lptrp_no: 9,
  vehicle_class: "traditional_puj",
  computation: TRADITIONAL,
  directions: [
    {
      rows: rows([
        [0, "Savemore", "0.00", "0.00"],
        [1, "Corner Sto Niño St", "12.00", "9.50"],
        [2, "Redemptorist Church", "12.00", "9.50"],
        [3, "Kalipayan Road", "12.00", "9.50"],
        [4, "AEP Signshop/Show & Go Autoshop", "12.00", "9.50"],
        [5, "Robinsons Marasbaras", "13.75", "11.00"],
      ]),
    },
    {
      rows: rows([
        [0, "Robinsons Marasbaras", "0.00", "0.00"],
        [1, "AEP Signshop/Show & Go Autoshop", "12.00", "9.50"],
        [2, "Kalipayan Road", "12.00", "9.50"],
        [3, "Redemptorist Church", "12.00", "9.50"],
        [4, "Sto Niño Church", "12.00", "9.50"],
        [5, "Savemore", "13.75", "11.00"],
      ]),
    },
  ],
};

export const guide10: FareGuide = {
  plate: "HVP458",
  lptrp_no: 10,
  vehicle_class: "traditional_puj",
  computation: TRADITIONAL,
  directions: [
    {
      rows: rows([
        [0, "Savemore", "0.00", "0.00"],
        [1, "Sto Niño St Junction", "12.00", "9.50"],
        [2, "Redemptorist Church", "12.00", "9.50"],
        [3, "Kalipayan Rd Junction", "12.00", "9.50"],
        [4, "AEP Signshop", "12.00", "9.50"],
        [5, "Shell Gas Station (Burayan)", "13.75", "11.00"],
        [6, "Police Station", "15.50", "12.50"],
        [7, "Tea Cup Café", "17.50", "14.00"],
        [8, "Old Terminal", "19.25", "15.25"],
        [8.8, "DZR Airport", "20.75", "16.50"],
      ]),
    },
    {
      rows: rows([
        [0, "DZR Airport", "0.00", "0.00"],
        [1, "Fisherman's Village", "12.00", "9.50"],
        [2, "Pacific Point Resort", "12.00", "9.50"],
        [3, "Cogon Rd Junction", "12.00", "9.50"],
        [4, "Villa Corazon (Burayan)", "12.00", "9.50"],
        [5, "JVO Dynamic Security Training Academy", "13.75", "11.00"],
        [6, "Landbank Real", "15.50", "12.50"],
        [7, "Lukban St Junction/Petron Gas Station", "17.50", "14.00"],
        [8, "Real St. - Justice Romualdez St Junction", "19.25", "15.25"],
        [8.8, "Savemore", "20.75", "16.50"],
      ]),
    },
  ],
};
