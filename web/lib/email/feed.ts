// Feed events for the email rail. Labels never contain addresses, names or body text.
import type { FeedEvent, FeedKind, Store } from "../contract";

export const TOM_ID = "emp_tom_01";
export const FEED_LIST = "feed:events";

export function emailEvent(args: {
  kind: FeedKind;
  label: string;
  case_id: string;
  session_id: string | null;
  correlation_id: string;
  simulated: boolean;
  ts?: string;
  actor?: string;
  to?: string[];
  id?: string;
}): FeedEvent {
  return {
    id: args.id ?? `evt_email_${crypto.randomUUID()}`,
    ts: args.ts ?? new Date().toISOString(),
    actor: args.actor ?? TOM_ID,
    to: args.to ?? [],
    kind: args.kind,
    label: args.label,
    ref: { case_id: args.case_id },
    simulated: args.simulated,
    mode: args.simulated ? "sandbox" : "live_email",
    correlation_id: args.correlation_id,
    session_id: args.session_id,
  };
}

export type Emit = (event: FeedEvent) => Promise<void>;

/** Default emitter: append to the shared feed list. The integrator can swap in the foundation feed writer. */
export function storeEmitter(store: Store, list = FEED_LIST): Emit {
  return (event) => store.push(list, event);
}
