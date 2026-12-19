// Approve / reject billing items against the shared Store. Every effect is idempotent:
// a repeat approve re-checks the same keys and writes nothing new.
import type { ApprovalItem, FeedEvent, Handoff, LedgerEvent, Mode, SourceRef, Store } from "../contract";
import type { BillingAnalysis } from "./detect";
import { K as SK } from "../store/keys";
import { appendFeed, once, recordLedger } from "../store/events";
import { BILLING_OWNER, TOM, findRow, rowToItem, type BillingRow, type Trace } from "./items";

export const KEYS = {
  // Decisions are per visitor session: one visitor's approve never changes another visitor's card.
  decision: (sid: string, rowId: string) => `billing:decision:${sid}:${rowId}`,
  ledgerIdem: (k: string) => `billing:ledger:${k}`, // copy of the ledger event body, for read-back
  ledgerTotal: (cat: string) => SK.counter(cat), // global counter (foundation recordLedger)
  handoff: (id: string) => `handoff:${id}`,
  LEDGER: SK.ledger,
  FEED_PUBLIC: SK.feedPublic,
  feedSession: SK.feedSession,
  HANDOFFS: "handoffs",
  handoffsTo: (emp: string) => `handoffs:to:${emp}`,
} as const;

export interface Decision { state: "approved" | "rejected"; ts: string; session_id: string | null; reason?: string }

export interface ActionResult {
  ok: boolean;
  status: 200 | 401 | 404 | 409;
  error?: string;
  already?: boolean; // true when this call changed nothing because the decision already existed
  item?: ApprovalItem;
  ledger_event?: LedgerEvent | null;
  ledger_written?: boolean;
  handoff?: Handoff | null;
  cash_collected_cents: 0; // never counted as cash collected
}

export async function recordLedgerOnce(store: Store, ev: LedgerEvent): Promise<boolean> {
  const won = await recordLedger(store, ev);
  if (won) await store.set(KEYS.ledgerIdem(ev.idempotency_key), ev);
  return won;
}

async function emitOnce(store: Store, ev: FeedEvent): Promise<void> {
  await appendFeed(store, ev);
}

export function cashRiskNote(a: BillingAnalysis, client: string) {
  const od = a.overdue.filter((o) => o.client === client);
  const bc = a.candidates.filter((c) => c.client === client);
  const sources: SourceRef[] = [...od.slice(0, 10).map((o) => o.evidence[0]), ...bc.slice(0, 10).map((c) => c.evidence[0])];
  return {
    client,
    snapshot_date: a.snapshot_date,
    overdue_invoices: od.length,
    overdue_ttc_cents: od.reduce((s, o) => s + o.ttc_cents, 0),
    oldest_overdue_days: od.reduce((m, o) => Math.max(m, o.days_overdue), 0),
    candidate_unbilled_visits: bc.length,
    candidate_unbilled_ht_cents: bc.reduce((s, c) => s + c.amount_cents, 0),
    caveat: "Overdue is already billed (incl. VAT). Candidate unbilled is a rate-grid estimate (HT) for review. Neither is cash collected.",
    sources,
  };
}

function feed(row: BillingRow, kind: FeedEvent["kind"], label: string, ts: string, session: string, simulated: boolean, mode: Mode, extra: Partial<FeedEvent["ref"]> = {}, to: string[] = []): FeedEvent {
  return {
    id: `evt_billing_${kind}_${session}_${row.id}`, ts, actor: BILLING_OWNER, to, kind, label,
    ref: { customer_id: row.client, item_id: `appr_${row.id}`, ...extra },
    simulated, mode, correlation_id: `billing:${row.id}`, session_id: session, sources: row.evidence,
  };
}

