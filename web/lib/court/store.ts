// Store handle for court routes. The integrator calls setCourtStore() with the shared
// store from web/lib/store. Until then, an in-memory store keeps the routes working.

import type { Store } from "../contract";
import { getStore } from "../store";
import { decideCost, type CostAssumption, type CostDecision } from "./cost";

export function memoryStore(): Store {
  const kv = new Map<string, unknown>();
  const lists = new Map<string, unknown[]>();
  return {
    async get<T>(k: string) { return (kv.has(k) ? (kv.get(k) as T) : null); },
    async set<T>(k: string, v: T) { kv.set(k, v); },
    async setIfAbsent<T>(k: string, v: T) { if (kv.has(k)) return false; kv.set(k, v); return true; },
    async push<T>(l: string, v: T) { const a = lists.get(l) ?? []; a.push(v); lists.set(l, a); },
    async range<T>(l: string, s: number, e: number) {
      const a = (lists.get(l) ?? []) as T[];
      return a.slice(s, e < 0 ? a.length + e + 1 : e + 1);
    },
    async incrBy(k: string, by: number) { const n = ((kv.get(k) as number) ?? 0) + by; kv.set(k, n); return n; },
  };
}

let current: Store | null = null;
export function setCourtStore(s: Store | null) { current = s; }
/** The shared foundation store unless a test injects one. */
export function getCourtStore(): Store { return current ?? getStore(); }

const roundKey = (deck: string) => `court:cost_round:${deck}`;
async function costDecisionKey(store: Store, deck: string) {
  const round = (await store.get<number>(roundKey(deck))) ?? 0;
  return `court:cost_decision:${deck}:${round}`;
}

/**
 * Record one approve/escalate decision per deck. A repeat is a no-op and returns the
 * first decision. A decision never writes a ledger event: it is not money.
 */
export async function recordCostDecision(
  store: Store, cost: CostAssumption, action: "approve" | "escalate", deck = "main",
): Promise<{ decision: CostDecision; first: boolean }> {
  const decision = decideCost(cost, action); // throws if approve is not allowed
  const key = await costDecisionKey(store, deck);
  const first = await store.setIfAbsent(key, decision);
  const stored = (await store.get<CostDecision>(key))!;
  return { decision: stored, first };
}

export async function getCostDecision(store: Store, deck = "main"): Promise<CostDecision | null> {
  return store.get<CostDecision>(await costDecisionKey(store, deck));
}

/** Start a new rehearsal round. Old decisions stay in the store, untouched. */
export async function resetCostDecision(store: Store, deck = "main") {
  await store.incrBy(roundKey(deck), 1);
}
