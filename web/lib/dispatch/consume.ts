// Dispatch consumes persisted handoffs exactly once and writes sandbox CalendarRecords.
// Inputs: accepted_job (from Tom) and stock_candidate (from Parts).
// Output per handoff: zero or one CalendarRecord (simulated, sandbox) and one result FeedEvent.
import type { CalendarRecord, FeedEvent, Handoff, SourceRef, Store } from "../contract";
import type { Row } from "../parts/csv";
import { buildCalendar, checkAvailability, techniciansAtSite, type AvailabilityCheck, type Calendar } from "./availability";
import { appendFeedOnce, DISPATCH_ID, K, listHandoffs } from "./events";

export interface DispatchTables {
  planned: Row[];
  roster: Row[];
  staff: Row[];
}

export interface ConsumeResult {
  handoff_id: string;
  consumed: boolean; // false = another call already consumed it (or not found)
  outcome: "booked" | "rescheduled" | "unresolved" | "already_consumed" | "not_found";
  record: CalendarRecord | null;
  event: FeedEvent | null;
  checks: AvailabilityCheck[];
}

const slotKey = (scope: string, tech: string, date: string, slot: string) => `calendar_slot:${scope}:${tech}|${date}|${slot}`;

interface Want {
  job_ref: string;
  agence?: string;
  technician_id?: string;
  date?: string;
  slot?: string;
  planif_id?: string;
}

const DAY_MS = 86_400_000;

/** The planning on file is one week (1 to 5 Dec 2026) that repeats weekly. A planning day maps to the next same
 *  weekday after `now`, so a booking lands on a real upcoming working day. The stored record holds that real day. */
export function realDay(planningDate: string, now: string): string {
  const d = new Date(`${planningDate}T12:00:00Z`);
  const t = new Date(now);
  if (Number.isNaN(d.getTime()) || Number.isNaN(t.getTime())) return planningDate;
  const start = Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + 1, 12);
  if (d.getTime() >= start) return planningDate;
  const ahead = (d.getUTCDay() - new Date(start).getUTCDay() + 7) % 7;
  return new Date(start + ahead * DAY_MS).toISOString().slice(0, 10);
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v ? v : undefined;
}

