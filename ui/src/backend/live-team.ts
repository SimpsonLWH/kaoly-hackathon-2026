// The Team area, live: the team's activity and logs from this visitor's feed (/api/feed), and hiring the parts
// coordinator (POST /api/hire). The registry lines sit in ./live.

import { simulatedTechnicianLabel } from "./feed-words";

type Args = Record<string, unknown>;
// biome-ignore lint/suspicious/noExplicitAny: API answers are read field by field.
type Any = any;

const PARTS_ID = "emp_parts_01";

async function get(path: string): Promise<Any> {
  const res = await fetch(path, { credentials: "include", headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

const NAMES: Record<string, string> = {
  emp_tom_01: "Tom",
  emp_billing_01: "Billing chaser",
  emp_dispatch_01: "Dispatch",
  emp_parts_01: "Parts coordinator",
  customer: "Customer",
};

async function namesOf(): Promise<Record<string, string>> {
  try {
    const list: Any[] = (await get("/api/employees")).employees ?? [];
    return { ...NAMES, ...Object.fromEntries(list.map((e) => [e.id, e.name])) };
  } catch {
    return NAMES;
  }
}

type FeedEvent = {
  id: string;
  ts: string;
  actor: string;
  to?: string[];
  kind: string;
  label: string;
  simulated?: boolean;
  ref?: { case_id?: string };
};

/** This visitor's feed, newest first, as team activity lines. */
async function feedItems(): Promise<Any[]> {
  const [feed, names] = await Promise.all([get("/api/feed?limit=200"), namesOf()]);
  const events: FeedEvent[] = feed.events ?? [];
  return events
    .map((e) => ({
      id: e.id,
      kind: "feed",
      feedKind: e.kind,
      role: null,
      at: Date.parse(e.ts) || Date.now(),
      actorId: e.actor,
      toIds: e.to ?? [],
      caseId: e.ref?.case_id ?? null,
      actorName:
        e.actor === "visitor" || e.actor === "operator"
          ? "You"
          : (names[e.actor] ?? (e.actor.startsWith("human:") ? "Technician" : e.actor)),
      targetName: null,
      detail: simulatedTechnicianLabel(e) ?? e.label,
    }))
    .sort((a, b) => b.at - a.at);
}

/** The team activity feed (overview's Activities). */
export const teamActivity = (): Promise<Any[]> => feedItems();

/** The team logs: the same feed, narrowed by kind and by a time window (from inclusive, to exclusive, in ms). */
export async function teamAudit(args: Args): Promise<Any[]> {
  const kind = typeof args.kind === "string" ? args.kind : null;
  const from = typeof args.from === "number" ? args.from : null;
  const to = typeof args.to === "number" ? args.to : null;
  return (await feedItems()).filter(
    (i) => (!kind || i.feedKind === kind) && (from === null || i.at >= from) && (to === null || i.at < to),
  );
}

/** Whether this visitor has hired the parts coordinator: the hire is per session, so the feed's "hired" line says so. */
export async function partsHire(): Promise<{ hired: boolean; at: number | null; story: string | null }> {
  const events: FeedEvent[] = (await get("/api/feed?limit=200")).events ?? [];
  const hire = events.find((e) => e.kind === "hired" && e.actor === PARTS_ID);
  return hire
    ? { hired: true, at: Date.parse(hire.ts) || null, story: hire.label }
    : { hired: false, at: null, story: null };
}

/** Hires the parts coordinator for this visitor. The hire and its handoff to Dispatch land in the feed. */
export async function hireParts(): Promise<Any> {
  const res = await fetch("/api/hire", {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ employee_id: PARTS_ID }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error ?? `/api/hire: ${res.status}`);
  return json;
}
