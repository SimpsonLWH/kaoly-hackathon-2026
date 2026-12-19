type Step = { label: string; note: string; click?: string; route?: string };
type CourtCase = { n: number; name: string; ask: string; problem: string; page: string; steps: Step[] };

const approve = { label: "Approve the quote", click: "Approve the quote", note: "Quote sent · quotes approved counter moves" };
const accept = { label: "Record the customer's yes", click: "Record the customer's yes", note: "Quote accepted · Dispatch books the technician" };

export const CASES: CourtCase[] = [
  {
    n: 1, name: "Break-even", ask: "Return to break-even", problem: "Target: €1M better net result per year", page: "/home",
    steps: [
      { label: "Log a customer call", click: "Log a customer call", note: "Tom opens a case and prices a walk-in freezer (5–15 s)" },
      approve, accept,
      { label: "Show today's approvals", route: "/home", click: "need your OK", note: "Home · Today: €… in quotes approved · the cards waiting for your OK" },
    ],
  },
  {
    n: 2, name: "Cash early", ask: "Generate cash in the first half", problem: "6 days median · 34 unsent quotes worth €527,644.71", page: "/quotes/waiting",
    steps: [
      { label: "Let Tom work this one", click: "Let Tom work this one", note: "DV26-01439 · 78 days old · €8,242.09 → quote ready for review" },
      { ...approve, note: "Quote sent · €8,242.09 approved" }, accept,
    ],
  },
  {
    n: 3, name: "No hiring", ask: "Keep headcount unchanged", problem: "81 contracts ending in 90 days · €107,990/year", page: "/team/org",
    steps: [
      { label: "Show the org chart", note: "150 people · gap found: renewals, 81 contracts · €107,990 a year" },
      { label: "Create Renewals assistant", click: "Create Renewals assistant", note: "Renewals joins as software · headcount unchanged" },
    ],
  },
  {
    n: 4, name: "Under €10k", ask: "Stay within the approval limit", problem: "€9,000/year estimated for three subscriptions", page: "/present?panel=cost",
    steps: [
      { label: "Show the cost panel", note: "€250/month per subscription · €9,000 a year for three · under €10,000" },
      { label: "Approve internally", click: "Approve internally", note: "Decision: approved internally" },
    ],
  },
  {
    n: 5, name: "Stop losing money", ask: "Bill the work already done", problem: "484 unbilled visits · €119,710.15 to check", page: "/team/employee/emp_billing_01",
    steps: [
      { label: "Show the Billing chaser", note: "484 visits never invoiced · €119,710 · €1.94M overdue" },
      { label: "Unbilled visits", click: "Unbilled visits", note: "Company brain: Unbilled Work" },
      { label: "Check the first visit", route: "/billing/check", click: "Was this billed?", note: "Billing chaser answers: was this job billed?" },
    ],
  },
];

export type StageState = {
  piece: number; mode: "scene" | "live"; lapse: number; hire: number; rev: number;
  demo: number; step: number; at: number;
  url: string; op: "" | "back" | "reload" | "prompt" | "approve"; opAt: number; text: string;
};
export const EMPTY: StageState = { piece: 0, mode: "scene", lapse: 0, hire: 0, rev: 0, demo: 0, step: 0, at: 0, url: "", op: "", opAt: 0, text: "" };
export const ACTIONS = ["next", "toggle", "lapse", "hire", "reset", "case", "step", "again", "open", "back", "reload", "prompt", "approve"] as const;
export type StageAction = typeof ACTIONS[number];