/** Ordered candidate (tech, date, slot) triples: requested first, then same tech, then site technicians. */
function candidates(cal: Calendar, tables: DispatchTables, w: Want, now: string): Array<[string, string, string]> {
  const out: Array<[string, string, string]> = [];
  const seen = new Set<string>();
  const add = (t: string, d: string, s: string) => {
    const k = `${t}|${d}|${s}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push([t, d, s]);
    }
  };
  // Earliest real day first, so the booking is the next working day with a free technician.
  const dates = cal.dates.filter((d) => !w.date || d >= w.date).sort((a, b) => realDay(a, now).localeCompare(realDay(b, now)));
  if (w.technician_id && w.date && w.slot) add(w.technician_id, w.date, w.slot);
  if (w.technician_id) for (const d of dates) for (const s of cal.slots) add(w.technician_id, d, s);
  if (w.agence) {
    for (const d of dates) {
      const techs = techniciansAtSite(tables.staff, w.agence, d);
      for (const s of cal.slots) for (const t of techs) add(t, d, s);
    }
  }
  return out;
}

function wantFrom(h: Handoff): Want | null {
  const p = h.payload ?? {};
  if (h.kind === "stock_candidate") {
    if (!p.planif_id || p.status === "no_stock_found") return null;
    return {
      job_ref: String(p.planif_id),
      planif_id: str(p.planif_id),
      agence: str(p.agence),
      technician_id: str(p.technician_id),
      date: str(p.date),
      slot: str(p.slot),
    };
  }
  if (h.kind === "accepted_job") {
    const job_ref = str(p.job_ref) ?? str(p.quote_id) ?? str(p.case_id);
    if (!job_ref) return null;
    const agence = str(p.agence) ?? (p.branch === "lyon" ? "Vénissieux" : p.branch === "paris" ? "Gennevilliers" : undefined);
    return { job_ref, agence, technician_id: str(p.technician_id), date: str(p.date), slot: str(p.slot) };
  }
  return null;
}

export async function consumeHandoff(
  store: Store,
  handoffId: string,
  tables: DispatchTables,
  now: string,
  cal: Calendar = buildCalendar(tables.planned, tables.roster),
): Promise<ConsumeResult> {
  const h = await store.get<Handoff>(K.handoff(handoffId));
  const base = { handoff_id: handoffId, record: null, event: null, checks: [] as AvailabilityCheck[] };
  if (!h || h.to !== DISPATCH_ID) return { ...base, consumed: false, outcome: "not_found" };
  // Exactly-once claim on the persisted handoff.
  if (h.consumed_at || !(await store.setIfAbsent(K.handoffClaim(handoffId), now))) {
    return { ...base, consumed: false, outcome: "already_consumed" };
  }

  const scope = h.session_id ?? "shared";
  const want = wantFrom(h);
  const checks: AvailabilityCheck[] = [];
  let record: CalendarRecord | null = null;
  let outcome: ConsumeResult["outcome"] = "unresolved";
  let label: string;
  let sources: SourceRef[] = Array.isArray(h.payload?.sources) ? (h.payload.sources as SourceRef[]) : [];

  if (!want) {
    label = `Dispatch received ${h.kind} ${handoffId} with no bookable job. Left unresolved for a human.`;
  } else {
    for (const [t, d, s] of candidates(cal, tables, want, now)) {
      const c = checkAvailability(cal, t, d, s, { ignorePlanifId: want.planif_id });
      if (checks.length < 10 || c.available) checks.push(c);
      if (!c.available) continue;
      if (!(await store.setIfAbsent(slotKey(scope, t, d, s), handoffId))) continue; // sandbox slot taken
      record = {
        id: `cal_${handoffId}`,
        technician_id: t,
        date: realDay(d, now),
        planning_date: d,
        slot: s,
        job_ref: want.job_ref,
        simulated: true,
        mode: "sandbox",
        created_from_handoff: handoffId,
      };
      sources = [...sources, ...c.sources];
      break;
    }
    const sameAsPlanned = record && record.technician_id === want.technician_id && record.planning_date === want.date && record.slot === want.slot;
    if (!record) {
      label = `Dispatch found no free technician slot for ${want.job_ref} in the planning snapshot. Needs a human.`;
    } else if (sameAsPlanned || !want.date) {
      outcome = "booked";
      label = `Booking: ${want.job_ref} with ${record.technician_id} on ${record.date} ${record.slot}` +
        (h.kind === "stock_candidate" ? " (pickup part before the slot)." : ".");
    } else {
      outcome = "rescheduled";
      const first = checks[0];
      label = `Reschedule proposal: ${want.job_ref} moved to ${record.technician_id} on ${record.date} ${record.slot}` +
        (first && !first.available ? `. Planned slot blocked: ${first.reason}` : ".");
    }
  }

  const event: FeedEvent = {
    id: `evt_dispatch_${handoffId}`,
    ts: now,
    actor: DISPATCH_ID,
    to: [h.from],
    kind: record ? "booked" : "note",
    label,
    ref: { handoff_id: handoffId },
    simulated: true,
    mode: "sandbox",
    correlation_id: h.correlation_id,
    session_id: h.session_id,
    sources,
  };
  if (record) {
    await store.setIfAbsent(K.calendar(record.id), record);
    await store.push(K.calendarList, record);
  }
  await appendFeedOnce(store, event);
  await store.set<Handoff>(K.handoff(handoffId), { ...h, consumed_at: now, result_event_id: event.id });
  return { handoff_id: handoffId, consumed: true, outcome, record, event, checks };
}

/** Consume every pending handoff addressed to Dispatch. Safe to call repeatedly. */
export async function consumePending(store: Store, tables: DispatchTables, now: string): Promise<ConsumeResult[]> {
  const cal = buildCalendar(tables.planned, tables.roster);
  const out: ConsumeResult[] = [];
  for (const h of await listHandoffs(store, DISPATCH_ID)) {
    if (h.consumed_at) continue;
    const r = await consumeHandoff(store, h.id, tables, now, cal);
    if (r.consumed) out.push(r);
  }
  return out;
}
