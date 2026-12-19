// Ask about bottlenecks, hire for one, and the new hire's first task: a document from real data plus a "Review the
// plan" approval. Everything is shared (session null), written once, and cleared by the court clerk's reset.
import type { ApprovalItem, FeedEvent, Store } from "../contract";
import { loadIndex } from "../data";
import { listEmployees } from "../seed";
import { addApproval, appendFeed, decideApproval } from "../store/events";
import { K } from "../store/keys";
import { CHOICE_KEYS, chokePoints, type ChoiceKey, type ChokePoint, withoutOverlap } from "../hire/evidence";
import { hireFromEvidence } from "../hire/engine";
import { TEMPLATES } from "../hire/templates";
import { BUILDERS, DOC_IDS, OWNERS, type WorkDoc } from "./docs";
import { phraseDrafts } from "./phrase";

export const AK = {
  doc: (id: string) => `askdoc:${id}`,
};

export interface Bottleneck {
  key: ChoiceKey;
  role: string;
  employee_id: string;
  number: string;
  line: string;
  hired: boolean;
  doc_id: string | null;
}

const euros = (cents: number) => `€${(cents / 100).toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;

/** The big number and one plain line per choke point. */
export function cardText(p: ChokePoint): { number: string; line: string; short: string } {
  const n = (k: string) => Number(p.numbers[k] ?? 0);
  if (p.key === "parts")
    return {
      number: `${n("blocked_jobs")} jobs`,
      line: `Stuck waiting for parts. For ${n("part_in_building")} of them the part is already in the building.`,
      short: `${n("blocked_jobs")} jobs stuck on parts`,
    };
  if (p.key === "warranty")
    return {
      number: euros(n("credit_cents")),
      line: `Warranty credit never claimed: ${n("unclaimed")} of ${n("eligible")} parts fitted under warranty had no claim.`,
      short: `${euros(n("credit_cents"))} warranty credit unclaimed`,
    };
  return {
    number: `${n("expiring_contracts")} contracts`,
    line: `Maintenance contracts that end in ${n("window_days")} days unless renewed. ${euros(n("annual_cents"))} a year.`,
    short: `${n("expiring_contracts")} contracts ending`,
  };
}

export async function isHired(store: Store, key: ChoiceKey): Promise<boolean> {
  const id = OWNERS[key];
  const e = (await listEmployees(store, loadIndex("staff"))).find((x) => x.id === id);
  return !!e && e.status !== "not_hired";
}

/** The gaps no active AI employee already covers (overlap guard). */
export async function openGaps(store: Store): Promise<ChokePoint[]> {
  const active = (await listEmployees(store, loadIndex("staff"))).filter((e) => e.kind === "ai" && e.status === "active").map((e) => e.id);
  return withoutOverlap(chokePoints(loadIndex("contracts")), active);
}

export async function bottlenecks(store: Store): Promise<Bottleneck[]> {
  const points = await openGaps(store);
  return Promise.all(
    points.map(async (p) => {
      const t = cardText(p);
      const doc = await store.get<WorkDoc>(AK.doc(DOC_IDS[p.key]));
      return {
        key: p.key, role: p.role, employee_id: OWNERS[p.key], number: t.number, line: t.line,
        hired: await isHired(store, p.key), doc_id: doc ? doc.id : null,
      };
    }),
  );
}

/** Build the first-task document once. A repeat call returns the stored doc. */
export async function firstTask(store: Store, key: ChoiceKey, now: string): Promise<{ created: boolean; doc: WorkDoc }> {
  const id = DOC_IDS[key];
  const existing = await store.get<WorkDoc>(AK.doc(id));
  if (existing) return { created: false, doc: existing };
  const { doc: base, draft } = BUILDERS[key](now);
  const doc: WorkDoc = { ...base, drafts: await phraseDrafts(draft) };
  const won = await store.setIfAbsent(AK.doc(id), doc);
  if (!won) return { created: false, doc: (await store.get<WorkDoc>(AK.doc(id)))! };

  const item: ApprovalItem = {
    id: doc.approval_id, kind: "plan", title: `Review the plan: ${doc.title}`, owner: doc.owner, amount_cents: 0,
    evidence: doc.sources.slice(0, 20), on_approve: doc.on_approve, state: "pending", session_id: null, ref: {},
  };
  await addApproval(store, item);
  const ev: FeedEvent = {
    id: `evt_doc_${id}`, ts: now, actor: doc.owner, to: [], kind: "draft_ready",
    label: `${TEMPLATES[key].name} wrote "${doc.title}". ${doc.table.rows.length} rows, ready to review.`,
    ref: { item_id: doc.approval_id }, simulated: false, mode: "live_on_synthetic_data",
    correlation_id: `askhire:${key}`, session_id: null, sources: doc.sources.slice(0, 20),
  };
  await appendFeed(store, ev);
  return { created: true, doc };
}

export interface HireDeps {
  /** Runs the Parts coordinator's own hire (stock match, handoff to Dispatch). */
  hireParts: () => Promise<unknown>;
}

/** Hire for one bottleneck (once), then run its first task. */
export async function hireForBottleneck(store: Store, key: ChoiceKey, deps: HireDeps, now = new Date().toISOString()) {
  const point = (await openGaps(store)).find((p) => p.key === key);
  if (!point) throw new Error("an AI employee already covers this work");
  const already = await isHired(store, key);
  let created = false;
  if (!already) {
    const r = await hireFromEvidence(store, point, { now, hireParts: deps.hireParts });
    created = r.created;
  }
  const task = await firstTask(store, key, now);
  return { hired: created, already_on_team: already, employee_id: OWNERS[key], role: point.role, doc: task.doc };
}

export async function getDoc(store: Store, id: string): Promise<(WorkDoc & { state: ApprovalItem["state"] }) | null> {
  const doc = await store.get<WorkDoc>(AK.doc(id));
  if (!doc) return null;
  const a = await store.get<ApprovalItem>(K.approval(doc.approval_id));
  return { ...doc, state: a?.state ?? "pending" };
}

/** Approve a plan once. Marks it approved and nothing else. */
export async function approvePlan(store: Store, approvalId: string, action: "approve" | "reject") {
  const item = await store.get<ApprovalItem>(K.approval(approvalId));
  if (!item || item.kind !== "plan") return null;
  if (item.state !== "pending") return item;
  return (await decideApproval(store, approvalId, action === "approve" ? "approved" : "rejected", null)) ??
    (await store.get<ApprovalItem>(K.approval(approvalId)));
}

export const isChoiceKey = (v: unknown): v is ChoiceKey => typeof v === "string" && (CHOICE_KEYS as string[]).includes(v);

/** Match a role name or key ("warranty", "Warranty claims assistant", "renewals") to a choice key. */
export function keyFromRole(v: unknown): ChoiceKey | null {
  if (isChoiceKey(v)) return v;
  const s = String(v ?? "").toLowerCase();
  if (/warrant|garantie|claim/.test(s)) return "warranty";
  if (/renew|contract/.test(s)) return "renewals";
  if (/part/.test(s)) return "parts";
  return null;
}
