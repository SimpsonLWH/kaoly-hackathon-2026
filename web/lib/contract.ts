// Shared contract for every worker. Additive changes only. Money is integer cents.
export type Branch = "paris" | "lyon";
export type Mode = "live_email" | "live_on_synthetic_data" | "sandbox" | "historical_replay";

/** Sandbox and replay events never happened for real, so they always carry simulated: true. */
export function labelSimulated<T extends { mode: Mode; simulated: boolean }>(ev: T): T {
  return ev.mode === "sandbox" || ev.mode === "historical_replay" ? { ...ev, simulated: true } : ev;
}

/** Pointer to the raw row that backs a claim. */
export interface SourceRef {
  file: string; // path under data/, e.g. "commerce/devis.csv"
  key: string; // row key, e.g. "DV26-01439"
  note?: string;
}

export interface Employee {
  id: string; // "emp_tom_01" for AI; "human:paris:E111" / "human:lyon:ABC" for humans
  kind: "ai" | "human";
  name: string;
  role: string;
  branch?: Branch;
  source_id?: string; // matricule or initials from rh data
  manager_id?: string; // source_id of the human manager (rh/salaries.csv "manager")
  service?: string; // department ("Technique", "Finance", ...)
  site?: string; // "Gennevilliers" | "Vénissieux"
  status: "active" | "paused" | "not_hired";
  hired_at?: string;
  origin_story?: string;
  email?: string;
  stats?: { actions: number };
}

export interface Hire {
  type: "hire";
  ts: string;
  employee_id: string;
  trigger: { signal: string; evidence: Record<string, unknown>; sources: SourceRef[] };
  story: string;
}

export type FeedKind =
  | "request_received" | "record_created" | "data_consulted" | "missing_info" | "chase_sent"
  | "reply_attached" | "draft_ready" | "approved" | "rejected" | "sent" | "accepted" | "booked"
  | "invoice_drafted" | "reminder_drafted" | "handoff" | "hired" | "note";

export interface FeedEvent {
  id: string;
  ts: string;
  actor: string; // employee id
  to: string[]; // employee ids
  kind: FeedKind;
  label: string; // short plain English
  ref: { case_id?: string; quote_id?: string; customer_id?: string; handoff_id?: string; item_id?: string };
  simulated: boolean;
  mode: Mode;
  correlation_id: string;
  session_id: string | null; // null = shared/public event
  sources?: SourceRef[];
}

export type QuoteState =
  | "new" | "triaging" | "blocked_chasing" | "ready_for_review" | "approved" | "sent" | "accepted" | "booked" | "rejected";

export interface QuoteLine { label: string; qty: number; unit_cents: number; source: SourceRef | null; note?: string; /** Shown instead of the file label, e.g. "Original draft, 2 Oct 2026". */ source_label?: string }

export interface Quote {
  id: string;
  case_id: string;
  state: QuoteState;
  risk?: { score: number; model: "worktype_ranking" | "catboost"; computed_at: string };
  requested_at: string;
  ready_at?: string;
  sent_at?: string; // only on actual send; sandbox send sets sent_simulated=true
  sent_simulated?: boolean;
  value_cents: number; // HT
  vat_basis: "HT";
  lines: QuoteLine[];
  missing: { field: string; asked_of: string; answered_at: string | null; simulated_answer?: boolean }[];
  source: "live" | "replayed";
  pdf_url?: string;
}

export interface Case {
  id: string;
  session_id: string;
  origin: "bakery" | "email" | "manual";
  created_at: string;
  customer_label: string; // synthetic visitor label, never a data/ person
  quote_id?: string;
  thread_id?: string;
}

export interface Handoff {
  id: string;
  from: string;
  to: string;
  correlation_id: string;
  kind: "accepted_job" | "stock_candidate" | "cash_risk_note";
  payload: Record<string, unknown>;
  created_at: string;
  consumed_at: string | null;
  result_event_id?: string;
  session_id: string | null;
}

export type ApprovalKind = "quote" | "invoice_draft" | "reminder" | "plan";
export interface ApprovalItem {
  id: string;
  kind: ApprovalKind;
  title: string;
  owner: string; // employee id that prepared it
  amount_cents: number;
  evidence: SourceRef[];
  on_approve: string; // plain description of what actually happens
  state: "pending" | "approved" | "rejected";
  session_id: string | null;
  ref: { quote_id?: string; candidate_id?: string };
}

export type LedgerCategory = "pipeline" | "billable_candidate" | "overdue_cash" | "scenario";
export interface LedgerEvent {
  id: string;
  idempotency_key: string; // unique; second write with same key is a no-op
  category: LedgerCategory;
  amount_cents: number;
  label: string;
  ts: string;
  session_id: string | null;
}

export interface CalendarRecord {
  id: string;
  technician_id: string;
  /** The real day booked and shown in the UI. */
  date: string;
  /** The day in the 1-5 Dec 2026 planning snapshot used for the availability check. */
  planning_date?: string;
  slot: string;
  job_ref: string;
  simulated: true;
  mode: "sandbox";
  created_from_handoff: string;
}

/** Persistent store. All writes that cause effects go through `once` so a repeat is a no-op. */
export interface Store {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  /** Atomically set key only if absent. Returns true if this call won. */
  setIfAbsent<T>(key: string, value: T): Promise<boolean>;
  /** Append to a list. */
  push<T>(list: string, value: T): Promise<void>;
  range<T>(list: string, start: number, end: number): Promise<T[]>;
  incrBy(key: string, by: number): Promise<number>;
}
