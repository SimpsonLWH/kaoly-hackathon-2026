// One approval queue over every AI employee: Tom's quotes (stored items) and the billing
// chaser's items (computed from data, decision state in the store). Server only.
import type { ApprovalItem, Quote } from "../contract";
import { getStore } from "../store";
import { readApprovals } from "../store/events";
import { getBillingAnalysis } from "../billing/load";
import { approve as billingApprove, listItems, reject as billingReject } from "../billing/service";
import { approve as tomApprove, reject as tomReject, keys as tomKeys } from "../tom/machine";
import { getTomDeps } from "../tom/server";
import { runDispatch } from "../dispatch/run";
import { approvePlan } from "../askhire/service";

export interface QueueOptions { billingLimit?: number; overdueLimit?: number; state?: string | null }

export async function listQueue(sid: string | null, o: QueueOptions = {}): Promise<ApprovalItem[]> {
  const store = getStore();
  const stored = await readApprovals(store, sid);
  const a = getBillingAnalysis();
  const cand = await listItems(store, a, { category: "candidate_unbilled", limit: o.billingLimit ?? 10, session_id: sid });
  const over = await listItems(store, a, { category: "billed_overdue", limit: o.overdueLimit ?? 5, session_id: sid });
  let items = [...stored, ...cand.items.map((x) => x.item as ApprovalItem), ...over.items.map((x) => x.item as ApprovalItem)];
  if (o.state) items = items.filter((i) => i.state === o.state);
  return items;
}

export type DecideResult = { status: number; body: Record<string, unknown> };

/** Route a decision to the employee that owns the item. Every path is idempotent. */
export async function decide(id: string, action: "approve" | "reject", sid: string | null, reason = ""): Promise<DecideResult> {
  const store = getStore();
  const stored = await store.get<ApprovalItem>(`approval:${id}`);
  if (stored?.kind === "quote" && stored.ref.quote_id) {
    if (stored.session_id && stored.session_id !== sid) return { status: 404, body: { ok: false, error: "not found" } };
    const q = await store.get<Quote>(tomKeys.quote(stored.ref.quote_id));
    if (!q) return { status: 404, body: { ok: false, error: "quote not found" } };
    const deps = getTomDeps();
    const r = action === "approve" ? await tomApprove(deps, q.case_id, "visitor") : await tomReject(deps, q.case_id, "visitor", reason);
    return { status: r.status, body: r as unknown as Record<string, unknown> };
  }
  if (stored?.kind === "plan") {
    const item = await approvePlan(store, id, action);
    return item ? { status: 200, body: { ok: true, item } } : { status: 404, body: { ok: false, error: "not found" } };
  }
  const a = getBillingAnalysis();
  const r = action === "approve"
    ? await billingApprove(store, a, id, { session_id: sid })
    : await billingReject(store, a, id, { session_id: sid, reason });
  return { status: r.status, body: r as unknown as Record<string, unknown> };
}

export { runDispatch };
