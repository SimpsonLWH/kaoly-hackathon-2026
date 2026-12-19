// The Lisbon trip the magic browser scene books: Joss's birthday weekend, Thu 12 to Sun 15 Nov. Mock data only, shared by the
// flight search, the airline checkout, the inbox and the chat. Nothing here reaches the network.

export type Tab = "flights" | "aerolume" | "mail";
export type Aero = "passenger" | "seat" | "bags" | "payment" | "paying" | "booked";

export type TripPage = {
  stage: number;
  tab: Tab;
  focus: "from" | "to" | null;
  from: string;
  to: string;
  picker: boolean;
  depart: string | null;
  ret: string | null;
  results: boolean;
  filters: boolean;
  picked: boolean;
  retPicked: boolean;
  options: boolean;
  aero: Aero;
  name: string;
  email: string;
  seat: string | null;
  bags: boolean;
  approval: boolean;
  mail: boolean;
  chatAsk: boolean;
  chatYes: boolean;
  chatBooked: boolean;
  hot: string | null;
};

export const START: TripPage = {
  stage: 0,
  tab: "flights",
  focus: null,
  from: "",
  to: "",
  picker: false,
  depart: null,
  ret: null,
  results: false,
  filters: false,
  picked: false,
  retPicked: false,
  options: false,
  aero: "passenger",
  name: "",
  email: "",
  seat: null,
  bags: false,
  approval: false,
  mail: false,
  chatAsk: false,
  chatYes: false,
  chatBooked: false,
  hot: null,
};

export const NAME = "Ash Thapa";
export const EMAIL = "ash@pemblo.com";
export const DOB = "14 Mar 1994";
export const FARE = 138;
export const FARE_TEXT = "£138";
export const CARD = "Visa •••• 4242";
export const REF = "AL7Q2K";
export const AIRLINE = "Aerolume";
export const FROM_LABEL = "London";
export const TO_LABEL = "Lisbon";
export const OUT_DAY = "Thu 12 Nov";
export const BACK_DAY = "Sun 15 Nov";
export const PAGES = {
  flights: "google.com/travel/flights",
  aerolume: "aerolume.example",
  mail: "mail.google.com/mail/u/0/#inbox",
} as const;
