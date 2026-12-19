// The court sequence (brief section 6). Theatrical staging of the observation period,
// not real production history. Each beat opens a working part of the app.

import type { FactId } from "./evidence";
import { QUOTES, type MemoQuote } from "./quotes";

export interface OpenTarget {
  route: string; // app route the beat opens
  method: "GET" | "POST";
  label: string;
}

export type StepKind = "opening" | "time_lapse" | "beat" | "verdict" | "closing";

export interface CourtStep {
  id: string;
  kind: StepKind;
  beat?: 1 | 2 | 3 | 4 | 5;
  title: string;
  claim: string;
  quotes: MemoQuote[];
  facts: FactId[];
  opens: OpenTarget[];
  labels: string[]; // honest labels shown on screen
  cast?: string[]; // AI roles revealed on this step
}

export const VERDICT_LINE =
  "The plan was due 30 June 2027. In this scenario, Brévane submits it six months early, and the workflows are already running in Kaoly.";

export const PITCH_LINE = "Brévane can't hire anyone, so it hires software.";

export const CLOSING_LINE =
  "Brévane can't hire anyone, so it hires software. Kaoly finds the job the company keeps dropping. The company hires that capability, without asking the humans to adopt another app.";

const STAGING = "Theatrical staging of the observation period. Not real production history.";

export const COURT_STEPS: CourtStep[] = [
  {
    id: "opening", kind: "opening",
    title: "Rejected options and the written brief",
    claim: "Hiring is denied. The CEO asks what can change in January without hiring.",
    quotes: [QUOTES.hiring_denied, QUOTES.otherwise_reorg, QUOTES.brief_january, QUOTES.brief_ai_absorb],
    facts: [],
    opens: [{ route: "/team", method: "GET", label: "Org chart (today)" }],
    labels: [STAGING],
  },
  {
    id: "time_lapse", kind: "time_lapse",
    title: "Fast-forward into the observation period",
    claim: "The observation period is six months and renewable. The plan is due before 30 June 2027.",
    quotes: [QUOTES.observation_period, QUOTES.plan_deadline],
    facts: [],
    opens: [],
    labels: [STAGING],
  },
  {
    id: "beat1_break_even", kind: "beat", beat: 1,
    title: "Return to break-even",
    claim: "Target: roughly €1M better net result per year. The ledger shows the basis and the caveats, kept apart from the target.",
    quotes: [QUOTES.break_even_1m],
    facts: ["scenario_1_32m"],
    opens: [{ route: "/present?panel=ledger", method: "GET", label: "Evidence ledger" }],
    labels: [
      "Target row is the memo's goal, not an outcome.",
      "~€1.32M is accepted order value under an assumption. Not net income, profit or cash.",
      "Categories are not summed.",
    ],
  },
  {
    id: "beat2_cash", kind: "beat", beat: 2,
    title: "Cash as early as the first half",
    claim: "Tom handles a live request with two separate clocks. Billing finds a real candidate and drafts an invoice.",
    quotes: [QUOTES.cash_first_half, QUOTES.invoice_everything],
    facts: ["six_days", "within_2_days", "unbilled_63k"],
    opens: [
      { route: "/", method: "GET", label: "Home: ask Tom for a quote" },
      { route: "/job/thread_billing", method: "GET", label: "Billing chaser: unbilled visits and draft invoice" },
      { route: "/wiki/contradiction-quote-turnaround", method: "GET", label: "Quote speed: claim vs data" },
    ],
    labels: [
      "6 days is the historical median request-to-send, not acceptance time.",
      "17.3% of sent quotes (834 of 4,830) went out within 2 days.",
      "An invoice draft is not cash collected.",
    ],
    cast: ["Tom", "Billing chaser"],
  },
  {
    id: "beat3_no_hires", kind: "beat", beat: 3,
    title: "No hires, no replacements, no temps",
    claim: "Human headcount stays the same. The org chart adds software roles under human oversight.",
    quotes: [QUOTES.no_hiring, QUOTES.no_layoffs],
    facts: ["visits_547"],
    opens: [{ route: "/team", method: "GET", label: "Org chart" }],
    labels: [
      "Current people and headcount unchanged.",
      "No claim that software is legally exempt from the hiring rule.",
      "Humans approve every outbound action.",
    ],
    cast: ["Tom", "Billing chaser", "Parts", "Dispatch"],
  },
  {
    id: "beat4_investment", kind: "beat", beat: 4,
    title: "No investment above €10k without approval",
    claim: "Cost assumptions are shown in full. Total exposure decides approve or escalate.",
    quotes: [QUOTES.no_investment_10k, QUOTES.approves_major],
    facts: [],
    opens: [{ route: "/present?panel=cost", method: "GET", label: "Cost assumptions" }],
    labels: [
      "€250 a month per software subscription. €9,000 a year for three.",
      "Fits under the scenario's €10k figure. Total exposure over the term, not a monthly figure.",
      "Spend is not split. No administrator or court approval is claimed.",
    ],
  },
  {
    id: "beat5_stop_losing", kind: "beat", beat: 5,
    title: "Stop losing the money we already earn",
    claim: "34 drafted quotes never sent, candidate unbilled work, already-billed overdue invoices, and the Parts hire with a real handoff.",
    quotes: [QUOTES.stop_losing, QUOTES.invoice_everything],
    facts: ["dv26_01439", "a_envoyer_34", "unbilled_63k", "overdue_1_94m", "parts_43_15"],
    opens: [
      { route: "/job/thread_billing", method: "GET", label: "Billing chaser" },
      { route: "/job/thread_dispatch", method: "GET", label: "Dispatch" },
      { route: "/wiki/contradiction-bill-everything", method: "GET", label: "Are all visits billed?" },
      { route: "/api/hire", method: "POST", label: "Hire Parts (handoff)" },
    ],
    labels: [
      "The CEO's instruction, not a judicial order.",
      "Never-sent drafts are face value, not cash. Unbilled candidates and billed overdue amounts are separate. No double count.",
      "Trial changes. Production needs validation first.",
    ],
    cast: ["Parts", "Dispatch"],
  },
  {
    id: "verdict", kind: "verdict",
    title: "Verdict",
    claim: VERDICT_LINE,
    quotes: [QUOTES.plan_deadline],
    facts: [],
    opens: [],
    labels: ["Scenario. The memo says submission before 30 June 2027. The observation period is six months, renewable."],
  },
  {
    id: "closing", kind: "closing",
    title: "Close",
    claim: CLOSING_LINE,
    quotes: [],
    facts: [],
    opens: [{ route: "/team", method: "GET", label: "Org chart" }],
    labels: [],
  },
];

export const BEATS = COURT_STEPS.filter((s) => s.kind === "beat");
