type Step = { label: string; note: string; click?: string; route?: string };
type CourtCase = { n: number; name: string; ask: string; problem: string; page: string; steps: Step[] };

const approve = { label: "Approve the quote", click: "Approve the quote", note: "The case is ready for the customer's answer." };
const accept = { label: "Record the customer's yes", click: "Record the customer's yes", note: "The job is won." };

export const CASES: CourtCase[] = [
  {
    n: 1, name: "Break-even", ask: "Return to break-even", problem: "Target: €1M better net result per year", page: "/home",
    steps: [
      { label: "Draft a repair quote", click: "Log a customer call", note: "Tom opens a case and drafts the quote (5–15 seconds)." },
      approve, accept,
      { label: "Show today's approvals", route: "/home", note: "Home shows the total in quotes approved today." },
    ],
  },
  {
    n: 2, name: "Cash early", ask: "Generate cash in the first half", problem: "6 days median · 34 unsent quotes worth €527,644.71", page: "/quotes/waiting",
    steps: [
      { label: "Open the waiting quote", click: "Let Tom work this one", note: "Tom brings the first waiting quote up for review." },
      approve, accept,
    ],
  },
  {
    n: 3, name: "No hiring", ask: "Keep headcount unchanged", problem: "81 contracts ending in 90 days · €107,990/year", page: "/team/org",
    steps: [
      { label: "Show the org chart", note: "Renewals is an open gap on the team." },
      { label: "Create Renewals assistant", click: "Create Renewals assistant", note: "Renewals joins the chart as software." },
    ],
  },
  {
    n: 4, name: "Under €10k", ask: "Stay within the approval limit", problem: "€9,000/year estimated for three subscriptions", page: "/present?panel=cost",
    steps: [
      { label: "Show cost assumptions", note: "Check the estimate against the €10k limit." },
      { label: "Approve internally", click: "Approve internally", note: "The cost panel records internal approval." },
    ],
  },
  {
    n: 5, name: "Stop losing money", ask: "Bill the work already done", problem: "484 unbilled visits · €119,710.15 to check", page: "/team/employee/emp_billing_01",
    steps: [
      { label: "Show the Billing chaser", note: "The Billing chaser flags finished visits without invoices." },
      { label: "Unbilled visits", click: "Unbilled visits", note: "The wiki opens the evidence for unbilled work." },
      { label: "Check the first visit", route: "/billing/check", click: "Was this billed?", note: "The Billing chaser answers for the first job." },
    ],
  },
];

export type StageState = {
  piece: number; mode: "scene" | "live"; lapse: number; hire: number; rev: number;
  demo: number; step: number; at: number;
};
export const EMPTY: StageState = { piece: 0, mode: "scene", lapse: 0, hire: 0, rev: 0, demo: 0, step: 0, at: 0 };
export const ACTIONS = ["next", "toggle", "lapse", "hire", "reset", "case", "step", "again"] as const;
export type StageAction = typeof ACTIONS[number];
