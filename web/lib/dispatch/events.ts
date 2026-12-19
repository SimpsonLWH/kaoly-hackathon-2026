// Store keys and write helpers shared by Parts and Dispatch.
// Every effectful write is guarded by setIfAbsent so a repeat is a no-op.
import type { FeedEvent, Handoff, Store } from "../contract";

export const PARTS_ID = "emp_parts_01";
export const DISPATCH_ID = "emp_dispatch_01";
export const TOM_ID = "emp_tom_01";

/** Store keys. Integrator: align with the foundation store conventions if they differ. */
export const K = {
  feed: "feed", // list<FeedEvent> (shared + per-session events; filter on session_id)
  feedEvent: (id: string) => `feed_event:${id}`,
  employee: (id: string) => `employee:${id}`,
  hire: (employeeId: string, sessionId: string | null) => `hire:${sessionId ?? "shared"}:${employeeId}`,
  hires: "hires", // list<Hire>
  handoff: (id: string) => `handoff:${id}`,
  handoffQueue: (to: string) => `handoffs:${to}`, // list<string> of handoff ids
  handoffClaim: (id: string) => `handoff_claim:${id}`,
  calendar: (id: string) => `calendar:${id}`,
  calendarList: "calendar", // list<CalendarRecord>
} as const;

/** Append a feed event once. Returns false if an event with the same id already exists. */
export async function appendFeedOnce(store: Store, ev: FeedEvent): Promise<boolean> {
  const won = await store.setIfAbsent(K.feedEvent(ev.id), ev);
  if (won) await store.push(K.feed, ev);
  return won;
}

/** Persist a handoff and queue it for its recipient, once per handoff id. */
export async function emitHandoff(store: Store, h: Handoff): Promise<{ handoff: Handoff; created: boolean }> {
  const created = await store.setIfAbsent(K.handoff(h.id), h);
  if (!created) return { handoff: (await store.get<Handoff>(K.handoff(h.id)))!, created };
  await store.push(K.handoffQueue(h.to), h.id);
  return { handoff: h, created };
}

export async function listHandoffs(store: Store, to: string): Promise<Handoff[]> {
  const ids = await store.range<string>(K.handoffQueue(to), 0, -1);
  const out: Handoff[] = [];
  for (const id of ids) {
    const h = await store.get<Handoff>(K.handoff(id));
    if (h) out.push(h);
  }
  return out;
}
