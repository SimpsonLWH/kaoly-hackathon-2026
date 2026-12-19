// A message typed in a case thread goes to Tom for THAT case, never to the company wiki.
// New detail about the fault: Tom re-reads the symptom, re-prices from past visits on this machine type and updates
// the quote (back to "ready for your OK"). A timing question: Tom answers and passes it to Dispatch with a real free
// slot from the planning. Every answer is built from the data; nothing here refuses.
import type { ApprovalItem, QuoteLine, SourceRef } from "../contract";
import { emit, DISPATCH, TOM } from "./feed";
import { getCaseView, keys, lineTotal, quoteLines, type CaseView, type TomDeps, type TomMeta } from "./machine";
import { FILES } from "../parts/match";
import { MACHINE_EN, detectMachine, detectSymptom, type Symptom } from "./understand";
import { loadTables } from "../parts/runtime";
import { buildCalendar, checkAvailability, techniciansAtSite } from "../dispatch/availability";
import { realDay } from "../dispatch/consume";

export type FollowUpKind = "requoted" | "confirmed" | "noted" | "diagnosis" | "dispatch";
export interface FollowUp {
  ok: true;
  kind: FollowUpKind;
  reply: string;
  view: CaseView;
}

const EXTRA_ELECTRICAL = /(no power|dead|won'?t (start|turn on|switch on)|doesn'?t (start|turn on|switch on)|not (starting|turning on|switching on)|no electric|pas de courant|ne demarre|ne s'?allume|plus de courant|nothing happens|no lights?|display (is )?off|ecran eteint)/;
const SCHEDULE = /\b(when|what time|come|coming|visit|slot|available|availability|book|schedule|today|tomorrow|quand|venir|passer|creneau|rdv|rendez|demain)\b/;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** The fault in the customer's words, as the symptom vocabulary the past visits use. */
export function followUpSymptom(text: string): Symptom | null {
  return EXTRA_ELECTRICAL.test(norm(text)) ? "electrical" : detectSymptom(text);
}

const SYMPTOM_LEAD: Record<Symptom, string> = {
  electrical: "No power", no_cold: "Not cooling", ice_frost: "Frost build-up", noise: "That noise", leak: "A leak",
  no_ice: "No ice", poor_ice: "Weak ice", door: "A door fault", no_heat: "No heat", drain: "Poor draining",
};

const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`;
const EDITABLE = new Set(["new", "triaging", "blocked_chasing", "ready_for_review"]);
const DIAGNOSIS_LABEL = "Diagnosis on site, 1 h";

export async function caseFollowUp(deps: TomDeps, caseId: string, rawText: string): Promise<FollowUp | null> {
  const view = await getCaseView(deps.store, caseId);
  if (!view) return null;
  const text = rawText.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 1500);
  const symptom = followUpSymptom(text);
  if (!symptom && SCHEDULE.test(norm(text))) return dispatchTurn(deps, view);
  return faultTurn(deps, view, text, symptom);
}

async function faultTurn(deps: TomDeps, view: CaseView, text: string, symptom: Symptom | null): Promise<FollowUp> {
  const now = deps.now ?? (() => new Date());
  const { store, data } = deps;
  const c = view.case;
  const q = { ...view.quote };
  const m = (await store.get<TomMeta>(keys.meta(c.id)))!;
  const machine = m.machine_type ?? detectMachine(text);
  const machineWords = m.machine_label ?? (machine ? (MACHINE_EN[machine] ?? machine) : "machine");
  const base = { actor: TOM, to: [] as string[], simulated: false, mode: m.intake_mode, correlation_id: c.id, session_id: c.session_id, ref: { case_id: c.id, quote_id: q.id } };
  await emit(store, { ...base, kind: "note", label: `New detail from the customer: ${text.slice(0, 120)}` }, now);

  // This machine's own visits for the fault first; too few of them, then the same fault across every machine type.
  const own = machine && symptom ? data.bases?.get(`${machine}|${symptom}`) : undefined;
  const pooled = symptom ? data.bases?.get(`*|${symptom}`) : undefined;
  const basis = own?.top_ref ? own : pooled?.top_ref ? pooled : undefined;
  const labour = (own ?? (machine ? data.bases?.get(`${machine}|`) : undefined) ?? pooled)!;
  const item = basis?.top_ref ? data.catalogue.get(basis.top_ref) : undefined;
  const editable = EDITABLE.has(q.state);
  const lead = symptom ? SYMPTOM_LEAD[symptom] : null;

  if (basis && item && lead && labour) {
    const where = basis === own ? `past visits on this ${machineWords}` : "past visits with this fault, all machines";
    const fitted = `fitted on ${basis.top_ref_visits.toLocaleString("en-GB")} of ${basis.sample_visits.toLocaleString("en-GB")} ${where}`;
    const why = `${lead} usually points to the ${item.label.trim()} (${fitted}).`;
    if (!editable) {
      m.symptom = symptom;
      await store.set(keys.meta(c.id), m);
      await emit(store, { ...base, kind: "data_consulted", label: `Tom checked ${basis.sample_visits} past visits for this fault and noted ${item.label.trim()} for the technician`, sources: basis.sources }, now);
      const reply = `Thanks. ${why} The technician brings it to the visit.`;
      return { ok: true, kind: "noted", reply, view: await fresh(deps, c.id) };
    }
    const lines = quoteLines(data, m.branch, { ...labour, top_ref_visits: undefined }, basis.top_ref).map((l) =>
      l.source?.key === item.ref ? { ...l, source_label: `Parts catalogue; ${fitted}` } : l,
    );
    const same = sameLines(lines, q.lines);
    m.symptom = symptom;
    m.detail_given = true;
    const reply = same
      ? `Thanks. ${why} The quote already covers it: ${euros(q.value_cents)} excl. VAT.`
      : `Thanks. ${why} Updated quote: ${euros(lines.reduce((s, l) => s + lineTotal(l), 0))} excl. VAT.`;
    await emit(store, { ...base, kind: "data_consulted", label: `Tom checked ${basis.sample_visits} ${where} for this fault`, sources: [...labour.sources, basis.sources[1]] }, now);
    if (same) {
      await store.set(keys.meta(c.id), m);
      return { ok: true, kind: "confirmed", reply, view: await fresh(deps, c.id) };
    }
    await saveVersion(deps, view, m, lines, reply);
    return { ok: true, kind: "requoted", reply, view: await fresh(deps, c.id) };
  }

  // No past visits match this fault on this machine: keep the machine-type quote, the technician confirms on site.
  const rate = data.rates.labour_per_hour[m.branch];
  const hasDiagnosis = q.lines.some((l) => l.label === DIAGNOSIS_LABEL);
  if (!editable || hasDiagnosis) {
    const reply = `Thanks, noted for the technician. The quote stays at ${euros(q.value_cents)} excl. VAT and the technician confirms the fault on site.`;
    return { ok: true, kind: "noted", reply, view: await fresh(deps, c.id) };
  }
  const diagnosis: QuoteLine = { label: DIAGNOSIS_LABEL, qty: 1, unit_cents: rate.cents, source: rate.source, source_label: "2026 rate card" };
  const lines = [...q.lines, diagnosis];
  const total = lines.reduce((s, l) => s + lineTotal(l), 0);
  const reply = `Thanks. The technician confirms the fault on site, so I added 1 h of diagnosis at the rate card price. Updated quote: ${euros(total)} excl. VAT.`;
  await saveVersion(deps, view, m, lines, reply);
  return { ok: true, kind: "diagnosis", reply, view: await fresh(deps, c.id) };
}

function sameLines(a: QuoteLine[], b: QuoteLine[]): boolean {
  return a.length === b.length && a.every((l, i) => l.label === b[i].label && l.qty === b[i].qty && l.unit_cents === b[i].unit_cents);
}

/** The quote's new version: new lines and total, back to ready for review, the approval card shows the new amount. */
async function saveVersion(deps: TomDeps, view: CaseView, m: TomMeta, lines: QuoteLine[], reply: string) {
  const now = deps.now ?? (() => new Date());
  const { store } = deps;
  const c = view.case;
  const q = { ...view.quote, lines, value_cents: lines.reduce((s, l) => s + lineTotal(l), 0), state: "ready_for_review" as const, ready_at: now().toISOString(), pdf_url: `/api/cases/${c.id}/pdf` };
  await store.set(keys.quote(q.id), q);
  const version = m.thread.filter((t) => t.kind === "outbound" && t.to.includes("customer")).length + 1;
  m.thread.push({ id: `draft_${q.id}_v${version}`, ts: q.ready_at, from: TOM, to: ["customer"], kind: "outbound", text: reply, simulated: false, label: "Updated draft, awaiting review" });
  await store.set(keys.meta(c.id), m);
  const evidence = lines.map((x) => x.source).filter((s): s is SourceRef => Boolean(s));
  if (m.approval_id) {
    const a = await store.get<ApprovalItem>(keys.approval(m.approval_id));
    if (a) await store.set(keys.approval(a.id), { ...a, amount_cents: q.value_cents, evidence, state: "pending" });
  }
  await emit(store, {
    actor: TOM, to: [], kind: "draft_ready", label: `Tom updated quote ${q.id} (version ${version}): ${euros(q.value_cents)} excl. VAT, ready for review`,
    ref: { case_id: c.id, quote_id: q.id, item_id: m.approval_id }, simulated: false, mode: m.intake_mode,
    correlation_id: c.id, session_id: c.session_id, sources: evidence,
  }, now);
}

const SITE_OF = { paris: "Gennevilliers", lyon: "Vénissieux" } as const;
const SLOT_WORDS = (slot: string) => (Number(slot.slice(0, 2)) < 12 ? "morning" : "afternoon");

/** The first free technician slot at the case's branch, mapped to a real upcoming working day. */
export function firstFreeSlot(branch: "paris" | "lyon", nowIso: string): { date: string; slot: string; technician: string } | null {
  const t = loadTables();
  const cal = buildCalendar(t.planned, t.roster);
  const order = [...cal.dates].sort((a, b) => realDay(a, nowIso).localeCompare(realDay(b, nowIso)));
  for (const d of order) {
    for (const slot of cal.slots) {
      const tech = techniciansAtSite(t.staff, SITE_OF[branch], d).find((x) => checkAvailability(cal, x, d, slot).available);
      if (tech) return { date: realDay(d, nowIso), slot, technician: tech };
    }
  }
  return null;
}

async function dispatchTurn(deps: TomDeps, view: CaseView): Promise<FollowUp> {
  const now = deps.now ?? (() => new Date());
  const c = view.case;
  const q = view.quote;
  const slot = (() => {
    try {
      return firstFreeSlot(view.meta.branch, now().toISOString());
    } catch {
      return null;
    }
  })();
  const day = slot ? new Date(`${slot.date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : null;
  const booked = q.state === "accepted" || q.state === "booked";
  const reply = slot
    ? booked
      ? `Dispatch has the job. The first free technician slot is ${day}, ${SLOT_WORDS(slot.slot)}.`
      : `The first free technician slot is ${day}, ${SLOT_WORDS(slot.slot)}. I passed this to Dispatch: once the customer says yes to the quote, Dispatch books it.`
    : `I passed this to Dispatch. Once the customer says yes to the quote, Dispatch books the first free technician at the branch.`;
  await emit(deps.store, {
    actor: TOM, to: [DISPATCH], kind: "handoff", label: `Tom passed a timing question to Dispatch${slot ? `; first free slot ${slot.date} ${SLOT_WORDS(slot.slot)}` : ""}`,
    ref: { case_id: c.id, quote_id: q.id }, simulated: false, mode: view.meta.intake_mode, correlation_id: c.id, session_id: c.session_id,
    sources: slot ? [{ file: FILES.planned, key: "date_prevue, creneau_prevu, technicien" }] : undefined,
  }, now);
  return { ok: true, kind: "dispatch", reply, view: await fresh(deps, c.id) };
}

async function fresh(deps: TomDeps, caseId: string): Promise<CaseView> {
  const v = await getCaseView(deps.store, caseId);
  if (!v) throw new Error(`case ${caseId} vanished`);
  return v;
}