async function applyApprovalEffects(store: Store, a: BillingAnalysis, row: BillingRow, d: Decision & { session_id: string }) {
  const item = { ...rowToItem(row), state: "approved" as const, session_id: d.session_id };
  const isDraft = row.category === "candidate_unbilled";
  const ev: LedgerEvent = {
    id: `led_billing_${row.id}`,
    idempotency_key: `billing:approve:${row.id}`,
    category: isDraft ? "billable_candidate" : "overdue_cash",
    amount_cents: isDraft ? row.amount_cents : row.ttc_cents,
    label: isDraft ? `Candidate invoice prepared for visit ${row.visit_id} (estimate, not cash)` : `Reminder prepared for overdue invoice ${row.invoice_id} (estimate, not cash)`,
    ts: d.ts,
    session_id: null, // shared aggregate: one event per item, whoever approves first
  };
  // The global counter moves once per item (bounded by the item count), never once per visitor.
  const written = await recordLedgerOnce(store, ev);
  // This visitor's own view counts the item once for this session.
  await once(store, `billing:session-ledger:${d.session_id}:${row.id}`, async () => {
    await store.incrBy(SK.counterSession(d.session_id, ev.category), ev.amount_cents);
  });
  await emitOnce(store, feed(row, "approved", `Operator approved ${item.title}`, d.ts, d.session_id, false, "live_on_synthetic_data"));
  await emitOnce(store, feed(row, isDraft ? "invoice_drafted" : "reminder_drafted",
    isDraft ? `Invoice draft saved for finance for ${row.visit_id}; nothing issued` : `Reminder draft saved for finance for ${row.invoice_id}; nothing sent`,
    d.ts, d.session_id, true, "sandbox"));

  const hoId = `ho_billing_${row.id}`;
  const handoff: Handoff = {
    id: hoId, from: BILLING_OWNER, to: TOM, correlation_id: `billing:${row.id}`, kind: "cash_risk_note",
    payload: { item_id: item.id, ...cashRiskNote(a, row.client) }, created_at: d.ts, consumed_at: null, session_id: d.session_id,
  };
  if (await store.setIfAbsent(KEYS.handoff(hoId), handoff)) {
    await store.push(KEYS.HANDOFFS, hoId);
    await store.push(KEYS.handoffsTo(TOM), hoId);
  }
  await emitOnce(store, feed(row, "handoff", `Billing sent Tom a cash-risk note for client ${row.client}`, d.ts, d.session_id, false, "live_on_synthetic_data", { handoff_id: hoId }, [TOM]));
  const stored = await store.get<LedgerEvent>(KEYS.ledgerIdem(ev.idempotency_key));
  return { item, ledger_event: stored, ledger_written: written, handoff: await store.get<Handoff>(KEYS.handoff(hoId)) };
}

const NO_SESSION: ActionResult = { ok: false, status: 401, error: "no_session", cash_collected_cents: 0 };

export async function approve(store: Store, a: BillingAnalysis, id: string, opts: { session_id?: string | null; now?: string } = {}): Promise<ActionResult> {
  const row = findRow(a, id);
  if (!row) return { ok: false, status: 404, error: "not_found", cash_collected_cents: 0 };
  const sid = opts.session_id;
  if (!sid) return NO_SESSION;
  const d = { state: "approved" as const, ts: opts.now ?? new Date().toISOString(), session_id: sid };
  const won = await store.setIfAbsent(KEYS.decision(sid, row.id), d);
  const current = won ? d : { ...(await store.get<Decision>(KEYS.decision(sid, row.id)))!, session_id: sid };
  if (current.state === "rejected") return { ok: false, status: 409, error: "already_rejected", item: { ...rowToItem(row), state: "rejected" }, cash_collected_cents: 0 };
  // Re-run effects with the first decision: each is idempotent, so a crash mid-way is safe to retry.
  const fx = await applyApprovalEffects(store, a, row, current);
  return { ok: true, status: 200, already: !won, ...fx, cash_collected_cents: 0 };
}

export async function reject(store: Store, a: BillingAnalysis, id: string, opts: { session_id?: string | null; now?: string; reason?: string } = {}): Promise<ActionResult> {
  const row = findRow(a, id);
  if (!row) return { ok: false, status: 404, error: "not_found", cash_collected_cents: 0 };
  const sid = opts.session_id;
  if (!sid) return NO_SESSION;
  const d: Decision = { state: "rejected", ts: opts.now ?? new Date().toISOString(), session_id: sid, reason: opts.reason?.slice(0, 500) };
  const won = await store.setIfAbsent(KEYS.decision(sid, row.id), d);
  const current = won ? d : (await store.get<Decision>(KEYS.decision(sid, row.id)))!;
  if (current.state === "approved") return { ok: false, status: 409, error: "already_approved", item: { ...rowToItem(row), state: "approved" }, cash_collected_cents: 0 };
  const item = { ...rowToItem(row), state: "rejected" as const, session_id: sid };
  await emitOnce(store, feed(row, "rejected", `Operator rejected ${item.title}${current.reason ? `: ${current.reason}` : ""}`, current.ts, sid, false, "live_on_synthetic_data"));
  return { ok: true, status: 200, already: !won, item, ledger_event: null, ledger_written: false, handoff: null, cash_collected_cents: 0 };
}

