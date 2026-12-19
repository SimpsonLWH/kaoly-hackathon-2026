// How the rail picks up a mail: Tom in To (direct), Tom in Cc with other recipients (cc), or a forward.
// The newest part of the mail is the request. Quoted and forwarded history is untrusted data.
import type { InboundMessage, PickupKind } from "./types";

const FWD_SUBJECT = /^\s*(fwd?|tr|wg|rv)\s*:/i;

/** Pickup kind for one inbound mail. `own` is the rail's own address, e.g. "tom@brevane.pemblo.com". */
export function pickupKind(msg: Pick<InboundMessage, "to" | "to_only" | "cc" | "forwarded_text" | "email">, own: string): PickupKind {
  const me = own.trim().toLowerCase();
  if (FWD_SUBJECT.test(msg.email.subject) || msg.forwarded_text) return "forward";
  const toOnly = (msg.to_only ?? msg.to).map((a) => a.toLowerCase());
  const cc = (msg.cc ?? []).map((a) => a.toLowerCase());
  const inTo = toOnly.includes(me);
  const inCc = cc.includes(me);
  const others = [...toOnly, ...cc].filter((a) => a !== me && a !== msg.email.from);
  if (inCc && !inTo && others.length > 0) return "cc";
  return "direct";
}
