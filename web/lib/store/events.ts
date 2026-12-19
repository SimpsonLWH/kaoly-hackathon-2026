/** Helpers every worker uses to write effects through the Store. All effect writes are idempotent. */
import { labelSimulated, type ApprovalItem, type FeedEvent, type LedgerCategory, type LedgerEvent, type Store } from "../contract";
import { K } from "./keys";

/** Run `fn` at most once per key across all instances (uses setIfAbsent). Returns true if it ran. */
export async function once(store: Store, key: string, fn: () => Promise<void>): Promise<boolean> {
  const won = await store.setIfAbsent(K.once(key), { at: new Date().toISOString() });
  if (won) await fn();
  return won;
}

/** Append a feed event once (keyed by event id). session_id null = public feed. */
export async function appendFeed(store: Store, input: FeedEvent): Promise<boolean> {
  const ev = labelSimulated(input);
  return once(store, `feed:${ev.id}`, () =>
    store.push(ev.session_id ? K.feedSession(ev.session_id) : K.feedPublic, ev),
  );
}

/** Public events plus this session's events, newest first. */
export async function readFeed(store: Store, sessionId: string | null, limit = 200): Promise<FeedEvent[]> {
  const pub = await store.range<FeedEvent>(K.feedPublic, -limit, -1);
  const mine = sessionId ? await store.range<FeedEvent>(K.feedSession(sessionId), -limit, -1) : [];
  return [...pub, ...mine].sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, limit);
}

/** Add an approval once. The item body lives at approval:<id>; lists hold ids. */
export async function addApproval(store: Store, item: ApprovalItem): Promise<boolean> {
  const won = await store.setIfAbsent(K.approval(item.id), item);
  if (won) await store.push(item.session_id ? K.approvalsSession(item.session_id) : K.approvals, item.id);
  return won;
}

export async function readApprovals(store: Store, sessionId: string | null): Promise<ApprovalItem[]> {
  const ids = [
    ...(await store.range<string>(K.approvals, 0, -1)),
    ...(sessionId ? await store.range<string>(K.approvalsSession(sessionId), 0, -1) : []),
  ];
  const items = await Promise.all([...new Set(ids)].map((id) => store.get<ApprovalItem>(K.approval(id))));
  return items.filter((x): x is ApprovalItem => x !== null);
}

/**
 * Decide a pending approval exactly once. Returns the updated item, or null if missing,
 * already decided, or owned by another session.
 */
export async function decideApproval(
  store: Store, id: string, decision: "approved" | "rejected", sessionId: string | null,
): Promise<ApprovalItem | null> {
  const item = await store.get<ApprovalItem>(K.approval(id));
  if (!item || item.state !== "pending") return null;
  if (item.session_id && item.session_id !== sessionId) return null;
  const won = await store.setIfAbsent(K.once(`approval-decision:${id}`), { decision, at: new Date().toISOString() });
  if (!won) return null;
  const next: ApprovalItem = { ...item, state: decision };
  await store.set(K.approval(id), next);
  return next;
}

export const LEDGER_CATEGORIES: LedgerCategory[] = ["pipeline", "billable_candidate", "overdue_cash", "scenario"];

/** Record a ledger event; a repeat with the same idempotency_key is a no-op. */
export async function recordLedger(store: Store, ev: LedgerEvent): Promise<boolean> {
  return once(store, `ledger:${ev.idempotency_key}`, async () => {
    await store.push(K.ledger, ev);
    await store.incrBy(K.counter(ev.category), ev.amount_cents);
    if (ev.session_id) await store.incrBy(K.counterSession(ev.session_id, ev.category), ev.amount_cents);
  });
}

export type CounterTotals = Record<LedgerCategory, number>;

/** Totals in cents: shared (session_id null + all sessions) and this session only. */
export async function readCounters(store: Store, sessionId: string | null): Promise<{ all: CounterTotals; session: CounterTotals | null }> {
  const all = {} as CounterTotals;
  const session = sessionId ? ({} as CounterTotals) : null;
  for (const c of LEDGER_CATEGORIES) {
    all[c] = (await store.get<number>(K.counter(c))) ?? 0;
    if (session && sessionId) session[c] = (await store.get<number>(K.counterSession(sessionId, c))) ?? 0;
  }
  return { all, session };
}
