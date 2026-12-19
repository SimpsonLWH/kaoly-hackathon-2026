// Ash Thapa's morning, as the app's store sees it, for the mock screens only. mock/index.tsx loads this, and main.tsx loads
// mock/index.tsx only in development behind the mockups feature, so nothing here reaches the production bundle.
// Invented names throughout; no real people, no real businesses.

import { markSignedIn } from "../store";
import type { Dashboard } from "../types";

export const ASH_DASHBOARD: Dashboard = {
  me: "ash",
  myName: "Ash",
  myEmail: "ash@pemblo.com",
  people: ["ash", "dmitri", "gwen", "hana", "wren"],
  names: { ash: "Ash", pip: "Pip", dmitri: "Dmitri", gwen: "Mrs Pathak", hana: "Hana", wren: "Wren" },
  jobs: [
    {
      id: "job-swap",
      text: "Shift swap with Dmitri",
      status: "waiting",
      sessionId: "s-swap",
      from: "dmitri",
      updatedAt: 0,
    },
    {
      id: "job-boiler",
      text: "Boiler, Mrs Pathak",
      status: "waiting",
      sessionId: "s-boiler",
      from: "gwen",
      updatedAt: 0,
    },
    { id: "job-study", text: "Study group, Hana", status: "waiting", sessionId: "s-study", from: "hana", updatedAt: 0 },
  ],
  // No needsYou: the thread screen draws each approval once, from its own card. A needsYou entry here would draw it twice.
};

/** Puts Ash's dashboard into the store. Idempotent: a second call with the same data changes nothing. */
export function seedAsh(): void {
  markSignedIn(ASH_DASHBOARD);
}
