// Feed writer. Every event carries simulated and mode. Lists use Redis LRANGE semantics.
//   feed                    every event (server-side only; filter by session before showing)
//   feed:public             events with session_id null (shared, sanitized)
//   feed:session:<sid>      one visitor's events
//   feed:case:<case_id>     one case's events
import { labelSimulated, type FeedEvent, type Store } from "../contract";

export const TOM = "emp_tom_01";
export const DISPATCH = "emp_dispatch_01";

export const feedKeys = {
  all: "feed",
  public: "feed:public",
  session: (sid: string) => `feed:session:${sid}`,
  case: (id: string) => `feed:case:${id}`,
};

export type NewEvent = Omit<FeedEvent, "id" | "ts"> & { ts?: string };

export async function emit(store: Store, e: NewEvent, now: () => Date): Promise<FeedEvent> {
  const ev: FeedEvent = labelSimulated({ id: `evt_${crypto.randomUUID()}`, ts: e.ts ?? now().toISOString(), ...e } as FeedEvent);
  // Live email threads are the operator's stage cases: their events go to the shared feed, not a visitor session.
  if (ev.session_id?.startsWith("email")) ev.session_id = null;
  await store.push(feedKeys.all, ev);
  await store.push(ev.session_id ? feedKeys.session(ev.session_id) : feedKeys.public, ev);
  if (ev.ref.case_id) await store.push(feedKeys.case(ev.ref.case_id), ev);
  return ev;
}