/** Items for the approval surface, with this session's decision merged in. No session: all pending. */
export async function listItems(store: Store, a: BillingAnalysis, opts: { category?: "candidate_unbilled" | "billed_overdue"; limit?: number; offset?: number; session_id?: string | null } = {}) {
  const limit = Math.min(Math.max(opts.limit ?? 25, 1), 200);
  const off = Math.max(opts.offset ?? 0, 0);
  const rows: BillingRow[] = opts.category === "billed_overdue" ? a.overdue : a.candidates;
  const page = rows.slice(off, off + limit);
  const out = [];
  for (const r of page) {
    const dec = opts.session_id ? await store.get<Decision>(KEYS.decision(opts.session_id, r.id)) : null;
    out.push({ item: { ...rowToItem(r), state: dec?.state ?? "pending" }, row: r });
  }
  return { total: rows.length, offset: off, limit, items: out };
}

/** Global totals (distinct items, once each), plus this session's own totals when a session is given. */
export interface LedgerTotals { billable_candidate: number; overdue_cash: number; cash_collected_cents: number; session?: Record<string, number> }
export async function ledgerTotals(store: Store, sessionId: string | null = null): Promise<LedgerTotals> {
  const cats = ["billable_candidate", "overdue_cash"] as const;
  const totals = { billable_candidate: 0, overdue_cash: 0 };
  for (const c of cats) totals[c] = (await store.get<number>(KEYS.ledgerTotal(c))) ?? 0;
  if (!sessionId) return { ...totals, cash_collected_cents: 0 };
  const mine: Record<string, number> = {};
  for (const c of cats) mine[c] = (await store.get<number>(SK.counterSession(sessionId, c))) ?? 0;
  return { ...totals, session: mine, cash_collected_cents: 0 };
}

/** visit -> contract -> invoice trace for one visit, invoice or item id. */
export function trace(a: BillingAnalysis, n: import("./rows").Normalized, id: string): Trace {
  const key = id.replace(/^appr_/, "").replace(/^(bc|od)_/, "");
  const row = findRow(a, id) ?? undefined;
  const inv0 = n.invoices.find((i) => i.id === key);
  const visitId = inv0?.visit_ref ?? key;
  const visit = n.visits.find((v) => v.id === visitId);
  const invoiceRows = n.invoices.filter((i) => i.id === key || (visit && i.visit_ref === visit.id));
  const offset = a.offsets.find((o) => o.visit_id === key || o.invoice_id === key);
  const contractId = row?.category === "candidate_unbilled" ? row.coverage.contract_id
    : visit?.equipment_id ? n.equipment.get(visit.equipment_id)?.contract_id ?? visit.contract_id : visit?.contract_id ?? invoiceRows[0]?.contract_id ?? null;
  const contract = contractId ? { file: "contrats/contrats_maintenance.csv", key: contractId } : null;
  const invoices = [...invoiceRows.map((i) => i.source), ...(offset ? [offset.sources[1]] : [])];
  let status: Trace["status"] = "unknown";
  let explanation = "No visit or invoice with this id.";
  if (row?.category === "candidate_unbilled") { status = "candidate_unbilled"; explanation = row.why; }
  else if (row?.category === "billed_overdue") { status = "billed_overdue"; explanation = row.why; }
  else if (offset) { status = "offset"; explanation = offset.reason; }
  else if (visit && invoiceRows.length) { status = "billed"; explanation = `Visit ${visit.id} is referenced by ${invoiceRows.map((i) => i.id).join(", ")}.`; }
  else if (visit) { status = "not_billable"; explanation = `Visit ${visit.id} has nothing billable under its coverage, or it was not completed.`; }
  else if (invoiceRows.length) { status = "billed"; explanation = `Invoice ${invoiceRows[0].id} exists and is not overdue at the export date.`; }
  return { id, status, visit: visit?.source ?? null, contract, invoices, explanation, row, offset };
}
