// Hire the Parts coordinator (emp_parts_01) in the sandbox.
// Steps, in order: compute trigger evidence from raw rows -> persist Hire once ->
// activate the employee -> feed event -> one stock_candidate Handoff to Dispatch.
import type { Employee, FeedEvent, Handoff, Hire, Mode, Store } from "../contract";
import { appendFeedOnce, DISPATCH_ID, emitHandoff, K, PARTS_ID } from "../dispatch/events";
import type { Row } from "./csv";
import { summarize, type StockMatch, type StockTables } from "./match";

export interface HireInput {
  tables: StockTables & { planned: Row[] };
  now: string; // ISO timestamp, injected for tests
  session_id?: string | null;
}

export interface HireResult {
  created: boolean; // false = already hired, nothing written
  hire: Hire;
  handoff: Handoff | null;
  feed_event_ids: string[];
}

const MODE: Mode = "live_on_synthetic_data";

/** The first in-branch match by date/slot; else the first candidate; else null (unresolved blocker). */
export function pickCandidate(matches: StockMatch[]): StockMatch | null {
  return (
    matches.find((m) => m.status === "in_branch_stock") ??
    matches.find((m) => m.status === "candidate_needs_verification") ??
    null
  );
}

export async function hireParts(store: Store, input: HireInput): Promise<HireResult> {
  const session_id = input.session_id ?? null;
  const hireKey = K.hire(PARTS_ID, session_id);
  const existing = await store.get<Hire>(hireKey);
  if (existing) return { created: false, hire: existing, handoff: null, feed_event_ids: [] };

  const s = summarize(input.tables.planned, input.tables);
  const window = s.window ? `${s.window.from}..${s.window.to}` : "planning export";
  const hire: Hire = {
    type: "hire",
    ts: input.now,
    employee_id: PARTS_ID,
    trigger: {
      signal: "parts_blocked_jobs",
      evidence: {
        count: s.awaiting_count,
        in_building: s.in_branch_stock_count,
        candidates_needing_verification: s.candidate_count,
        no_stock_found: s.no_stock_count,
        window: s.window,
        method: s.method,
        caveat: s.caveat,
        planif_ids_in_building: s.matches.filter((m) => m.status === "in_branch_stock").map((m) => m.job.planif_id),
      },
      sources: [...s.sources, ...s.matches.filter((m) => m.status === "in_branch_stock").map((m) => m.job.source)],
    },
    story:
      `${s.awaiting_count} planned jobs (${window}) wait for a part; ` +
      `for ${s.in_branch_stock_count} of them the branch warehouse stock record lists that part.`,
  };

  // Single winner: only the call that creates the hire record writes anything else.
  const won = await store.setIfAbsent(hireKey, hire);
  if (!won) {
    return { created: false, hire: (await store.get<Hire>(hireKey))!, handoff: null, feed_event_ids: [] };
  }
  await store.push(K.hires, hire);

  const empKey = K.employee(PARTS_ID);
  const emp = (await store.get<Employee>(empKey)) ?? {
    id: PARTS_ID,
    kind: "ai" as const,
    name: "Parts coordinator",
    role: "Parts coordinator",
  };
  await store.set<Employee>(empKey, { ...emp, status: "active", hired_at: input.now, origin_story: hire.story });

  const scope = session_id ?? "shared";
  const correlation_id = `parts-hire:${scope}`;
  const hiredEvent: FeedEvent = {
    id: `evt_hire_${PARTS_ID}_${scope}`,
    ts: input.now,
    actor: PARTS_ID,
    to: [],
    kind: "hired",
    label: `Parts coordinator hired: ${hire.story}`,
    ref: {},
    simulated: false,
    mode: MODE,
    correlation_id,
    session_id,
    sources: hire.trigger.sources.slice(0, 20),
  };
  await appendFeedOnce(store, hiredEvent);
  const eventIds = [hiredEvent.id];

  const pick = pickCandidate(s.matches);
  const handoffId = `ho_parts_${scope}_${pick ? pick.job.planif_id : "blocker"}`;
  const handoff: Handoff = {
    id: handoffId,
    from: PARTS_ID,
    to: DISPATCH_ID,
    correlation_id,
    kind: "stock_candidate",
    payload: pick
      ? {
          resolved: pick.status === "in_branch_stock",
          status: pick.status,
          planif_id: pick.job.planif_id,
          date: pick.job.date,
          slot: pick.job.slot,
          agence: pick.job.agence,
          branch: pick.job.branch,
          technician_id: pick.job.technician_id,
          part_ref: pick.job.part_ref,
          part_label: pick.part_label,
          warehouse_qty: pick.warehouse_qty,
          label: pick.label,
          sources: pick.sources,
        }
      : { resolved: false, status: "no_stock_found", label: "No stock evidence for any awaiting job.", sources: s.sources },
    created_at: input.now,
    consumed_at: null,
    session_id,
  };
  const { created } = await emitHandoff(store, handoff);
  if (created) {
    const hev: FeedEvent = {
      id: `evt_${handoffId}`,
      ts: input.now,
      actor: PARTS_ID,
      to: [DISPATCH_ID],
      kind: "handoff",
      label: pick
        ? `Parts sent ${pick.job.planif_id} (${pick.job.part_ref}) to Dispatch: ${pick.label}`
        : "Parts sent an unresolved blocker to Dispatch: no stock evidence found.",
      ref: { handoff_id: handoffId },
      simulated: false,
      mode: MODE,
      correlation_id,
      session_id,
      sources: pick?.sources,
    };
    await appendFeedOnce(store, hev);
    eventIds.push(hev.id);
  }
  return { created: true, hire, handoff, feed_event_ids: eventIds };
}
