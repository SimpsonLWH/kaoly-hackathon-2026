import { useSyncExternalStore } from "react";

// What each AI employee is doing right now, from real state only: a request to the API for it is in flight, a quote is in a
// state the server reports, an approval it owns is pending, or it was just approved. The faces read this; nothing here
// starts an action, so a face never shows work that did not happen.

export type FaceKey = "tom" | "billing" | "dispatch" | "parts";
export type Mood = "idle" | "working" | "waiting" | "happy" | "talking" | "listening";

const BY_ID: Record<string, FaceKey> = {
  emp_tom_01: "tom",
  emp_billing_01: "billing",
  emp_dispatch_01: "dispatch",
  emp_parts_01: "parts",
};
const BY_NAME: Record<string, FaceKey> = {
  tom: "tom",
  "billing chaser": "billing",
  dispatch: "dispatch",
  "parts coordinator": "parts",
};

/** The face for an employee id or name; null for a person. */
export function faceKeyOf(idOrName: string | null | undefined): FaceKey | null {
  if (!idOrName) return null;
  return BY_ID[idOrName] ?? BY_NAME[idOrName.trim().toLowerCase().replace(/,.*$/, "")] ?? null;
}

/** The employee who wrote a case message, from its "**From to To**" head; Tom when there is none. */
export function faceKeyOfText(text: string | undefined): FaceKey {
  const m = text?.match(/^\*\*(.+?) to /);
  return faceKeyOf(m?.[1]) ?? "tom";
}

const HAPPY_MS = 3000;
const WORKING_QUOTE = new Set(["new", "triaging"]);
const WAITING_QUOTE = new Set(["ready_for_review", "blocked_chasing"]);
const DONE_QUOTE = new Set(["approved", "sent", "accepted"]);

const inflight: Record<FaceKey, number> = { tom: 0, billing: 0, dispatch: 0, parts: 0 };
const happyUntil: Record<FaceKey, number> = { tom: 0, billing: 0, dispatch: 0, parts: 0 };
const talking: Record<FaceKey, boolean> = { tom: false, billing: false, dispatch: false, parts: false };
const listening: Record<FaceKey, boolean> = { tom: false, billing: false, dispatch: false, parts: false };
const quotes = new Map<string, string>();
const faceKeys: FaceKey[] = ["tom", "billing", "dispatch", "parts"];
let pendingCounts: Record<FaceKey, number> = { tom: 0, billing: 0, dispatch: 0, parts: 0 };
let pendingKinds: Record<FaceKey, string | null> = { tom: null, billing: null, dispatch: null, parts: null };

const listeners = new Set<() => void>();
function changed(): void {
  for (const l of listeners) l();
}
function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function cheer(key: FaceKey): void {
  happyUntil[key] = Date.now() + HAPPY_MS;
  changed();
  setTimeout(changed, HAPPY_MS + 50);
}

/** Marks `key` working until `p` settles. Answers `p` unchanged. */
export function track<T>(key: FaceKey | null, p: Promise<T>): Promise<T> {
  if (!key) return p;
  inflight[key] += 1;
  changed();
  const done = () => {
    inflight[key] = Math.max(0, inflight[key] - 1);
    changed();
  };
  p.then(done, done);
  return p;
}

/** A write the server confirmed, such as an approval: the owner is happy for a moment. */
export function confirmed(key: FaceKey | null): void {
  if (key) cheer(key);
}

/** A case's quote state as the API reported it. A move into approved (Tom) or booked (Dispatch) cheers once. */
export function noteQuote(caseId: string, state: string | null | undefined): void {
  if (!state) return;
  const prior = quotes.get(caseId);
  quotes.set(caseId, state);
  if (prior === state) return;
  if (prior !== undefined && DONE_QUOTE.has(state) && !DONE_QUOTE.has(prior)) cheer("tom");
  else if (prior !== undefined && state === "booked") cheer("dispatch");
  else changed();
}

/** The owners and kinds of pending approvals, as the API listed them. */
export function notePending(approvals: readonly { owner: string; kind?: string }[]): void {
  const nextCounts: Record<FaceKey, number> = { tom: 0, billing: 0, dispatch: 0, parts: 0 };
  const kindsByOwner: Record<FaceKey, Set<string>> = {
    tom: new Set(),
    billing: new Set(),
    dispatch: new Set(),
    parts: new Set(),
  };
  for (const approval of approvals) {
    const key = faceKeyOf(approval.owner);
    if (!key) continue;
    nextCounts[key] += 1;
    kindsByOwner[key].add(approval.kind ?? "");
  }
  const onlyKind = (kinds: Set<string>): string | null => (kinds.size === 1 ? [...kinds][0] ?? null : null);
  const nextKinds: Record<FaceKey, string | null> = {
    tom: onlyKind(kindsByOwner.tom),
    billing: onlyKind(kindsByOwner.billing),
    dispatch: onlyKind(kindsByOwner.dispatch),
    parts: onlyKind(kindsByOwner.parts),
  };
  if (faceKeys.every((key) => nextCounts[key] === pendingCounts[key] && nextKinds[key] === pendingKinds[key])) return;
  pendingCounts = nextCounts;
  pendingKinds = nextKinds;
  changed();
}

/** Whether `key` is speaking in a live voice conversation. */
export function setTalking(key: FaceKey, on: boolean): void {
  if (talking[key] === on) return;
  talking[key] = on;
  changed();
}

/** Whether `key` is listening to the person in a live voice conversation. */
export function setListening(key: FaceKey, on: boolean): void {
  if (listening[key] === on) return;
  listening[key] = on;
  changed();
}

export function moodOf(key: FaceKey): Mood {
  if (talking[key]) return "talking";
  if (inflight[key] > 0) return "working";
  if (listening[key]) return "listening";
  const states = [...quotes.values()];
  if (inflight[key] > 0 || (key === "tom" && states.some((s) => WORKING_QUOTE.has(s)))) return "working";
  if (happyUntil[key] > Date.now()) return "happy";
  if (pendingCounts[key] > 0 || (key === "tom" && states.some((s) => WAITING_QUOTE.has(s)))) return "waiting";
  return "idle";
}

export function useMood(key: FaceKey): Mood {
  return useSyncExternalStore(
    subscribe,
    () => moodOf(key),
    () => "idle",
  );
}

export function usePendingCount(key: FaceKey): number {
  return useSyncExternalStore(
    subscribe,
    () => pendingCounts[key],
    () => 0,
  );
}

export function usePendingKind(key: FaceKey): string | null {
  return useSyncExternalStore(
    subscribe,
    () => pendingKinds[key],
    () => null,
  );
}
